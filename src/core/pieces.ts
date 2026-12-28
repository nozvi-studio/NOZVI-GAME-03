// src/core/pieces.ts - HM-R1 authored timed pieces of a blueprint: a place, a stage and a rhythm. Phase lengths live in the balance.
import type { Balance } from './balance';
import { inBounds, key } from './grid';
import type { Cell } from './types';

export const PIECE_FAMILIES = ['coconut', 'gate', 'spike', 'cat', 'chicken'] as const;
export type PieceFamily = typeof PIECE_FAMILIES[number];
/** The two monsters that walk a route to and fro: `cat` is the slow one-eyed jelly, `chicken` the fast peeking pot. */
export type PatrolFamily = 'cat' | 'chicken';
export const isPatrol = (family: PieceFamily): family is PatrolFamily => family === 'cat' || family === 'chicken';
export interface PatrolSpeed { cellMs: number; periodMs: number }
/** `cells`: the places of a gate or spike; for a coconut its lane in rolling order; for a patrol its route. */
export interface PieceSpec { id: string; family: PieceFamily; stage: number; periodMs: number; offsetMs: number; cells: Cell[];
  /** Patrols only: ms per cell. */
  cellMs?: number;
  /** Patrols only: another speed from a later stage on. */
  fromStage?: Record<number, PatrolSpeed> }

/** HM-R3 a patrol walks to the end of its route and back. */
export const roundTripMs = (cells: number, cellMs: number): number => 2 * (cells - 1) * cellMs;

/** HM-R1 one cycle of a family, warning included; a period may not be shorter. */
export function cycleMs(b: Balance, family: Exclude<PieceFamily, PatrolFamily>, size: number): number {
  if (family === 'gate') return b.gate.openMs + b.gate.warnMs + b.gate.closedMs;
  if (family === 'spike') return b.spike.downMs + b.spike.warnMs + b.spike.upMs;
  return b.coconut.warnMs + b.coconut.cellMs * size;
}

/** HM-R11 objects a piece adds to the board: every cell counts, a coconut or a patrol once. */
export const liveObjects = (p: PieceSpec): number => (p.family === 'coconut' || isPatrol(p.family) ? 1 : p.cells.length);

/** HM-R1 a piece with the speed of a stage. */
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
  const patrol = isPatrol(family), list = patrol ? raw.route : raw.cells;
  if (!Array.isArray(list) || list.length < (patrol ? 2 : 1) || !list.every(isPair)) {
    say(patrol ? 'route must be a list of at least two [x, y]' : 'cells must be a list of [x, y]');
    return [];
  }
  const cells = list.map(([x, y]) => ({ x, y }));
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
function laterSpeeds(raw: unknown, stages: StageRange, standard: number, cells: number, say: Say): Record<number, PatrolSpeed> {
  const entries = raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.entries(raw) : null;
  if (!entries || !entries.every(([s]) => int(Number(s), stages.from, stages.to))) {
    say(`fromStage must name stages from ${stages.from} to ${stages.to}`);
    return {};
  }
  return Object.fromEntries(entries.map(([s, v]) => [s, speedOf(v as RawSpeed, standard, cells, say)]));
}

type RawPiece = Partial<Record<
  'id' | 'family' | 'stage' | 'periodMs' | 'offsetMs' | 'cells' | 'lane' | 'route' | 'cellMs' | 'fromStage', unknown>>;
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
    const cells = placeOf(r, family, size, say), patrol: Pick<PieceSpec, 'cellMs' | 'fromStage'> = {};
    if (isPatrol(family)) {
      const standard = b.npc.variants[family].cellMs;
      patrol.cellMs = speedOf(r, standard, cells.length, say).cellMs;
      const later = { from: (r.stage as number) + 1, to: b.level.perBiome };
      if (r.fromStage !== undefined) patrol.fromStage = laterSpeeds(r.fromStage, later, standard, cells.length, say);
    } else {
      if (r.cellMs !== undefined || r.fromStage !== undefined) say('cellMs and fromStage are for patrols only');
      const least = cycleMs(b, family, size);
      if (!int(r.periodMs, least, Number.MAX_SAFE_INTEGER)) say(`periodMs must be an integer >= ${least}`);
    }
    const period = int(r.periodMs, 1, Number.MAX_SAFE_INTEGER) ? r.periodMs : null;
    if (period !== null && !int(r.offsetMs, 0, period - 1)) say('offsetMs must be an integer from 0 to below periodMs');
    for (const { x, y } of cells) {
      const at = key(size, x, y), owner = used.get(at);
      if (owner && !(owner === 'coconut' && family === 'coconut')) say(`cell ${x},${y} is taken`);
      used.set(at, family);
    }
    if (errors.length > before) return;
    out.push({ id: id!, family, stage: r.stage as number, periodMs: period!, offsetMs: r.offsetMs as number, cells, ...patrol });
  });
  return out;
}
