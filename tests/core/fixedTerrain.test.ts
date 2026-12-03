import { describe, expect, it } from 'vitest';
import raw from '../../config/balance.json';
import terrainJson from '../fixtures/terrain.fixture.json';
import { parseBalance } from '../../src/core/balance';
import { blueprintLayout } from '../../src/core/blueprint';
import { breachCells, diffLayout, withTerrain } from '../../src/core/fixedTerrain';
import { startLane } from '../../src/core/blueprint';
import { createSim } from '../../src/core/sim';

const b = parseBalance(structuredClone(raw)); // BP-R1 blueprints are sized per biome: shipped grid sizes

describe('MEC-019 pure layout', () => {
  it('MEC-019-R4 diff keeps shared cells, crumbles old-only cells and warns new-only cells', () => {
    const cur = [{ x: 1, y: 1, tag: 'a' }, { x: 2, y: 1, tag: 'b' }];
    const d = diffLayout(cur, [{ x: 2, y: 1, kind: 'R' }, { x: 3, y: 1, kind: 'F' }]);
    expect(d).toEqual({ keep: [cur[1]], crumble: [cur[0]], warn: [{ x: 3, y: 1, kind: 'F' }] });
  });
  it('MEC-019-R6 breach area is 3 wide and 4 long ahead of the head', () => {
    const cells = breachCells({ x: 5, y: 5 }, { x: 0, y: -1 }, 3, 4);
    expect(cells).toHaveLength(12);
    expect(cells).toContainEqual({ x: 5, y: 4 });
    expect(cells).toContainEqual({ x: 4, y: 1 });
    expect(cells).toContainEqual({ x: 6, y: 1 });
    expect(cells.every(c => c.y >= 1 && c.y <= 4 && c.x >= 4 && c.x <= 6)).toBe(true);
    expect(breachCells({ x: 5, y: 5 }, { x: 1, y: 0 }, 3, 4)).toContainEqual({ x: 9, y: 6 });
  });
});

describe('BP-R1 / BP-R2 config/terrain.json', () => {
  it('BP-R14 (MEC-019-R13) the first level is one short row of at most firstMaxCells tiles', () => {
    const l = blueprintLayout(withTerrain(b, structuredClone(terrainJson)).terrainSet!, b, 1, 1);
    expect(new Set(l.tiles.map(c => c.y)).size).toBe(1);
    expect(l.tiles.length).toBeLessThanOrEqual(b.fixedTerrain.firstMaxCells);
  });
  it('BP-R2 rejects bad edits of the shipped file', () => {
    const bad = (edit: (j: any) => void) => { const j = structuredClone(terrainJson) as any; edit(j); return () => withTerrain(b, j); };
    const row = (j: any, y: number, x: number, cell: string) => { const r = j.blueprints[0].rows[y].split(' '); r[x] = cell; j.blueprints[0].rows[y] = r.join(' '); };
    expect(bad(j => { j.blueprints.pop(); })).toThrow(/b6: missing blueprint/);
    expect(bad(j => { j.blueprints[0].rows[0] = '.. ..'; })).toThrow(/11 cells/);
    expect(bad(j => { row(j, 5, 6, 'R1'); })).toThrow(/BP-R12/);   // the cell ahead of the start head on the 11 grid
    expect(bad(j => { row(j, 0, 4, 'R1'); })).toThrow(/BP-R13/);
    expect(bad(j => { row(j, 4, 4, 'X1'); })).toThrow(/unknown kind/);
  });
  it('BP-R2 withTerrain attaches the blueprint set; the L1 layout has the stage-1 tiles and the biome name', () => {
    expect(b.terrainSet).toBeUndefined();
    const g = withTerrain(b, structuredClone(terrainJson));
    expect(g.terrainSet!.blueprints).toHaveLength(b.level.maxLevel / b.level.perBiome);
    const l = blueprintLayout(g.terrainSet!, g, 1, 1);
    expect(l).toMatchObject({ id: 'b1', name: 'Twin Stones' });
    expect(l.tiles.map(c => [c.x, c.y])).toEqual([[3, 2], [4, 2], [5, 2], [6, 2]]);
  });
});

describe('BP-R12 / BP-R4 start safety', () => {
  it('BP-R4 (owner 2026-12-03) a run started on a non-checkpoint level never places terrain on the start lane', () => {
    const j = structuredClone(terrainJson) as any;
    const r = j.blueprints[0].rows[5].split(' '); r[6] = 'R5'; j.blueprints[0].rows[5] = r.join(' '); // ahead of the head, appears at L5 (tiles stay, so L4 must not have it)
    const bt = withTerrain(b, j);                       // allowed: L5 is never a run start
    const lane = startLane(bt, 11);
    const cells = createSim(bt, 1, { startLevel: 5 }).snapshot().fixedTerrain.cells;
    expect(cells.some(c => lane.some(l => l.x === c.x && l.y === c.y))).toBe(false);
  });
});
