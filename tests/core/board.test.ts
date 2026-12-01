import { describe, expect, it } from 'vitest';
import { boardSize } from '../../src/core/board';
import { createSim } from '../../src/core';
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
  it('GRID-R1 GRID-R4 rejects sizeByBiome whose parity differs from board.cols (startOffset must be an integer)', () => {
    const even = { ...raw, board: { ...raw.board, cols: 18, rows: 18, sizeByBiome: [11, 13, 13, 15, 15, 17] } };
    expect(() => parseBalance(even)).toThrow(/sizeByBiome.*parity/);
  });
});

describe('GRID-R4 start position per grid', () => {
  it('GRID-R4 a run on an 11 grid starts the snake at the same place relative to the centre', () => {
    const b = parseBalance(raw);
    const s = createSim(b, 1, { startLevel: 1 }).snapshot();
    expect(s.board).toEqual({ cols: 11, rows: 11 });
    expect(s.snake).toEqual([{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }, { x: 2, y: 5 }]);
    const s26 = createSim(b, 1, { startLevel: 26 }).snapshot();
    expect(s26.snake[0]).toEqual({ x: 8, y: 8 });
  });
});

describe('GRID-R4 middle grid', () => {
  it('GRID-R4 startLevel 7 gives a 13 grid and the 17-grid start shifted by -2', () => {
    const b = parseBalance(raw), s = createSim(b, 1, { startLevel: 7 }).snapshot();
    expect(s.board).toEqual({ cols: 13, rows: 13 });
    expect(s.snake[0]).toEqual({ x: 6, y: 6 });
  });
});
