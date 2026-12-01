// GRID-R1 tests built on a 17 x 17 board use a balance without sizeByBiome.
import type { Balance } from '../../src/core/balance';

/** The shipped balance on a fixed 17 x 17 grid (strips board.sizeByBiome). */
export const fixedGrid17 = (b: Balance): Balance => ({ ...b, board: { cols: b.board.cols, rows: b.board.rows } });
