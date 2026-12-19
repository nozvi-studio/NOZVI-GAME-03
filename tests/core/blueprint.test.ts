import { describe, expect, it } from 'vitest';
import json from '../../config/balance.json';
import { blueprintLayout, checkBlueprint, checkBlueprintIssues, levelInBiome, startLane, parseBlueprints, variantFor, type Blueprint, type BlueprintKind } from '../../src/core/blueprint';
import { boardSize } from '../../src/core/board';
import { loadBalance } from '../support/balance';

// BP-R1 blueprints are sized per biome, so these tests keep the shipped board.sizeByBiome.
const sizes = json.board.sizeByBiome;
const balance = (patch?: (j: any) => void) => loadBalance(j => { j.board.sizeByBiome = [...sizes]; patch?.(j); });
const b = balance();
const biomes = b.level.maxLevel / b.level.perBiome;
const sizeOf = (bi: number) => boardSize(b, (bi - 1) * b.level.perBiome + 1).cols;

/** Rows of a `size` x `size` blueprint with cells separated by one space; `put` maps "x,y" to a cell such as "R1". */
function bp(size: number, put: Record<string, string> = {}): string[] {
  return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => put[`${x},${y}`] ?? '..').join(' '));
}
const raw = (biome: number, put: Record<string, string> = {}) => ({ biome, name: `Biome ${biome}`, rows: bp(sizeOf(biome), put) });
const allRaw = (over: Record<number, Record<string, string>> = {}) => Array.from({ length: biomes }, (_, i) => raw(i + 1, over[i + 1]));
/** A Blueprint built directly (no parse checks), so design checks can be fed unfair maps. */
function blueprint(biome: number, put: Record<string, string>): Blueprint {
  const tiles = Object.entries(put).map(([k, c]) => {
    const [x, y] = k.split(',').map(Number);
    return { x: x!, y: y!, kind: c[0] as BlueprintKind, stage: Number(c[1]) };
  });
  return { biome, name: `Biome ${biome}`, size: sizeOf(biome), tiles };
}
const at = (x: number, y: number, cell: string) => ({ [`${x},${y}`]: cell });

