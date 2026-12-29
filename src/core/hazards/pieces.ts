// src/core/hazards/pieces.ts - HM-R2..R10 authored timed pieces: they stay where the blueprint puts them and repeat on one clock per biome.
import type { Balance } from '../balance';
import { directorOn } from '../level';
import { nearHead } from '../grid';
import { hedgeUpMs, inTurn, isPatrol, type PieceFamily, type PieceSpec, type Turn } from '../pieces';
import { rngFrom } from '../rng';
import type { CauseKey, Cell, FamilyKey, HazardFamily, SimState } from '../types';
import { plusArea } from './blocks/areaBlast';
import { stepCycleCell, type CycleCell, type CyclePhases } from './blocks/cycleCells';
import { moverCell, moverDir, newMover, stepMover, type MoverState } from './blocks/mover';
import { active, counting, inArea, newBomb, stepBomb, type BombInstance } from './bomb';
import { solidCauseAt } from './queries';
import { displaceFromRing } from './shrink';

/** `restUntilMs`: broken by a Shield, down until this clock time (HM-R7). */
export interface PieceCell extends CycleCell { restUntilMs: number;
  /** Hedges only: how long it has been up. */
  ageMs?: number }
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
  /** Bombs only: the cross that food must leave, and the bomb of this cycle. */
  area?: Cell[]; bomb?: BombInstance | null;
  /** HM-R5 another rhythm that starts at this clock time. */
  next?: { atMs: number; periodMs: number; startMs: number };
  turn?: Turn;
  /** HM-R10 set at a biome change: harmless, gone when it reaches 0. */
  fadeMs: number | null;
}
export interface PiecesState { clockMs: number; nextId: number; list: PieceInstance[] }

const FIRST_ID = 1001;
const FOREVER = Number.MAX_SAFE_INTEGER; // HM-R3 a patrol never expires
const BEFORE_START = -1; // the cycle block reads a negative time as down
const list = (s: SimState): PieceInstance[] => s.families.pieces?.list ?? [];
const at = (c: Cell | null, x: number, y: number): boolean => c?.x === x && c.y === y;

export function phasesOf(p: PieceInstance, b: Balance): CyclePhases {
  if (p.family === 'gate') return { downMs: b.gate.openMs, warnMs: b.gate.warnMs, upMs: b.gate.closedMs };
  if (p.family === 'hedge') return { downMs: 0, warnMs: b.maze.warnMs, upMs: hedgeUpMs(b, p.periodMs) };
  if (p.family === 'shrink') return { downMs: 0, warnMs: b.shrink.warnMs, upMs: b.shrink.closedMs };
  return b.spike;
}
export function cycleTime(p: PieceInstance, clockMs: number): number {
  const t = (clockMs - p.startMs) % p.periodMs;
  return clockMs < p.startMs || !inTurn(p.turn, clockMs - t) ? BEFORE_START : t;
}
/** HM-R15 the first cycle start of a patrol from this time on that lies in its turn. */
function nextEntry(p: PieceInstance, fromMs: number): number {
  let t = p.startMs + Math.max(0, Math.ceil((fromMs - p.startMs) / p.periodMs)) * p.periodMs;
  while (!inTurn(p.turn, t)) t += p.periodMs;
  return t;
}
/** HM-R3 the time inside the phases of a cell; a rest after them, or after a Shield hit, counts as down. */
export function cellTime(p: PieceInstance, c: PieceCell, phases: CyclePhases, clockMs: number): number {
  const t = cycleTime(p, clockMs);
  return clockMs < c.restUntilMs || t >= phases.downMs + phases.warnMs + phases.upMs ? BEFORE_START : t;
}

/** Hedges and the storm: walls that come and go. */
const isWallPiece = (p: PieceInstance): boolean => p.family === 'hedge' || p.family === 'shrink';
const shown = (c: PieceCell): boolean => c.vis !== 'down';

