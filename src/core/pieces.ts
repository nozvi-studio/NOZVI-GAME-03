// src/core/pieces.ts - HM-R1 authored timed pieces of a blueprint: a place, a stage and a rhythm. Phase lengths live in the balance.
import type { Balance } from './balance';
import { inBounds, key, ringCells } from './grid';
import type { Cell } from './types';

export const PIECE_FAMILIES = ['coconut', 'gate', 'spike', 'cat', 'chicken', 'hedge', 'shrink', 'bomb'] as const;
export type PieceFamily = typeof PIECE_FAMILIES[number];
/** The two monsters that walk a route to and fro: `cat` is the slow one-eyed jelly, `chicken` the fast peeking pot. */
export type PatrolFamily = 'cat' | 'chicken';
export const isPatrol = (family: PieceFamily): family is PatrolFamily => family === 'cat' || family === 'chicken';
interface PatrolSpeed { cellMs: number; periodMs: number }
/** HM-R5 a hedge or the storm with another rhythm. */
interface Rhythm { periodMs: number; offsetMs: number }
/** HM-R15 obstacles take turns: only the cycles that start in this part of a round run. */
export interface Turn { roundMs: number; fromMs: number; toMs: number }
export const inTurn = (turn: Turn | undefined, clockMs: number): boolean =>
  !turn || (clockMs % turn.roundMs >= turn.fromMs && clockMs % turn.roundMs < turn.toMs);
/** `cells`: the places of a gate, spike, hedge or bomb; for a coconut its lane in rolling order; for a patrol its route;
 * for the storm (`shrink`) the outer ring. */
export interface PieceSpec { id: string; family: PieceFamily; stage: number; periodMs: number; offsetMs: number; cells: Cell[];
  /** Patrols only: ms per cell. */
  cellMs?: number;
  /** Another speed (patrols) or rhythm (hedges, storm) from a later stage on. */
  fromStage?: Record<number, PatrolSpeed | Rhythm>;
  turn?: Turn }

/** HM-R3 a patrol walks to the end of its route and back. */
export const roundTripMs = (cells: number, cellMs: number): number => 2 * (cells - 1) * cellMs;

/** HM-R1 HM-R5 a hedge warns, stands and fades in one half of its period, so two pairs half a period apart are never up together. */
export const hedgeUpMs = (b: Balance, periodMs: number): number => periodMs / 2 - b.maze.warnMs - b.hazard.crumbleMs;

/** HM-R1 one cycle of a family, warning included; a period may not be shorter. */
export function cycleMs(b: Balance, family: Exclude<PieceFamily, PatrolFamily>, size: number): number {
  if (family === 'gate') return b.gate.openMs + b.gate.warnMs + b.gate.closedMs;
  if (family === 'spike') return b.spike.downMs + b.spike.warnMs + b.spike.upMs;
  if (family === 'hedge') return 2 * (b.maze.warnMs + b.hazard.crumbleMs + 1);
  if (family === 'shrink') return b.shrink.warnMs + b.shrink.closedMs + b.hazard.crumbleMs;
  if (family === 'bomb') return b.bomb.warnMs + b.bomb.countdownMs + b.speed.startMs; // the blast lasts one tick
  return b.coconut.warnMs + b.coconut.cellMs * size;
}

const objectsOf = (p: PieceSpec): number =>
  (p.family === 'shrink' ? 0 : p.family === 'coconut' || isPatrol(p.family) ? 1 : p.cells.length);
/** Hedges that are up together: a hedge holds its cells for the first half of its period. */
function hedgeLoad(hedges: readonly PieceSpec[]): number {
  const busy = (p: PieceSpec, t: number): boolean =>
    (((t - p.offsetMs) % p.periodMs) + p.periodMs) % p.periodMs < p.periodMs / 2;
  const at = (t: number): number => hedges.reduce((sum, p) => sum + (busy(p, t) ? p.cells.length : 0), 0);
  return Math.max(0, ...hedges.map(p => at(p.offsetMs)));
}
/** HM-R11 objects the pieces add to the board: every cell counts, a coconut or a patrol once, the storm ring not. */
export const liveObjects = (pieces: readonly PieceSpec[]): number =>
  pieces.filter(p => p.family !== 'hedge').reduce((sum, p) => sum + objectsOf(p), 0)
  + hedgeLoad(pieces.filter(p => p.family === 'hedge'));

/** HM-R1 a piece with the speed or rhythm of a stage. */
export function pieceAtStage(p: PieceSpec, stage: number): PieceSpec {
  const { fromStage, ...rest } = p;
  const from = Object.keys(fromStage ?? {}).map(Number).filter(s => s <= stage);
  return from.length ? { ...rest, ...fromStage![Math.max(...from)] } : rest;
}