describe('BP-R1..R3 blueprint format and layout', () => {
  it('BP-R1 parses cells "..", "R1", "F3", "I2", "M5" into tiles with kind and stage', () => {
    const set = parseBlueprints({ blueprints: allRaw({ 1: { ...at(2, 2, 'R1'), ...at(3, 2, 'F3'), ...at(7, 8, 'I2'), ...at(8, 2, 'M5') } }) }, b);
    const one = set.blueprints.find(x => x.biome === 1)!;
    expect(one.size).toBe(sizeOf(1));
    expect(one.name).toBe('Biome 1');
    expect([...one.tiles].sort((p, q) => p.y - q.y || p.x - q.x)).toEqual([
      { x: 2, y: 2, kind: 'R', stage: 1 }, { x: 3, y: 2, kind: 'F', stage: 3 }, { x: 8, y: 2, kind: 'M', stage: 5 }, { x: 7, y: 8, kind: 'I', stage: 2 }]);
    expect(set.blueprints.map(x => x.size)).toEqual(sizes);
  });

  const withoutBiome2 = allRaw().filter(x => x.biome !== 2);
  const dupBiome2 = [...allRaw(), raw(2)];
  const wrongSize = allRaw().map(x => x.biome === 3 ? { ...x, rows: bp(sizeOf(3) + 2) } : x);
  const wrongRows = allRaw().map(x => x.biome === 3 ? { ...x, rows: x.rows.slice(1) } : x);
  const wrongCells = allRaw().map(x => x.biome === 3 ? { ...x, rows: x.rows.map((r, y) => y === 4 ? r + ' ..' : r) } : x);
  const cell = (c: string) => allRaw({ 2: at(4, 3, c) });
  it.each([
    ['missing biome', withoutBiome2, /b2.*missing/],
    ['duplicate biome', dupBiome2, /b2.*duplicate/],
    ['size different from boardSize', wrongSize, /b3.*rows/],
    ['wrong row count', wrongRows, /b3.*rows/],
    ['wrong cell count in a row', wrongCells, /b3.*row 4/],
    ['unknown kind X1', cell('X1'), /b2.*4,3.*X1.*kind/],
    ['stage 0', cell('R0'), /b2.*4,3.*R0.*stage/],
    ['stage 6', cell('R6'), /b2.*4,3.*R6.*stage/],
    ['malformed cell R', cell('R'), /b2.*4,3.*'R'/],
    ['malformed cell R12', cell('R12'), /b2.*4,3.*R12/],
  ])('BP-R2 rejects %s', (_name, blueprints, msg) => {
    expect(() => parseBlueprints({ blueprints }, b)).toThrow(msg);
  });
  it('BP-R2 rejects a non-object file and lists every problem in one error', () => {
    expect(() => parseBlueprints({}, b)).toThrow(/terrain\.json: .*blueprints/);
    expect(() => parseBlueprints({ blueprints: allRaw({ 1: at(2, 2, 'X1'), 4: at(2, 2, 'R9') }) }, b)).toThrow(/b1.*X1.*; .*b4.*R9/);
  });
  it('BP-R2 runs the design checks and names biome, level and rule', () => {
    expect(() => parseBlueprints({ blueprints: allRaw({ 6: at(0, 5, 'R2') }) }, b)).toThrow(/b6 L2: .*\(BP-R13\)/);
  });

  // stage s of biome 1 has s tiles spread over the map, away from the start lane (row 5 on the 11 grid)
  const stages: Record<string, string> = { ...at(2, 2, 'R1'), ...at(8, 2, 'F2'), ...at(8, 3, 'F2'), ...at(2, 8, 'I3'), ...at(3, 8, 'I3'), ...at(4, 8, 'I3'),
    ...at(8, 8, 'M4'), ...at(8, 7, 'M4'), ...at(7, 8, 'M4'), ...at(7, 7, 'M4'), ...at(5, 2, 'R5') };
  const set = parseBlueprints({ blueprints: allRaw({ 1: stages, 2: at(2, 2, 'R1') }) }, b);
  it('BP-R3 layout of each level in the biome has exactly the tiles with stage <= levelInBiome', () => {
    expect([1, 2, 5, 6, 30].map(n => levelInBiome(b, n))).toEqual([1, 2, 5, 1, 5]);
    const l1 = blueprintLayout(set, b, 1, 7);
    expect(l1).toEqual({ id: 'b1', name: 'Biome 1', tiles: [{ x: 2, y: 2, kind: 'R' }] });
    const l4 = blueprintLayout(set, b, 4, 7);
    expect(l4.tiles).toHaveLength(1 + 2 + 3 + 4);
    expect(l4.tiles.some(t => t.x === 5 && t.y === 2)).toBe(false);
    expect(blueprintLayout(set, b, 6, 7)).toEqual({ id: 'b2', name: 'Biome 2', tiles: [{ x: 2, y: 2, kind: 'R' }] });
  });
  it('BP-R3 levels only add: layout(L) ⊆ layout(L+1) inside a biome', () => {
    for (let n = 1; n < b.level.perBiome; n++) {
      const cur = blueprintLayout(set, b, n, 3).tiles, next = blueprintLayout(set, b, n + 1, 3).tiles;
      for (const t of cur) expect(next).toContainEqual(t);
      expect(next.length).toBeGreaterThan(cur.length);
    }
  });
  it('BP-R3 variants on: one seed-picked mirror per biome on the blueprint size', () => {
    const bv = balance(j => { j.fixedTerrain.variants = true; });
    const n = sizeOf(1);
    for (let seed = 1; seed <= 40; seed++) {
      const v = variantFor(bv, 1, seed);
      expect(variantFor(bv, 5, seed)).toBe(v);
      const t = blueprintLayout(set, bv, 1, seed).tiles[0]!;
      expect(t).toEqual({ x: v & 1 ? n - 1 - 2 : 2, y: v & 2 ? n - 1 - 2 : 2, kind: 'R' });
    }
    expect(new Set(Array.from({ length: 40 }, (_, i) => variantFor(bv, 1, i + 1))).size).toBe(4);
  });
});

