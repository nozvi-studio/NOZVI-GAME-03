// tests/core/fixedTerrainGrid.test.ts - GRID-R2 fixed terrain on the level grid (MEC-019-R15).
import { describe, expect, it } from 'vitest';
import { parseBalance, withTerrain } from '../../src/core';
import { boardSize } from '../../src/core/board';
import { layoutFor } from '../../src/core/fixedTerrain';
import raw from '../../config/balance.json';
import terrain from '../../config/terrain.json';

const b = withTerrain(parseBalance(raw), terrain);

describe('GRID-R2 fixed terrain on the level grid', () => {
  it('GRID-R2 every level 1..30 layout lies inside the grid and off the outer ring', () => {
    for (let level = 1; level <= 30; level++) for (const seed of [1, 2, 3, 4]) {
      const n = boardSize(b, level).cols;
      for (const t of layoutFor(b.terrainSet!, b, level, seed).tiles) {
        expect(t.x, `L${level} ${t.x},${t.y}`).toBeGreaterThanOrEqual(1);
        expect(t.x).toBeLessThanOrEqual(n - 2);
        expect(t.y).toBeGreaterThanOrEqual(1);
        expect(t.y).toBeLessThanOrEqual(n - 2);
      }
    }
  });
  it('GRID-R2 b1s1 on the 11 grid keeps its row shifted by -3 (authored y 5 -> y 2, or 8 when mirrored top-bottom)', () => {
    const tiles = layoutFor(b.terrainSet!, b, 1, 1).tiles;
    const ys = new Set(tiles.map(t => t.y));
    expect(ys.size).toBe(1);
    expect([2, 8]).toContain([...ys][0]);
  });
});
