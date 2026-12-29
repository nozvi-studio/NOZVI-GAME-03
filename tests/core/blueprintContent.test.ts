// BP-R10..R14 content guard: the shipped placeholder blueprints (S2, spec section 5) pass every design check.
import { en } from '../../src/game/i18n/en';
import { describe, expect, it } from 'vitest';
import raw from '../../config/balance.json';
import terrain from '../../config/terrain.json';
import { parseBalance } from '../../src/core/balance';
import { blueprintLayout, layoutPieces, parseBlueprints, pieceIntro } from '../../src/core/blueprint';
import { PIECE_FAMILIES } from '../../src/core/pieces';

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

  it.each([4, 5, 6])('HM-R12 biome %i is symmetric by half a turn, walls and timed pieces alike, on every level', biome => {
    const b = parseBalance(structuredClone(raw)), bp = parseBlueprints(structuredClone(terrain), b).blueprints[biome - 1]!;
    const half = (list: readonly { x: number; y: number }[]) => list.map(c => `${bp.size - 1 - c.x},${bp.size - 1 - c.y}`).sort();
    const same = (list: readonly { x: number; y: number }[]) => list.map(c => `${c.x},${c.y}`).sort();
    for (let stage = 1; stage <= 5; stage++) {
      const tiles = bp.tiles.filter(t => t.stage <= stage);
      expect(half(tiles), `walls, stage ${stage}`).toEqual(same(tiles));
      for (const family of PIECE_FAMILIES) {
        const cells = bp.pieces!.filter(p => p.family === family && p.stage <= stage).flatMap(p => p.cells);
        expect(half(cells), `${family}, stage ${stage}`).toEqual(same(cells));
      }
    }
  });
  it('BP-R6 the bar names every map as its blueprint does', () => {
    const names = parseBlueprints(structuredClone(terrain), parseBalance(structuredClone(raw))).blueprints.map(bp => [`biome.terrain.b${bp.biome}`, bp.name]);
    for (const [k, name] of names) expect((en as Record<string, string>)[k!]).toBe(name);
  });
  it('HM-R13 every timed family of L16-30 is introduced once, one per level', () => {
    const b = parseBalance(structuredClone(raw)), set = parseBlueprints(structuredClone(terrain), b);
    const intro = Array.from({ length: 30 }, (_, i) => [i + 1, pieceIntro(set, b, i + 1)]).filter(([, name]) => name);
    expect(intro).toEqual([[16, 'coconut'], [17, 'gate'], [18, 'spike'], [21, 'npc'], [26, 'maze'], [27, 'shrink'], [28, 'bomb']]);
  });
  it('HM-R5 the hedge pairs of the garden are never up together, on any level', () => {
    const b = parseBalance(structuredClone(raw)), set = parseBlueprints(structuredClone(terrain), b);
    for (const level of [28, 29, 30]) {
      const [n, w] = layoutPieces(set, b, level, 1).filter(p => p.family === 'hedge');
      expect([level, n!.periodMs, Math.abs(w!.offsetMs - n!.offsetMs)]).toEqual([level, level === 30 ? 14400 : 28800, n!.periodMs / 2]);
    }
  });
  it('HM-R3 the two gates of the fort are never closed together', () => {
    const b = parseBalance(structuredClone(raw)), gates = parseBlueprints(structuredClone(terrain), b).blueprints[3]!.pieces!.filter(p => p.family === 'gate');
    const closed = (p: { periodMs: number; offsetMs: number }, t: number) =>
      (t - p.offsetMs + p.periodMs) % p.periodMs >= b.gate.openMs + b.gate.warnMs;
    expect(gates).toHaveLength(2);
    for (let t = 0; t < gates[0]!.periodMs; t++) expect(gates.every(p => closed(p, t))).toBe(false);
  });
});
