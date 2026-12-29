// src/core/hazards/pieces.ts - HM-R2..R10 authored timed pieces: they stay where the blueprint puts them and repeat on one clock per biome.
import type { Balance } from '../balance';
import { directorOn } from '../level';
import { isPatrol, type PieceFamily, type PieceSpec } from '../pieces';
import type { Cell, CoconutView, FamilyKey, GateView, HazardFamily, NpcView, SimState, SpikeView } from '../types';
import { cyclePhase, cycleWarnLeft, stepCycleCell, type CycleCell, type CyclePhases } from './blocks/cycleCells';
import { moverCell, moverDir, newMover, stepMover, type MoverState } from './blocks/mover';
import { solidCauseAt } from './queries';

/** `restUntilMs`: broken by a Shield, down until this clock time (HM-R7). */
interface PieceCell extends CycleCell { restUntilMs: number }
export interface PieceInstance {
  /** Shown to the views, apart from the ids of the random families. */
  id: number;
  spec: string; family: PieceFamily; periodMs: number;
  /** Clock time of its first cycle; before it the piece is harmless (HM-R4). */
  startMs: number;
  cells: PieceCell[];
  /** The coconut that is on its way, or the monster on its route (warning included). */
  mover: MoverState | null;
  /** Patrols only: ms per cell; a walking monster takes a new value at the first cell of its route. */
  cellMs?: number;
  /** HM-R10 set at a biome change: harmless, gone when it reaches 0. */
  fadeMs: number | null;
}
export interface PiecesState { clockMs: number; nextId: number; list: PieceInstance[] }

const FIRST_ID = 1001;
const FOREVER = Number.MAX_SAFE_INTEGER; // HM-R3 a patrol never expires
const BEFORE_START = -1; // the cycle block reads a negative time as down
const list = (s: SimState): PieceInstance[] => s.families.pieces?.list ?? [];
const at = (c: Cell | null, x: number, y: number): boolean => c?.x === x && c.y === y;

function phasesOf(p: PieceInstance, b: Balance): CyclePhases {
  return p.family === 'gate' ? { downMs: b.gate.openMs, warnMs: b.gate.warnMs, upMs: b.gate.closedMs } : b.spike;
}
const cycleTime = (p: PieceInstance, clockMs: number): number => (clockMs < p.startMs ? BEFORE_START : (clockMs - p.startMs) % p.periodMs);
/** HM-R3 the time inside the phases of a cell; a rest after them, or after a Shield hit, counts as down. */
function cellTime(p: PieceInstance, c: PieceCell, phases: CyclePhases, clockMs: number): number {
  const t = cycleTime(p, clockMs);
  return clockMs < c.restUntilMs || t >= phases.downMs + phases.warnMs + phases.upMs ? BEFORE_START : t;
}

/** HM-R4 add the pieces of a level that are not there yet. Returns the cells that food must leave (HM-R8). */
export function joinPieces(s: SimState, specs: readonly PieceSpec[], b: Balance): Cell[] {
  const running = (p: PieceSpec): PieceInstance | undefined => list(s).find(q => q.fadeMs === null && q.spec === p.id);
  for (const p of specs) { // HM-R1 a level may change the speed of a monster that is there already
    const old = running(p);
    if (old && p.cellMs !== undefined && old.cellMs !== p.cellMs) Object.assign(old, { cellMs: p.cellMs, periodMs: p.periodMs });
  }
  const fresh = specs.filter(p => !running(p));
  if (fresh.length === 0) return [];
  const st = s.families.pieces ??= { clockMs: 0, nextId: FIRST_ID, list: [] };
  for (const p of fresh) {
    const ready = st.clockMs + (isPatrol(p.family) ? b.npc.warnMs : 0); // the warning of a patrol lies before its cycle
    const cycles = Math.max(0, Math.ceil((ready - p.offsetMs) / p.periodMs));
    st.list.push({ id: st.nextId++, spec: p.id, family: p.family, periodMs: p.periodMs, startMs: p.offsetMs + cycles * p.periodMs,
      cells: p.cells.map(c => ({ x: c.x, y: c.y, delay: 0, up: false, vis: 'down', restUntilMs: 0 })), mover: null, fadeMs: null,
      ...(p.cellMs === undefined ? {} : { cellMs: p.cellMs }) });
  }
  return fresh.filter(p => p.family !== 'coconut').flatMap(p => p.cells);
}

