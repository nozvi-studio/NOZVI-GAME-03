// tests/core/boardGuard.test.ts — GRID-R2 core reads the grid from the state, never from balance.board.
import { describe, expect, it } from 'vitest';

const sources = import.meta.glob('../../src/core/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('GRID-R2 grid source guard', () => {
  it('GRID-R2 no src/core rule reads balance.board.cols/rows (only board, balance, fixedTerrain templates and the 17-grid escape search may)', () => {
    const allowed = ['/board.ts', '/balance.ts', '/fixedTerrain.ts', '/escape.ts'];
    const hits = Object.entries(sources).filter(([f]) => !allowed.some(a => f.endsWith(a)))
      .filter(([, t]) => /\b(b|balance)\.board\b|=\s*(b|balance)\.board\b/.test(t)).map(([f]) => f);
    expect(hits).toEqual([]);
  });
});