type Say = (text: string) => void;
const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

function laneCells(raw: unknown, size: number): Cell[] | null {
  const l = raw as { axis?: unknown; index?: unknown; from?: unknown } | null | undefined;
  if (!l || (l.axis !== 'row' && l.axis !== 'col') || !int(l.index, 0, size - 1) || (l.from !== 'start' && l.from !== 'end')) return null;
  const index = l.index, cells = Array.from({ length: size }, (_, i) => (l.axis === 'row' ? { x: i, y: index } : { x: index, y: i }));
  return l.from === 'start' ? cells : cells.reverse();
}

const isPair = (c: unknown): c is [number, number] => Array.isArray(c) && c.length === 2 && c.every(Number.isInteger);
const apart = (a: Cell, b: Cell): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function placeOf(raw: { cells?: unknown; lane?: unknown; route?: unknown }, family: PieceFamily, size: number, say: Say): Cell[] {
  if (family === 'coconut') {
    const lane = laneCells(raw.lane, size);
    if (!lane) say(`lane must be {axis: row | col, index: 0..${size - 1}, from: start | end}`);
    return lane ?? [];
  }
  if (family === 'shrink') { // HM-R1 the storm always takes the whole outer ring
    if ([raw.cells, raw.route, raw.lane].some(place => place !== undefined)) say('shrink takes the outer ring; it has no cells');
    return ringCells(size, size);
  }
  const patrol = isPatrol(family), list = patrol ? raw.route : raw.cells;
  if (!Array.isArray(list) || list.length < (patrol ? 2 : 1) || !list.every(isPair)) {
    say(patrol ? 'route must be a list of at least two [x, y]' : 'cells must be a list of [x, y]');
    return [];
  }
  const cells = list.map(([x, y]) => ({ x, y }));
  if (family === 'bomb' && cells.length !== 1) say('a bomb has exactly one cell');
  if (patrol && cells.some((c, i) => i > 0 && apart(c, cells[i - 1]!) !== 1)) say('route must go from neighbour to neighbour');
  for (const { x, y } of cells) {
    if (!inBounds(size, size, x, y)) say(`cell ${x},${y} is off the grid`);
    else if (x === 0 || y === 0 || x === size - 1 || y === size - 1) say(`cell ${x},${y} is on the outer ring`); // BP-R13
  }
  return cells;
}

type RawSpeed = { cellMs?: unknown; periodMs?: unknown } | null;
/** HM-R1 the speed of a patrol; its period is always the round trip. */
function speedOf(raw: RawSpeed, standard: number, cells: number, say: Say): PatrolSpeed {
  const cellMs = raw?.cellMs ?? standard;
  if (!int(cellMs, 1, Number.MAX_SAFE_INTEGER)) { say('cellMs must be an integer >= 1'); return { cellMs: standard, periodMs: 1 }; }
  const periodMs = roundTripMs(cells, cellMs);
  if (cells > 1 && raw?.periodMs !== periodMs) say(`periodMs must be the round trip, ${periodMs}`);
  return { cellMs, periodMs };
}
interface StageRange { from: number; to: number }
function laterStages<T>(raw: unknown, stages: StageRange, say: Say, read: (value: unknown) => T): Record<number, T> {
  const entries = raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.entries(raw) : null;
  if (!entries || !entries.every(([s]) => String(Number(s)) === s && int(Number(s), stages.from, stages.to))) {
    say(`fromStage must name stages from ${stages.from} to ${stages.to}`);
    return {};
  }
  return Object.fromEntries(entries.map(([s, v]) => [s, read(v)]));
}
/** HM-R5 the new rhythm starts at a multiple of the old period, so the old one must be a multiple of the new one. */
function rhythmOf(raw: { periodMs?: unknown; offsetMs?: unknown } | null, first: Rhythm, least: number, say: Say): Rhythm {
  const periodMs = raw?.periodMs, offsetMs = raw?.offsetMs ?? first.offsetMs;
  if (!int(periodMs, least, first.periodMs) || first.periodMs % periodMs !== 0) {
    say(`fromStage periodMs must be >= ${least} and divide ${first.periodMs}`);
    return first;
  }
  if (!int(offsetMs, 0, periodMs - 1)) { say('fromStage offsetMs must be an integer from 0 to below its periodMs'); return first; }
  return { periodMs, offsetMs };
}

