// tests/core/fixedTerrainGrid.test.ts - GRID-R2 fixed terrain on the level grid (MEC-019-R15).
import { describe, expect, it } from 'vitest';
import { parseBalance, withTerrain } from '../../src/core';
import { boardSize } from '../../src/core/board';
import { layoutFor, variantFor, type Variant } from '../../src/core/fixedTerrain';
import raw from '../../config/balance.json';
import terrain from '../../config/terrain.json';

const b = withTerrain(parseBalance(raw), terrain);

describe('GRID-R2 fixed terrain on the level grid', () => {
  it('GRID-R2 shipped templates lose no tile on their level grids, all four variants', () => {
    const MAX_SEED = 500; // enough seeds to hit every variant of every level
    for (let level = 1; level <= 30; level++) {
      const seen = new Set<Variant>();
      for (let seed = 1; seed <= MAX_SEED && seen.size < 4; seed++) {
        const v = variantFor(b, level, seed);
        if (seen.has(v)) continue;
        seen.add(v);
        const layout = layoutFor(b.terrainSet!, b, level, seed);
        const template = b.terrainSet!.templates.find(t => t.id === layout.templateId)!;
        const n = boardSize(b, level).cols;
        expect(layout.variant).toBe(v);
        expect(layout.tiles.length, `L${level} variant ${v} on ${n}x${n}`).toBe(template.tiles.length); // cropping removed nothing
      }
      expect([...seen].sort(), `L${level} variants`).toEqual([0, 1, 2, 3]);
    }
  });
  it('GRID-R2 b1s1 on the 11 grid keeps its row shifted by -3 (authored y 5 -> y 2, or 8 when mirrored top-bottom)', () => {
    const tiles = layoutFor(b.terrainSet!, b, 1, 1).tiles;
    const ys = new Set(tiles.map(t => t.y));
    expect(ys.size).toBe(1);
    expect([2, 8]).toContain([...ys][0]);
  });
});
