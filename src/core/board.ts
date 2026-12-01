// GRID-R1..R5 board size per biome and the coordinate shift at a biome change.
import type { Balance } from './balance';
import { biome } from './level';
import type { SimState } from './types';

export interface BoardSize { cols: number; rows: number }

/** GRID-R1 grid of a level: sizeByBiome[biome - 1] squared, or board.cols x board.rows when not configured. */
export function boardSize(b: Balance, level: number): BoardSize {
  const n = b.board.sizeByBiome?.[biome(b, level) - 1];
  return n === undefined ? { cols: b.board.cols, rows: b.board.rows } : { cols: n, rows: n };
}

/** GRID-R4 shift from 17-grid authored coordinates (b.board.cols) to the current grid; negative on small grids. Grids are square, so cols is used for both axes. */
export const startOffset = (b: Balance, board: BoardSize): number => (board.cols - b.board.cols) / 2;

/**
 * State fields that hold no board cells or hold directions ({x,y} unit vectors): s.dir, s.queue (queued turns).
 * Any new Dir-valued state key must be added here AND to the skip set of the shiftState test (tests/core/boardShift.test.ts),
 * otherwise a grow would add k to a direction.
 */
const SKIP = new Set(['dir', 'queue', 'rng', 'events', 'board']);

/** GRID-R5 add k to every board {x,y} held in the state (walks the state so new families are covered automatically). */
export function shiftState(s: SimState, k: number): void {
  const seen = new Set<object>();
  const walk = (v: unknown): void => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) { v.forEach(walk); return; }
    const o = v as Record<string, unknown>;
    if (typeof o.x === 'number' && typeof o.y === 'number') { o.x += k; o.y += k; }
    for (const [key, val] of Object.entries(o)) if (!SKIP.has(key)) walk(val);
  };
  for (const [key, val] of Object.entries(s)) if (!SKIP.has(key)) walk(val);
}

/** GRID-R5 single-axis board coordinates the {x,y} walker cannot see: the coconut lane index (row y or column x). */
export function shiftAxisFields(s: SimState, k: number): void {
  for (const roll of s.families.coconut.rolls) roll.index += k;
}