function turnOf(raw: unknown, periodMs: number, offsetMs: number, say: Say): Turn | undefined {
  const { roundMs, fromMs, toMs } = (raw ?? {}) as Partial<Record<keyof Turn, unknown>>;
  if (!int(roundMs, periodMs, Number.MAX_SAFE_INTEGER) || roundMs % periodMs !== 0) {
    say(`turn roundMs must be a multiple of ${periodMs}`);
    return;
  }
  if (!int(fromMs, 0, roundMs - 1) || !int(toMs, fromMs + 1, roundMs)) { say('turn must have 0 <= fromMs < toMs <= roundMs'); return; }
  const turn = { roundMs, fromMs, toMs };
  const starts = Array.from({ length: roundMs / periodMs }, (_, i) => offsetMs + i * periodMs);
  if (!starts.some(t => inTurn(turn, t))) say('no cycle starts in its turn');
  return turn;
}

type RawPiece = Partial<Record<
  'id' | 'family' | 'stage' | 'periodMs' | 'offsetMs' | 'cells' | 'lane' | 'route' | 'cellMs' | 'fromStage' | 'turn', unknown>>;
/** HM-R1 validate `pieces`; `taken` are the cells of the blueprint's own tiles. Problems go to `errors`. */
export function parsePieces(raw: unknown, b: Balance, size: number, taken: readonly Cell[], tag: string, errors: string[]): PieceSpec[] {
  if (!Array.isArray(raw)) { errors.push(`${tag}: pieces must be an array`); return []; }
  const out: PieceSpec[] = [], ids = new Set<string>();
  const used = new Map<number, 'tile' | PieceFamily>(taken.map(c => [key(size, c.x, c.y), 'tile']));
  raw.forEach((item, i) => {
    const r = (item ?? {}) as RawPiece;
    const id = typeof r.id === 'string' && r.id ? r.id : null, before = errors.length;
    const say = (text: string): void => { errors.push(`${tag} piece ${id ?? `#${i}`}: ${text}`); };
    if (!id) say('id must be a non-empty string');
    else if (ids.has(id)) say('duplicate id');
    else ids.add(id);
    const family = PIECE_FAMILIES.find(f => f === r.family);
    if (!family) { say(`unknown family '${String(r.family)}' (${PIECE_FAMILIES.join(', ')})`); return; }
    if (!int(r.stage, 1, b.level.perBiome)) say(`stage must be 1..${b.level.perBiome}`);
    const cells = placeOf(r, family, size, say), extra: Pick<PieceSpec, 'cellMs' | 'fromStage' | 'turn'> = {};
    const later = { from: (r.stage as number) + 1, to: b.level.perBiome };
    if (isPatrol(family)) {
      const standard = b.npc.variants[family].cellMs;
      extra.cellMs = speedOf(r, standard, cells.length, say).cellMs;
      const speed = (v: unknown): PatrolSpeed => speedOf(v as RawSpeed, standard, cells.length, say);
      if (r.fromStage !== undefined) extra.fromStage = laterStages(r.fromStage, later, say, speed);
    } else {
      const least = cycleMs(b, family, size), first = { periodMs: r.periodMs as number, offsetMs: r.offsetMs as number };
      if (r.cellMs !== undefined) say('cellMs is for patrols only');
      if (!int(r.periodMs, least, Number.MAX_SAFE_INTEGER)) say(`periodMs must be an integer >= ${least}`);
      else if (r.fromStage !== undefined) {
        const rhythm = (v: unknown): Rhythm => rhythmOf(v as Rhythm | null, first, least, say);
        if (family === 'hedge' || family === 'shrink') extra.fromStage = laterStages(r.fromStage, later, say, rhythm);
        else say('fromStage is for patrols, hedges and the storm only');
      }
    }
    const period = int(r.periodMs, 1, Number.MAX_SAFE_INTEGER) ? r.periodMs : null;
    if (period !== null && !int(r.offsetMs, 0, period - 1)) say('offsetMs must be an integer from 0 to below periodMs');
    else if (period !== null && r.turn !== undefined) {
      if (family === 'hedge' || family === 'shrink' || extra.fromStage) say('turn is not for hedges, the storm or a piece with fromStage');
      else extra.turn = turnOf(r.turn, period, r.offsetMs as number, say);
    }
    for (const { x, y } of cells) {
      const at = key(size, x, y), owner = used.get(at);
      if (owner && !(owner === 'coconut' && family === 'coconut')) say(`cell ${x},${y} is taken`);
      used.set(at, family);
    }
    if (errors.length > before) return;
    out.push({ id: id!, family, stage: r.stage as number, periodMs: period!, offsetMs: r.offsetMs as number, cells, ...extra });
  });
  return out;
}
