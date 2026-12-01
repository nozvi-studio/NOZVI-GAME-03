// GRID-R1..R5 board size per biome and the coordinate shift at a biome change.
import type { Balance } from './balance';
import { biome } from './level';

export interface BoardSize { cols: number; rows: number }

/** GRID-R1 grid of a level: sizeByBiome[biome - 1] squared, or board.cols x board.rows when not configured. */
export function boardSize(b: Balance, level: number): BoardSize {
  const n = b.board.sizeByBiome?.[biome(b, level) - 1];
  return n === undefined ? { cols: b.board.cols, rows: b.board.rows } : { cols: n, rows: n };
}
