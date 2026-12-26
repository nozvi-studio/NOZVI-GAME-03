import { describe, expect, it } from 'vitest';
import terrain from '../../config/terrain.json';
import raw from '../../config/balance.json';
import { parseBalance } from '../../src/core/balance';
import { canPlace, eraseAt, formatTerrain, gridFromRows, issuesFor, layoutAt, place, rawFromJson, rowsFromGrid, stampAt } from '../../tools/blueprint-editor/model';
import { rotate, STAMPS } from '../../tools/blueprint-editor/stamps';

const file = Object.values(import.meta.glob('../../config/terrain.json', { query: '?raw', import: 'default', eager: true }))[0] as string;
const empty = (n: number) => gridFromRows(Array.from({ length: n }, () => Array(n).fill('..').join(' ')), n);

describe('BPE-R3 stamps', () => {
  it('BPE-R3 the palette has the spec pieces for every kind', () => {
    const by = (k: string) => STAMPS.filter(s => s.kind === k).map(s => s.cells.length).sort();
    expect(by('R')).toEqual([1, 2, 3, 4]);
    expect(by('F')).toEqual([2, 3, 3, 4]);
    expect(by('I')).toEqual([4, 6]);
    expect(by('M')).toEqual([4, 6]);
    expect(new Set(STAMPS.map(s => s.id)).size).toBe(STAMPS.length);
  });
  it('BPE-R3 rotate turns 90 degrees, keeps cells at x,y >= 0 and four turns give the same shape back', () => {
    const line = STAMPS.find(s => s.id === 'F3')!.cells;
    expect(rotate(line)).toEqual([[0, 0], [0, 1], [0, 2]]);
    for (const s of STAMPS) {
      let c = s.cells;
      for (let i = 0; i < 4; i++) { c = rotate(c); for (const [x, y] of c) { expect(x).toBeGreaterThanOrEqual(0); expect(y).toBeGreaterThanOrEqual(0); } }
      expect([...c].map(String).sort()).toEqual([...s.cells].map(String).sort());
    }
  });
});

describe('BPE-R2/R4 grid model', () => {
  it('BPE-R4 canPlace is false when a stamp cell is off the grid or on the outer ring', () => {
    const g = empty(11), sq = STAMPS.find(s => s.id === 'R4')!.cells;
    expect(canPlace(g, stampAt(sq, 1, 1))).toBe(true);
    expect(canPlace(g, stampAt(sq, 8, 8))).toBe(true);
    expect(canPlace(g, stampAt(sq, 9, 8))).toBe(false); // x = 10 is the ring
    expect(canPlace(g, stampAt(sq, 0, 4))).toBe(false);
    expect(canPlace(g, stampAt(sq, 10, 10))).toBe(false);
  });
  it('BPE-R3 place writes kind + stage (overwriting) and eraseAt clears one cell', () => {
    let g = place(empty(11), stampAt([[0, 0], [1, 0]], 2, 2), 'R', 1);
    g = place(g, stampAt([[0, 0]], 3, 2), 'F', 4);
    expect(rowsFromGrid(g)[2]).toBe('.. .. R1 F4 .. .. .. .. .. .. ..');
    g = eraseAt(g, 2, 2);
    expect(rowsFromGrid(g)[2]).toBe('.. .. .. F4 .. .. .. .. .. .. ..');
  });
  it('BPE-R5 layoutAt keeps the tiles with stage <= level', () => {
    const g = place(place(empty(11), [{ x: 2, y: 2 }], 'R', 1), [{ x: 5, y: 5 }], 'I', 3);
    expect(layoutAt(g, 2).map(t => t.kind)).toEqual(['R']);
    expect(layoutAt(g, 3).map(t => `${t.kind}${t.stage}@${t.x},${t.y}`)).toEqual(['R1@2,2', 'I3@5,5']);
  });
  it('BPE-R2 rows round trip and the shipped file formats back byte-identical (LF)', () => {
    const list = rawFromJson(terrain);
    for (const bp of list) expect(rowsFromGrid(gridFromRows(bp.rows, bp.rows.length))).toEqual(bp.rows);
    expect(formatTerrain(list)).toBe(file.replace(/\r\n/g, '\n'));
  });
  it('HM-R1 a wall on a timed piece or on a coconut lane is an issue, so Save stays off', () => {
    const b = parseBalance(structuredClone(raw)), b4 = rawFromJson(terrain)[3]!, g = gridFromRows(b4.rows, b4.rows.length);
    expect(issuesFor(b4, b4.name, g, b)).toEqual([]);
    for (const [x, y] of [[7, 8], [5, 3]] as const) {
      expect(issuesFor(b4, b4.name, place(g, [{ x, y }], 'R', 1), b).map(i => i.text).join()).toContain(`cell ${x},${y} is taken`);
    }
  });
  it('BPE-R7 rawFromJson rejects a bad shape', () => {
    expect(() => rawFromJson({})).toThrow();
    expect(() => rawFromJson({ blueprints: [{ biome: 1, name: 'x', rows: [1] }] })).toThrow();
    expect(() => rawFromJson({ blueprints: [{ biome: 1.5, name: 'x', rows: [] }] })).toThrow();
    expect(() => rawFromJson({ blueprints: [{ biome: 1, name: '', rows: [] }] })).toThrow();
  });
});