/** HM-R4 add the pieces of a level that are not there yet. Returns the cells that food must leave (HM-R8). */
export function joinPieces(s: SimState, specs: readonly PieceSpec[], b: Balance): Cell[] {
  const running = (p: PieceSpec): PieceInstance | undefined => list(s).find(q => q.fadeMs === null && q.spec === p.id);
  for (const p of specs) { // HM-R1 a level may change the speed of a monster that is there already
    const old = running(p);
    if (old && p.cellMs !== undefined && old.cellMs !== p.cellMs) Object.assign(old, { cellMs: p.cellMs, periodMs: p.periodMs });
    else if (old && p.cellMs === undefined && old.periodMs !== p.periodMs) { // HM-R5 at the next multiple of the old period
      const atMs = Math.ceil(s.families.pieces!.clockMs / old.periodMs) * old.periodMs;
      old.next = { atMs, periodMs: p.periodMs, startMs: atMs + p.offsetMs };
    }
  }
  const fresh = specs.filter(p => !running(p));
  if (fresh.length === 0) return [];
  const st = s.families.pieces ??= { clockMs: 0, nextId: FIRST_ID, list: [] };
  const cross = (p: PieceSpec): Cell[] => plusArea(p.cells[0]!.x, p.cells[0]!.y, b.bomb.arm, s.board.cols, s.board.rows);
  for (const p of fresh) {
    const ready = st.clockMs + (isPatrol(p.family) ? b.npc.warnMs : 0); // the warning of a patrol lies before its cycle
    const cycles = Math.max(0, Math.ceil((ready - p.offsetMs) / p.periodMs));
    st.list.push({ id: st.nextId++, spec: p.id, family: p.family, periodMs: p.periodMs, startMs: p.offsetMs + cycles * p.periodMs,
      cells: p.cells.map(c => ({ x: c.x, y: c.y, delay: 0, up: false, vis: 'down', restUntilMs: 0 })), mover: null, fadeMs: null,
      ...(p.cellMs === undefined ? {} : { cellMs: p.cellMs }), ...(p.family === 'bomb' ? { area: cross(p), bomb: null } : {}),
      ...(p.turn ? { turn: p.turn } : {}) });
    const joined = st.list[st.list.length - 1]!;
    if (isPatrol(p.family)) joined.startMs = nextEntry(joined, ready);
  }
  return fresh.filter(p => p.family !== 'coconut' && p.family !== 'shrink').flatMap(p => (p.family === 'bomb' ? cross(p) : p.cells));
}