/** HM-R10 at a biome change: all pieces are harmless at once, and the next biome starts its clock at 0. */
export function clearPieces(s: SimState, b: Balance): void {
  const st = s.families.pieces;
  if (!st) return;
  st.clockMs = 0;
  for (const p of st.list) {
    p.fadeMs ??= b.hazard.crumbleMs;
    p.mover = null;
    for (const c of p.cells) { c.up = false; c.vis = 'down'; }
  }
}

type Ctx = Parameters<HazardFamily['update']>[1];
function stepCoconut(p: PieceInstance, s: SimState, ctx: Ctx, clockMs: number): void {
  const cfg = ctx.balance.coconut;
  if (!p.mover && cycleTime(p, clockMs) === 0) p.mover = newMover(p.cells, cfg.warnMs, cfg.cellMs, false, 0);
  if (p.mover) walk(p, p.mover, s, ctx, 'coconut', 'stop');
}
/** HM-R4 R6 the route is lit just ahead of the first cycle; then the monster walks for ever and waits for the body. */
function stepPatrol(p: PieceInstance, s: SimState, ctx: Ctx, clockMs: number): void {
  const warnMs = ctx.balance.npc.warnMs;
  if (!p.mover && clockMs >= p.startMs - warnMs) p.mover = newMover(p.cells, warnMs, p.cellMs!, true, FOREVER);
  if (!p.mover) return;
  walk(p, p.mover, s, ctx, 'npc', 'wait');
  if (p.mover?.pos === 0) p.mover.cellMs = p.cellMs!;
}
function walk(p: PieceInstance, m: MoverState, s: SimState, ctx: Ctx, family: 'coconut' | 'npc', onBlocked: 'stop' | 'wait'): void {
  const result = stepMover(m, {
    blocked: (x, y) => solidCauseAt(s, x, y) !== null,
    bodyOn: (x, y) => s.snake.some((c, i) => i > 0 && at(c, x, y)),
    headAt: (x, y) => at(s.snake[0]!, x, y),
  }, onBlocked);
  if (result === 'done') p.mover = null;
  else if (result === 'enter-head') {
    const c = moverCell(m)!;
    ctx.emit({ type: 'moverHit', family, x: c.x, y: c.y });
    ctx.hitHead('pieces', c.x, c.y, 'mover', moverDir(m));
  }
}

const upAt = (s: SimState, x: number, y: number): PieceInstance | undefined => list(s).find(p => p.cells.some(c => c.up && at(c, x, y)));
const rollingAt = (s: SimState, x: number, y: number): PieceInstance | undefined =>
  list(s).find(p => p.mover && at(moverCell(p.mover), x, y));
const ownerAt = (s: SimState, x: number, y: number): PieceFamily | null => (upAt(s, x, y) ?? rollingAt(s, x, y))?.family ?? null;
const keyOf = (family: PieceFamily): FamilyKey => (isPatrol(family) ? 'npc' : family);