describe('BP-R10..R14 design checks', () => {
  it('BP-R14 balance: maxFractionByBiome lists one fraction in [0, 1] per biome; shipped variants off, maxRigs 40', () => {
    expect(b.fixedTerrain).toMatchObject({ variants: false, maxRigs: 40, maxFractionByBiome: [0.12, 0.15, 0.15, 0.18, 0.18, 0.2] });
    expect(() => balance(j => { j.fixedTerrain.maxFractionByBiome.pop(); })).toThrow(/maxFractionByBiome must list one fraction per biome/);
    expect(() => balance(j => { j.fixedTerrain.maxFractionByBiome[2] = 1.5; })).toThrow(/maxFractionByBiome\[2\]/);
  });
  // biome 6 is the 17 grid (startOffset 0): start lane = row 8, x 5..12
  it('BP-R10..R14 an empty blueprint of every biome is fair', () => {
    for (let bi = 1; bi <= biomes; bi++) expect(checkBlueprint(blueprint(bi, {}), b)).toEqual([]);
  });
  it('BP-R10 rejects a level whose free cells (I/M count as free) split into two regions', () => {
    const ring: Record<string, string> = {};
    for (let i = 2; i <= 5; i++) Object.assign(ring, at(i, 2, 'R2'), at(i, 5, 'R2'), at(2, i, 'F2'), at(5, i, 'F2'));
    const out = checkBlueprint(blueprint(6, ring), b);
    expect(out.some(m => /^b6 L2: .*\(BP-R10\)$/.test(m))).toBe(true);
    expect(out.some(m => /^b6 L1: /.test(m))).toBe(false);
    // the same pocket closed only by ice and mud stays one region
    const soft = Object.fromEntries(Object.entries(ring).map(([k, c], i) => [k, (i % 2 ? 'I' : 'M') + c[1]]));
    expect(checkBlueprint(blueprint(6, soft), b).filter(m => m.includes('BP-R10'))).toEqual([]);
  });
  it('BP-R11 (owner 2026-12-03, option B) a 1-wide passage open at both ends and a 1-cell gap to the board edge are allowed', () => {
    expect(checkBlueprint(blueprint(6, { ...at(5, 2, 'R1'), ...at(5, 4, 'R1') }), b).filter(m => m.includes('BP-R11'))).toEqual([]);
    expect(checkBlueprint(blueprint(6, { ...at(1, 5, 'R1'), ...at(1, 6, 'R1'), ...at(1, 7, 'R1') }), b).filter(m => m.includes('BP-R11'))).toEqual([]);
  });
  it('BP-R11 rejects a 1-wide dead end and a pocket behind a 1-wide gate with no 2 x 2 room to turn', () => {
    // dead end: 8,8 is closed on three sides
    const spur = checkBlueprintIssues(blueprint(6, { ...at(7, 8, 'R1'), ...at(9, 8, 'R1'), ...at(8, 9, 'R1') }), b).filter(i => i.rule === 'BP-R11');
    expect(spur.some(i => i.level === 1 && i.cells.some(c => c.x === 8 && c.y === 8))).toBe(true);
    // pocket 4,10..5,10 (2 x 1) behind the gate 4,9: walls around it
    const walls = ['3,9', '5,9', '3,10', '6,10', '3,11', '4,11', '5,11', '6,9', '6,11'];
    const pocket = checkBlueprintIssues(blueprint(6, Object.fromEntries(walls.map(k => [k, 'R2']))), b).filter(i => i.rule === 'BP-R11');
    expect(pocket.some(i => i.level === 2 && i.cells.some(c => c.x === 5 && c.y === 10))).toBe(true);
    // the same pocket made 2 x 2 (room to turn) is allowed
    const room = ['3,9', '5,9', '6,9', '3,10', '6,10', '3,11', '6,11', '3,12', '4,12', '5,12', '6,12'];
    expect(checkBlueprintIssues(blueprint(6, Object.fromEntries(room.map(k => [k, 'R2']))), b).filter(i => i.rule === 'BP-R11')).toEqual([]);
  });
  it.each(['R', 'F', 'I', 'M'])('BP-R12 (owner 2026-12-03) rejects a start lane cell that is %s only on run-start levels (1 + checkpoint starts)', kind => {
    expect(checkBlueprint(blueprint(6, at(12, 8, kind + '3')), b).filter(m => m.includes('BP-R12'))).toEqual([]); // L28 is never a run start
    expect(checkBlueprint(blueprint(2, at(9, 6, kind + '1')), b)).toContainEqual(expect.stringMatching(/^b2 L1: .*\(BP-R12\)$/)); // L6 = checkpoint start
    expect(checkBlueprint(blueprint(1, at(2, 5, kind + '2')), b).filter(m => m.includes('BP-R12')).map(m => m.slice(0, 5))).toEqual(['b1 L4']); // L2, L3, L5 skip
    // on the 11 grid the lane is shifted by startOffset (-3): head 5,5, body to 2,5, ahead to 9,5
    expect(checkBlueprint(blueprint(1, at(2, 5, kind + '1')), b)).toContainEqual(expect.stringMatching(/^b1 L1: .*\(BP-R12\)$/));
    expect(checkBlueprint(blueprint(1, at(10 - 1, 5, kind + '1')), b)).toContainEqual(expect.stringMatching(/\(BP-R12\)$/));
    expect(checkBlueprint(blueprint(1, at(10 - 1, 4, kind + '1')), b).filter(m => m.includes('BP-R12'))).toEqual([]);
  });
  it('BP-R13 rejects any tile on the outer ring', () => {
    for (const [x, y] of [[0, 5], [16, 9], [7, 0], [9, 16]]) expect(checkBlueprint(blueprint(6, at(x!, y!, 'M1')), b))
      .toContainEqual(expect.stringMatching(/^b6 L1: .*\(BP-R13\)$/));
  });
  it('BP-R14 rejects solid (R+F) above maxFractionByBiome × cells, rigged (R+F) above maxRigs, and level 1 of biome 1 above firstMaxCells', () => {
    const block = { ...at(2, 2, 'R2'), ...at(3, 2, 'R2'), ...at(2, 3, 'F2'), ...at(3, 3, 'F2') };
    const frac = balance(j => { j.fixedTerrain.maxFractionByBiome[0] = 0.03; }); // floor(121 x 0.03) = 3 < 4
    expect(checkBlueprint(blueprint(1, block), frac)).toContainEqual(expect.stringMatching(/^b1 L2: 4 solid cells > 3 .*\(BP-R14\)$/));
    expect(checkBlueprint(blueprint(1, block), b)).toEqual([]);
    const rigs = balance(j => { j.fixedTerrain.maxRigs = 3; });
    expect(checkBlueprint(blueprint(6, block), rigs)).toContainEqual(expect.stringMatching(/^b6 L2: 4 rigged cells > 3 .*\(BP-R14\)$/));
    const six = { ...at(7, 7, 'M1'), ...at(8, 7, 'M1'), ...at(7, 8, 'M1'), ...at(8, 8, 'M1'), ...at(7, 9, 'M1'), ...at(8, 9, 'M1') };
    expect(checkBlueprint(blueprint(1, six), b)).toContainEqual(expect.stringMatching(/^b1 L1: 6 tiles > 5 .*\(BP-R14\)$/));
    expect(checkBlueprint(blueprint(2, six), b)).toEqual([]);
  });
  it('BP-R7 (lead ruling) rejects an ice cell whose non-ice 4-neighbour is R/F or off the grid on a level where both exist', () => {
    const out = checkBlueprint(blueprint(6, { ...at(10, 3, 'I1'), ...at(11, 3, 'I2'), ...at(12, 3, 'R3'), ...at(12, 4, 'R3') }), b);
    expect(out.filter(m => m.includes('BP-R7'))).toEqual([
      'b6 L3: ice cell 11,3 touches a solid or off-grid cell 12,3 (BP-R7)', 'b6 L4: ice cell 11,3 touches a solid or off-grid cell 12,3 (BP-R7)',
      'b6 L5: ice cell 11,3 touches a solid or off-grid cell 12,3 (BP-R7)']);
    expect(checkBlueprint(blueprint(6, at(0, 3, 'I1')), b)).toContainEqual(expect.stringMatching(/^b6 L1: ice cell 0,3 .* -1,3 \(BP-R7\)$/));
    expect(checkBlueprint(blueprint(6, { ...at(10, 3, 'M1'), ...at(11, 3, 'R1'), ...at(11, 4, 'R1') }), b).filter(m => m.includes('BP-R7'))).toEqual([]);
  });
  it('BP-R10..R14 checks run on each mirror when variants is on, tagged v1..v3', () => {
    const bv = balance(j => { j.fixedTerrain.variants = true; });
    // a tile at 4,8 is free of the start lane (x 5..12) as drawn, but its left-right mirror 12,8 sits on the cells ahead
    const out = checkBlueprint(blueprint(1, at(1, 5, 'R1')), bv); // 1,5 is off the 11-grid lane (x 2..9), its left-right mirror 9,5 is on it
    expect(out).toContainEqual(expect.stringMatching(/^b1 L1 v1: .*\(BP-R12\)$/));
    expect(out.some(m => m.startsWith('b1 L1: '))).toBe(false);
  });
});

