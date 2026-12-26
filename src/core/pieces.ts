// src/core/pieces.ts - HM-R1 authored timed pieces of a blueprint: a place, a stage and a rhythm. Phase lengths live in the balance.
import type { Balance } from './balance';
import { inBounds, key } from './grid';
import type { Cell } from './types';

export const PIECE_FAMILIES = ['coconut', 'gate', 'spike'] as const;
export type PieceFamily = typeof PIECE_FAMILIES[number];
/** `cells`: the places of a gate or spike; for a coconut its lane in rolling order. */
export interface PieceSpec { id: string; family: PieceFamily; stage: number; periodMs: number; offsetMs: number; cells: Cell[] }

/** HM-R1 one cycle of a family, warning included; a period may not be shorter. */
export function cycleMs(b: Balance, family: PieceFamily, size: number): number {
  if (family === 'gate') return b.gate.openMs + b.gate.warnMs + b.gate.closedMs;
  if (family === 'spike') return b.spike.downMs + b.spike.warnMs + b.spike.upMs;
  return b.coconut.warnMs + b.coconut.cellMs * size;
}

/** HM-R11 objects a piece adds to the board: every cell counts, a coconut once. */
export const liveObjects = (p: PieceSpec): number => (p.family === 'coconut' ? 1 : p.cells.length);

const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;

function laneCells(raw: unknown, size: number): Cell[] | null {
  const l = raw as { axis?: unknown; index?: unknown; from?: unknown } | null | undefined;
  if (!l || (l.axis !== 'row' && l.axis !== 'col') || !int(l.index, 0, size - 1) || (l.from !== 'start' && l.from !== 'end')) return null;
  const index = l.index, cells = Array.from({ length: size }, (_, i) => (l.axis === 'row' ? { x: i, y: index } : { x: index, y: i }));
  return l.from === 'start' ? cells : cells.reverse();
}

function placeOf(raw: { cells?: unknown; lane?: unknown }, family: PieceFamily, size: number, say: (text: string) => void): Cell[] {
  if (family === 'coconut') {
    const lane = laneCells(raw.lane, size);
    if (!lane) say(`lane must be {axis: row | col, index: 0..${size - 1}, from: start | end}`);
    return lane ?? [];
  }
  const list = raw.cells;
  if (!Array.isArray(list) || list.length === 0 || !list.every(c => Array.isArray(c) && c.length === 2 && c.every(Number.isInteger))) {
    say('cells must be a list of [x, y]');
    return [];
  }
  const cells = (list as [number, number][]).map(([x, y]) => ({ x, y }));
  for (const { x, y } of cells) {
    if (!inBounds(size, size, x, y)) say(`cell ${x},${y} is off the grid`);
    else if (x === 0 || y === 0 || x === size - 1 || y === size - 1) say(`cell ${x},${y} is on the outer ring`); // BP-R13
  }
  return cells;
}

/** HM-R1 validate `pieces`; `taken` are the cells of the blueprint's own tiles. Problems go to `errors`. */
export function parsePieces(raw: unknown, b: Balance, size: number, taken: readonly Cell[], tag: string, errors: string[]): PieceSpec[] {
  if (!Array.isArray(raw)) { errors.push(`${tag}: pieces must be an array`); return []; }
  const out: PieceSpec[] = [], ids = new Set<string>();
  const used = new Map<number, 'tile' | PieceFamily>(taken.map(c => [key(size, c.x, c.y), 'tile']));
  raw.forEach((item, i) => {
    const r = (item ?? {}) as Partial<Record<'id' | 'family' | 'stage' | 'periodMs' | 'offsetMs' | 'cells' | 'lane', unknown>>;
    const id = typeof r.id === 'string' && r.id ? r.id : null, before = errors.length;
    const say = (text: string): void => { errors.push(`${tag} piece ${id ?? `#${i}`}: ${text}`); };
    if (!id) say('id must be a non-empty string');
    else if (ids.has(id)) say('duplicate id');
    else ids.add(id);
    const family = PIECE_FAMILIES.find(f => f === r.family);
    if (!family) { say(`unknown family '${String(r.family)}' (${PIECE_FAMILIES.join(', ')})`); return; }
    if (!int(r.stage, 1, b.level.perBiome)) say(`stage must be 1..${b.level.perBiome}`);
    const least = cycleMs(b, family, size);
    if (!int(r.periodMs, least, Number.MAX_SAFE_INTEGER)) say(`periodMs must be an integer >= ${least}`);
    else if (!int(r.offsetMs, 0, r.periodMs - 1)) say('offsetMs must be an integer from 0 to below periodMs');
    const cells = placeOf(r, family, size, say);
    for (const { x, y } of cells) {
      const at = key(size, x, y), owner = used.get(at);
      if (owner && !(owner === 'coconut' && family === 'coconut')) say(`cell ${x},${y} is taken`);
      used.set(at, family);
    }
    if (errors.length > before) return;
    out.push({ id: id!, family, stage: r.stage as number, periodMs: r.periodMs as number, offsetMs: r.offsetMs as number, cells });
  });
  return out;
}
