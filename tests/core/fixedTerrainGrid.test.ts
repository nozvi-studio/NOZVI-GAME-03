// tests/core/fixedTerrainGrid.test.ts - GRID-R2 fixed terrain on the level grid (BP-R1 blueprints are authored per grid size, MEC-019-R15).
import { describe, expect, it } from 'vitest';
import { parseBalance, withTerrain } from '../../src/core';
import { blueprintLayout } from '../../src/core/blueprint';
import { boardSize } from '../../src/core/board';
import raw from '../../config/balance.json';
import terrain from '../fixtures/terrain.fixture.json';

const b = withTerrain(parseBalance(structuredClone(raw)), structuredClone(terrain));
const withVariants = withTerrain(parseBalance({ ...structuredClone(raw), fixedTerrain: { ...raw.fixedTerrain, variants: true } }), structuredClone(terrain));

describe('GRID-R2 fixed terrain on the level grid', () => {
  it('GRID-R2 the last level of each biome holds every blueprint tile inside its grid, mirrored or not', () => {
    for (let level = b.level.perBiome; level <= b.level.maxLevel; level += b.level.perBiome) {
      const n = boardSize(b, level).cols, bp = b.terrainSet!.blueprints.find(x => `b${x.biome}` === blueprintLayout(b.terrainSet!, b, level, 1).id)!;
      expect(bp.size, `L${level}`).toBe(n);
      for (const [set, bal] of [[b.terrainSet!, b], [withVariants.terrainSet!, withVariants]] as const)
        for (let seed = 1; seed <= 8; seed++) {
          const tiles = blueprintLayout(set, bal, level, seed).tiles;
          expect(tiles.length, `L${level} seed ${seed}`).toBe(bp.tiles.length);
          expect(tiles.every(t => t.x >= 1 && t.y >= 1 && t.x <= n - 2 && t.y <= n - 2)).toBe(true);
        }
    }
  });
  it('GRID-R2 biome 1 on the 11 grid: the first row sits at y 2 (old 17-grid y 5 shifted by -3)', () => {
    const ys = new Set(blueprintLayout(b.terrainSet!, b, 1, 1).tiles.map(t => t.y));
    expect([...ys]).toEqual([2]);
  });
});