/** HM-R10 at a biome change: all pieces are harmless at once, and the next biome starts its clock at 0. */
export function clearPieces(s: SimState, b: Balance): void {
  const st = s.families.pieces;
  if (!st) return;
  st.clockMs = 0;
  for (const p of st.list) {
    if (p.fadeMs === null && isWallPiece(p)) p.cells = p.cells.filter(shown); // only what stands or warns crumbles
    p.fadeMs ??= b.hazard.crumbleMs;
    p.mover = null;
    if (p.bomb) p.bomb = null;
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
  const before = p.mover.pos;
  walk(p, p.mover, s, ctx, 'npc', 'wait');
  if (p.mover?.pos !== 0) return;
  p.mover.cellMs = p.cellMs!;
  if (before > 0 && !inTurn(p.turn, clockMs + p.cellMs! / 2)) { // HM-R15 its trip is over and so is its turn
    p.mover = null;
    p.startMs = nextEntry(p, clockMs + warnMs);
  }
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

function stepHedge(p: PieceInstance, ctx: Ctx, clockMs: number): void {
  const phases = phasesOf(p, ctx.balance);
  for (const c of p.cells) {
    const was = c.up, first = !p.cells.some(o => o.up);
    stepCycleCell(c, phases, cellTime(p, c, phases, clockMs), ctx.snakeOn);
    if (!c.up) continue;
    if (!was) {
      c.ageMs = 0;
      ctx.emit({ type: 'dust', x: c.x, y: c.y });
      if (first) ctx.emit({ type: 'landed', hazardType: 'maze' });
    }
    c.ageMs = (c.ageMs ?? 0) + 1;
  }
}
/** HM-R6 R9 the storm is always on time: it moves food off the ring as it warns. Its closing rule is the one of MEC-018-R3. */
function stepStorm(p: PieceInstance, s: SimState, ctx: Ctx, clockMs: number): void {
  const b = ctx.balance, phases = phasesOf(p, b), head = s.snake[0]!;
  for (const c of p.cells) stepCycleCell(c, phases, cellTime(p, c, phases, clockMs), (x, y) =>
    !c.up && (ctx.snakeOn(x, y) || nearHead(head, s.dir, x, y, b.fairness.nearHeadDist, b.fairness.frontLaneCells)));
  if (cycleTime(p, clockMs) === 0) displaceFromRing(s, b, rngFrom(s.rng), p.cells);
}
/** HM-R6 a bomb that lands late, because of the snake, still counts down in full and skips the cycles that start meanwhile. */
function stepBombPiece(p: PieceInstance, s: SimState, ctx: Ctx, clockMs: number): void {
  if (!p.bomb && cycleTime(p, clockMs) === 0) p.bomb = newBomb(p.id, p.cells[0]!, p.area!, s, ctx.balance);
  if (p.bomb && stepBomb(p.bomb, s, ctx, 'pieces') === 'gone') p.bomb = null;
}
function stepPiece(p: PieceInstance, s: SimState, ctx: Ctx, clockMs: number): void {
  if (p.next && clockMs >= p.next.atMs) {
    Object.assign(p, { periodMs: p.next.periodMs, startMs: p.next.startMs });
    delete p.next;
  }
  if (p.family === 'coconut') stepCoconut(p, s, ctx, clockMs);
  else if (p.family === 'hedge') stepHedge(p, ctx, clockMs);
  else if (p.family === 'shrink') stepStorm(p, s, ctx, clockMs);
  else if (p.family === 'bomb') stepBombPiece(p, s, ctx, clockMs);
  else if (isPatrol(p.family)) stepPatrol(p, s, ctx, clockMs);
  else {
    const phases = phasesOf(p, ctx.balance);
    for (const c of p.cells) stepCycleCell(c, phases, cellTime(p, c, phases, clockMs), ctx.snakeOn);
  }
}

const upAt = (s: SimState, x: number, y: number): PieceInstance | undefined => list(s).find(p => p.cells.some(c => c.up && at(c, x, y)));
const rollingAt = (s: SimState, x: number, y: number): PieceInstance | undefined =>
  list(s).find(p => p.mover && at(moverCell(p.mover), x, y));
const bombAt = (s: SimState, x: number, y: number): PieceInstance | undefined =>
  list(s).find(p => p.bomb && counting(p.bomb) && at(p.bomb, x, y));
const blastAt = (s: SimState, x: number, y: number): PieceInstance | undefined =>
  list(s).find(p => p.bomb && active(p.bomb) && inArea(p.bomb, x, y));
/** The piece that hits a head on this cell; blasts come last, as in `headHit`. */
const ownerAt = (s: SimState, x: number, y: number): PieceFamily | null =>
  (upAt(s, x, y) ?? bombAt(s, x, y) ?? rollingAt(s, x, y) ?? blastAt(s, x, y))?.family ?? null;
const keyOf = (family: PieceFamily): FamilyKey => (isPatrol(family) ? 'npc' : family === 'hedge' ? 'maze' : family);
const causeOf = (family: PieceFamily): CauseKey => (family === 'hedge' ? 'maze' : family);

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
      else stepPiece(p, s, ctx, st.clockMs);
    }
    st.clockMs += 1;
    if (st.list.some(p => p.fadeMs !== null && p.fadeMs <= 0)) st.list = st.list.filter(p => p.fadeMs === null || p.fadeMs > 0);
    if (st.list.length === 0) delete s.families.pieces;
  },
  solidAt: (s, x, y) => (upAt(s, x, y) ?? bombAt(s, x, y)) !== undefined,
  breakableAt: (s, x, y) => upAt(s, x, y)?.family !== 'shrink', // HM-R7
  causeAt: (s, x, y) => { const family = ownerAt(s, x, y); return family && causeOf(family); },
  keyAt: (s, x, y) => { const family = ownerAt(s, x, y); return family && keyOf(family); },
  headHit(s, x, y) {
    if (rollingAt(s, x, y)) return 'mover';
    return list(s).some(p => p.bomb && active(p.bomb) && !p.bomb.blast!.hit && inArea(p.bomb, x, y)) ? 'area' : null;
  },
  onAreaHit(s, x, y) { for (const p of list(s)) if (p.bomb && active(p.bomb) && inArea(p.bomb, x, y)) p.bomb.blast!.hit = true; },
  // HM-R9 gates and spikes open again within one cycle; a monster and a bomb are walls on their own cell,
  // hedges and the storm while they stand or warn
  bfsWallAt: (s, x, y) => list(s).some(p => {
    if (isWallPiece(p)) return p.cells.some(c => shown(c) && at(c, x, y));
    if (p.bomb) return !active(p.bomb) && at(p.bomb, x, y);
    return isPatrol(p.family) && p.mover !== null && at(moverCell(p.mover), x, y);
  }),
  // HM-R8 a lane only while its coconut is on the way, the ring only while the storm is there, a bomb always with its cross
  reservedAt: (s, x, y) => list(s).some(p => p.fadeMs === null && (p.family !== 'coconut' || p.mover !== null)
    && (p.area ?? p.cells).some(c => at(c, x, y) && (p.family !== 'shrink' || shown(c as PieceCell)))),
  // HM-R7 broken until the next cycle; the coconut or bomb of this cycle is gone; a monster stays away for a period, then warns again
  onBreak(s, x, y) {
    const hit = upAt(s, x, y), bomb = bombAt(s, x, y), rolling = rollingAt(s, x, y), clockMs = s.families.pieces?.clockMs ?? 0;
    if (hit) for (const c of hit.cells.filter(c => at(c, x, y))) {
      c.up = false;
      c.vis = 'down';
      c.restUntilMs = clockMs - cycleTime(hit, clockMs) + hit.periodMs;
    } else if (bomb) bomb.bomb = null;
    else if (rolling) for (const p of list(s)) if (p.mover && at(moverCell(p.mover), x, y)) {
      p.mover = null;
      if (isPatrol(p.family)) p.startMs = nextEntry(p, clockMs + p.periodMs);
    }
  },
  count: s => list(s).length,
  snapshot: s => structuredClone(s.families.pieces ?? null),
};
