// BP-R10..R14 content guard: the shipped placeholder blueprints (S2, spec section 5) pass every design check.
import { describe, expect, it } from 'vitest';
import raw from '../../config/balance.json';
import terrain from '../../config/terrain.json';
import { parseBalance } from '../../src/core/balance';
import { blueprintLayout, parseBlueprints } from '../../src/core/blueprint';

describe('BP-R10..R14 shipped blueprints', () => {
  it('BP-R10..R14 shipped blueprints pass every design check on every level 1..30', () => {
    const b = parseBalance(structuredClone(raw));
    expect(() => parseBlueprints(structuredClone(terrain), b)).not.toThrow();
  });

  it('BP-R1 one blueprint per biome, each sized to its biome grid (GRID-R1)', () => {
    const b = parseBalance(structuredClone(raw)), set = parseBlueprints(structuredClone(terrain), b);
    expect(set.blueprints.map(x => [x.biome, x.size])).toEqual(b.board.sizeByBiome!.map((n, i) => [i + 1, n]));
  });

  it('BP-R3 every level 1..30 has a non-empty layout inside its grid', () => {
    const b = parseBalance(structuredClone(raw)), set = parseBlueprints(structuredClone(terrain), b);
    for (let level = 1; level <= b.level.maxLevel; level++) {
      const l = blueprintLayout(set, b, level, 1), n = set.blueprints.find(x => `b${x.biome}` === l.id)!.size;
      expect(l.tiles.length, `L${level}`).toBeGreaterThan(0);
      for (const t of l.tiles) expect(t.x >= 1 && t.y >= 1 && t.x <= n - 2 && t.y <= n - 2, `L${level} ${t.x},${t.y}`).toBe(true);
    }
  });
});
