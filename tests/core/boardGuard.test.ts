// tests/core/boardGuard.test.ts — GRID-R2 core and the bot read the grid from the state, never from balance.board.
import { describe, expect, it } from 'vitest';

const core = import.meta.glob('../../src/core/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const bot = import.meta.glob('../../tools/bot/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const READS_BOARD = /\b(b|balance)\.board\b|=\s*(b|balance)\.board\b/;

const hits = (sources: Record<string, string>, allowed: readonly string[]): string[] =>
  Object.entries(sources).filter(([f]) => !allowed.some(a => f.endsWith(a))).filter(([, t]) => READS_BOARD.test(t)).map(([f]) => f);

describe('GRID-R2 grid source guard', () => {
  it('GRID-R2 no src/core rule reads balance.board.cols/rows (only board, balance, fixedTerrain templates and the 17-grid escape search may)', () => {
    expect(Object.keys(core).length).toBeGreaterThan(0);
    expect(hits(core, ['/board.ts', '/balance.ts', '/fixedTerrain.ts', '/escape.ts'])).toEqual([]);
  });
  it('GRID-R2 no tools/bot file reads balance.board.cols/rows (the bot measures the level grid from the state or boardSize)', () => {
    expect(Object.keys(bot).length).toBeGreaterThan(0);
    expect(hits(bot, [])).toEqual([]);
  });
});
