// tests/game/cellPx.test.ts
import { describe, expect, it, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
import { BOARD, cellPx } from '../../src/game/layout';
describe('GRID-R3 cell px', () => {
  it('GRID-R3 the board keeps its px size; cells scale with the grid', () => {
    expect(cellPx(17)).toBeCloseTo(BOARD.size / 17);
    expect(cellPx(11) * 11).toBeCloseTo(BOARD.size);
  });
});
