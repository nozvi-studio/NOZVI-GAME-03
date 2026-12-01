// tests/core/boardGuard.test.ts — GRID-R2 core reads the grid from the state, never from balance.board.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = (dir: string): string[] => readdirSync(dir).flatMap(f => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
});

describe('GRID-R2 grid source guard', () => {
  it('GRID-R2 no src/core rule reads balance.board.cols/rows (only board.ts and fixedTerrain templates may)', () => {
    const allowed = ['board.ts', 'balance.ts', 'fixedTerrain.ts', 'escape.ts'];
    const hits = files('src/core').filter(f => !allowed.some(a => f.endsWith(a)))
      .filter(f => /\b(b|balance)\.board\b|=\s*(b|balance)\.board\b/.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