export const pieces: HazardFamily = {
  key: 'pieces', cause: 'terrain', capClass: 'none', maxActiveKey: null, breakable: true,
  spawn: () => null, // only the blueprint places them
  update(s, ctx) {
    const st = s.families.pieces;
    if (!st) return;
    if (directorOn(ctx.balance, ctx)) { delete s.families.pieces; return; } // HM-R14
    for (const p of st.list) {
      if (s.status !== 'playing') return;
      if (p.fadeMs !== null) p.fadeMs -= 1;
      else if (p.family === 'coconut') stepCoconut(p, s, ctx, st.clockMs);
      else if (isPatrol(p.family)) stepPatrol(p, s, ctx, st.clockMs);
      else {
        const phases = phasesOf(p, ctx.balance);
        for (const c of p.cells) stepCycleCell(c, phases, cellTime(p, c, phases, st.clockMs), ctx.snakeOn);
      }
    }
    st.clockMs += 1;
    if (st.list.some(p => p.fadeMs !== null && p.fadeMs <= 0)) st.list = st.list.filter(p => p.fadeMs === null || p.fadeMs > 0);
    if (st.list.length === 0) delete s.families.pieces;
  },
  solidAt: (s, x, y) => upAt(s, x, y) !== undefined,
  causeAt: ownerAt,
  keyAt: (s, x, y) => { const family = ownerAt(s, x, y); return family && keyOf(family); },
  headHit: (s, x, y) => (rollingAt(s, x, y) ? 'mover' : null),
  // HM-R9 gates and spikes open again within one cycle; a monster is a wall on its own cell
  bfsWallAt: (s, x, y) => list(s).some(p => isPatrol(p.family) && p.mover !== null && at(moverCell(p.mover), x, y)),
  reservedAt: (s, x, y) => list(s).some(p => // HM-R8 a lane only while its coconut is on the way
    p.fadeMs === null && (p.family !== 'coconut' || p.mover !== null) && p.cells.some(c => at(c, x, y))),
  // HM-R7 broken until the next cycle; the coconut of this cycle is gone; a monster stays away for a period, then warns again
  onBreak(s, x, y) {
    const hit = upAt(s, x, y), rolling = rollingAt(s, x, y), clockMs = s.families.pieces?.clockMs ?? 0;
    if (hit) for (const c of hit.cells.filter(c => at(c, x, y))) {
      c.up = false;
      c.vis = 'down';
      c.restUntilMs = clockMs - cycleTime(hit, clockMs) + hit.periodMs;
    } else if (rolling) for (const p of list(s)) if (p.mover && at(moverCell(p.mover), x, y)) {
      p.mover = null;
      if (isPatrol(p.family)) p.startMs += Math.ceil((clockMs + p.periodMs - p.startMs) / p.periodMs) * p.periodMs;
    }
  },
  count: s => list(s).length,
  snapshot: s => structuredClone(s.families.pieces ?? null),
};

interface PieceViews { gate: GateView[]; spike: SpikeView[]; coconut: CoconutView[]; npc: NpcView[] }
const NO_VIEWS: PieceViews = { gate: [], spike: [], coconut: [], npc: [] };
const moverView = (id: number, m: MoverState): CoconutView => {
  const place = ({ x, y }: Cell): Cell => ({ x, y }), cell = moverCell(m);
  return { id, path: m.path.map(place), cell: cell && place(cell), state: m.state, t: m.t, warnMs: m.warnMs };
};
/** The pieces as the views of the random families, so the board draws them the same way. */
export function pieceViews(s: SimState, b: Balance): PieceViews {
  const st = s.families.pieces;
  if (!st) return NO_VIEWS;
  const cells = (p: PieceInstance) => p.cells.map(c => {
    const phases = phasesOf(p, b), t = cellTime(p, c, phases, st.clockMs);
    return { x: c.x, y: c.y, delay: 0, vis: c.vis, warnLeftMs: cyclePhase(phases, t) === 'warn' ? cycleWarnLeft(phases, t) : 0 };
  });
  const of = (family: PieceFamily): PieceInstance[] => st.list.filter(p => p.family === family);
  const life = (p: PieceInstance) => ({ id: p.id, t: st.clockMs, lifeMs: p.periodMs });
  return {
    gate: of('gate').map(p => ({ ...life(p), state: p.fadeMs === null ? 'live' : 'crumble', fence: [], gate: cells(p) })),
    spike: of('spike').map(p => ({ ...life(p), ending: p.fadeMs !== null, cells: cells(p) })),
    coconut: of('coconut').flatMap(({ id, mover: m }) => (m ? [moverView(id, m)] : [])),
    npc: st.list.flatMap(({ id, family, mover: m }) =>
      (m && isPatrol(family) ? [{ ...moverView(id, m), variant: family, dir: moverDir(m) }] : [])),
  };
}
