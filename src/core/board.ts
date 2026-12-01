// GRID-R1..R5 board size per biome and the coordinate shift at a biome change.
import type { Balance } from './balance';
import { biome } from './level';

export interface BoardSize { cols: number; rows: number }

/** GRID-R1 grid of a level: sizeByBiome[biome - 1] squared, or board.cols x board.rows when not configured. */
export function boardSize(b: Balance, level: number): BoardSize {
  const n = b.board.sizeByBiome?.[biome(b, level) - 1];
  return n === undefined ? { cols: b.board.cols, rows: b.board.rows } : { cols: n, rows: n };
}

/** GRID-R4 shift from 17-grid authored coordinates (b.board.cols) to the current grid; negative on small grids. Grids are square, so cols is used for both axes. */
export const startOffset = (b: Balance, board: BoardSize): number => (board.cols - b.board.cols) / 2;
