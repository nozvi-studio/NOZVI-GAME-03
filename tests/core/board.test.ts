import { describe, expect, it } from 'vitest';
import { boardSize } from '../../src/core/board';
import { parseBalance } from '../../src/core/balance';
import raw from '../../config/balance.json';

const withSizes = (sizes: unknown) => ({ ...raw, board: { ...raw.board, sizeByBiome: sizes } });

describe('GRID-R1 board size per biome', () => {
  it('GRID-R1 shipped sizes are 11 13 13 15 15 17 by biome', () => {
    const b = parseBalance(raw);
    expect([1, 5, 6, 11, 16, 21, 26, 30].map(l => boardSize(b, l).cols)).toEqual([11, 11, 13, 13, 15, 15, 17, 17]);
    expect(boardSize(b, 7)).toEqual({ cols: 13, rows: 13 });
  });
  it('GRID-R1 without sizeByBiome the board is board.cols x board.rows', () => {
    const { sizeByBiome: _drop, ...board } = raw.board as typeof raw.board & { sizeByBiome?: number[] };
    const b = parseBalance({ ...raw, board });
    expect(boardSize(b, 1)).toEqual({ cols: 17, rows: 17 });
  });
  it.each([
    [[11, 13, 13, 15, 15], 'length'],
    [[12, 13, 13, 15, 15, 17], 'odd'],
    [[7, 13, 13, 15, 15, 17], 'range'],
    [[11, 13, 13, 15, 15, 23], 'range'],
    [[13, 11, 13, 15, 15, 17], 'shrink'],
  ])('GRID-R1 rejects sizeByBiome %j (%s)', sizes => {
    expect(() => parseBalance(withSizes(sizes))).toThrow(/sizeByBiome/);
  });
});