describe('BPE-R6 structured check issues for the blueprint editor', () => {
  it('BPE-R6 an outer-ring tile and a 1-wide corridor carry level, rule and cells; checkBlueprint formats the same issues', () => {
    const wall: Record<string, string> = { ...at(7, 2, 'R2'), ...at(9, 2, 'R2'), ...at(8, 3, 'R2') }; // 8,2 is a 1-wide dead end
    const issues = checkBlueprintIssues(blueprint(1, { ...wall, ...at(0, 0, 'R1') }), b);
    const ring = issues.find(i => i.rule === 'BP-R13' && i.level === 1)!;
    expect(ring.cells).toEqual([{ x: 0, y: 0 }]);
    const corridor = issues.filter(i => i.rule === 'BP-R11' && i.level === 2);
    expect(corridor.length).toBeGreaterThan(0);
    expect(corridor.some(i => i.cells.some(c => c.x === 8 && c.y === 2))).toBe(true);
    expect(issues.every(i => i.level >= 1 && i.level <= b.level.perBiome)).toBe(true);
    expect(checkBlueprint(blueprint(1, { ...wall, ...at(0, 0, 'R1') }), b))
      .toEqual(issues.map(i => `b1 L${i.level}${i.variant ? ' v' + i.variant : ''}: ${i.text} (${i.rule})`));
  });
  it('BPE-R5 startLane lists the snake start cells and the cells ahead', () => {
    const lane = startLane(b, sizeOf(1));
    expect(lane.length).toBe(b.snake.start.length + b.fixedTerrain.startAhead);
    expect(checkBlueprintIssues(blueprint(1, at(lane[0]!.x, lane[0]!.y, 'M1')), b).some(i => i.rule === 'BP-R12')).toBe(true);
  });
});
