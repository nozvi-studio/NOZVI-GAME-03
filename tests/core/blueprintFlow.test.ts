// BP-R4..R6, BP-R9 blueprints drive the fixed terrain: start, level up inside a biome, biome change, reserved cells.
import { describe, expect, it } from 'vitest';
import raw from '../../config/balance.json';
import terrain from '../fixtures/terrain.fixture.json';
import { parseBalance, withTerrain } from '../../src/core';
import { levelInBiome } from '../../src/core/blueprint';
import { boardSize } from '../../src/core/board';
import { goodCells } from '../../src/core/energy';
import { biome } from '../../src/core/level';
import { placeMango } from '../../src/core/mango';
import { rngFrom } from '../../src/core/rng';
import { createSimInternal, stateOf } from '../../src/core/simInternal';
import type { SimState } from '../../src/core/types';

const g = withTerrain(parseBalance(structuredClone(raw)), structuredClone(terrain));
const SEED = 11;
const frozen = (level: number) => createSimInternal(g, SEED, { startLevel: level }, { directorEnabled: false, freezeSnake: true });
const cellsOf = (s: SimState, state: string) => s.families.fixedTerrain.cells.filter(c => c.state === state);
const xy = (c: { x: number; y: number }) => `${c.x},${c.y}`;
const blueprintOf = (level: number) => g.terrainSet!.blueprints.find(x => x.biome === biome(g, level))!;
/** Blueprint tiles of `level` with stage in [from, to]. */
const stageTiles = (level: number, from: number, to: number) => blueprintOf(level).tiles.filter(t => t.stage >= from && t.stage <= to);
const sorted = (cells: readonly { x: number; y: number }[]) => cells.map(xy).sort();

describe('BP-R4 start of a run', () => {
  it('BP-R4 a run started at L3 shows every stage 1-3 cell solid before the first step', () => {
    const s = stateOf(frozen(3));
    expect(s.families.fixedTerrain.templateId).toBe('b1');
    expect(s.families.fixedTerrain.cells.every(c => c.state === 'solid')).toBe(true);
    expect(sorted(s.families.fixedTerrain.cells)).toEqual(sorted(stageTiles(3, 1, 3)));
    expect(stageTiles(3, 3, 3).length).toBeGreaterThan(0); // the start shows a later stage at once
  });
});

describe('BP-R5 level up inside a biome', () => {
  it('BP-R5 L1 → L2 (and every level up inside a biome) adds only warn cells, never crumble; terrainChanged has newTemplate false', () => {
    let sawWarn = false;
    for (let level = 2; level <= g.level.maxLevel; level++) {
      if (biome(g, level) !== biome(g, level - 1)) continue;
      const sim = frozen(level - 1), s = stateOf(sim);
      sim.drainEvents();
      expect(sim.debugSkipTo(level)).toBe(true);
      const ev = sim.drainEvents().filter(e => e.type === 'terrainChanged' || e.type === 'boardResized');
      const added = stageTiles(level, levelInBiome(g, level), levelInBiome(g, level));
      expect(cellsOf(s, 'crumble'), `L${level}`).toHaveLength(0);
      expect(sorted(cellsOf(s, 'warn')), `L${level}`).toEqual(sorted(added));
      expect(cellsOf(s, 'warn').every(c => c.leftMs === g.fixedTerrain.warnMs)).toBe(true);
      // terrainChanged only when cells were added, never a new template and never a resize inside a biome
      expect(ev, `L${level}`).toEqual(added.length
        ? [{ type: 'terrainChanged', templateId: `b${biome(g, level)}`, name: blueprintOf(level).name, variant: 0, newTemplate: false }] : []);
      if (added.length) sawWarn = true;
    }
    expect(sawWarn).toBe(true);
  });

  it('BP-R5 a warn cell under the snake stays warn until the snake leaves', () => {
    const sim = frozen(2), s = stateOf(sim), n = s.board.cols;
    sim.debugSkipTo(3);
    const w = cellsOf(s, 'warn')[0]!;
    s.snake = [{ x: w.x, y: w.y }, { x: 1, y: n - 3 }, { x: 1, y: n - 2 }];
    sim.advance(g.fixedTerrain.warnMs + 500);
    expect(cellsOf(s, 'warn').some(c => c.x === w.x && c.y === w.y)).toBe(true);
    s.snake[0] = { x: 1, y: n - 4 };
    sim.advance(1);
    expect(cellsOf(s, 'solid').some(c => c.x === w.x && c.y === w.y)).toBe(true);
  });
});

describe('BP-R6 biome change', () => {
  it('BP-R6 L5 → L6: every old cell turns crumble, then boardResized, then the new stage-1 cells warn; events in order levelUp, terrainChanged{cleared}, boardResized, terrainChanged{newTemplate}', () => {
    const sim = frozen(5), s = stateOf(sim);
    const k = (boardSize(g, 6).cols - boardSize(g, 5).cols) / 2;
    const old = s.families.fixedTerrain.cells.map(c => ({ x: c.x + k, y: c.y + k }));
    sim.drainEvents();
    expect(sim.debugSkipTo(6)).toBe(true);
    const ev = sim.drainEvents().filter(e => ['levelUp', 'terrainChanged', 'boardResized', 'rampEnded'].includes(e.type));
    expect(ev.map(e => e.type === 'terrainChanged' ? (e.cleared ? 'cleared' : e.newTemplate ? 'newTemplate' : 'changed') : e.type).slice(0, 4))
      .toEqual(['levelUp', 'cleared', 'boardResized', 'newTemplate']);
    expect(ev[1]).toEqual({ type: 'terrainChanged', templateId: 'b1', name: '', variant: 0, newTemplate: false, cleared: true });
    expect(ev[3]).toEqual({ type: 'terrainChanged', templateId: 'b2', name: blueprintOf(6).name, variant: 0, newTemplate: true });
    expect(s.families.fixedTerrain.templateId).toBe('b2');
    expect(sorted(cellsOf(s, 'crumble'))).toEqual(sorted(old)); // shifted with the grid (GRID-R5)
    expect(cellsOf(s, 'crumble').every(c => c.leftMs === g.hazard.crumbleMs)).toBe(true);
    expect(sorted(cellsOf(s, 'warn'))).toEqual(sorted(stageTiles(6, 1, 1)));
    expect(cellsOf(s, 'solid')).toHaveLength(0);
    sim.advance(g.hazard.crumbleMs);
    expect(cellsOf(s, 'crumble')).toHaveLength(0);
    sim.advance(g.fixedTerrain.warnMs - g.hazard.crumbleMs);
    expect(sorted(cellsOf(s, 'solid'))).toEqual(sorted(stageTiles(6, 1, 1)));
  });

  it('BP-R6 no old cell survives into the new biome even if a new-biome cell has the same (shifted) coordinate', () => {
    const sim = frozen(5), s = stateOf(sim);
    const k = (boardSize(g, 6).cols - boardSize(g, 5).cols) / 2, target = stageTiles(6, 1, 1)[0]!;
    // an old solid cell that lands exactly on a new stage-1 cell after the shift
    s.families.fixedTerrain.cells.push({ x: target.x - k, y: target.y - k, kind: 'R', state: 'solid', leftMs: 0 });
    sim.debugSkipTo(6);
    const here = s.families.fixedTerrain.cells.filter(c => c.x === target.x && c.y === target.y);
    expect(here).toHaveLength(1);
    expect(here[0]).toMatchObject({ state: 'warn', kind: target.kind, leftMs: g.fixedTerrain.warnMs });
    expect(cellsOf(s, 'solid')).toHaveLength(0);
  });
});

describe('BP-R7 blueprint ground tiles', () => {
  it.each(['I', 'M'] as const)('BP-R7 a %s blueprint cell starts as a permanent ground tile', kind => {
    const j = structuredClone(terrain) as { blueprints: { rows: string[] }[] }, r = j.blueprints[0]!.rows[8]!.split(' ');
    r[2] = `${kind}1`; j.blueprints[0]!.rows[8] = r.join(' ');
    const withTiles = withTerrain(parseBalance(structuredClone(raw)), j);
    const sim = createSimInternal(withTiles, SEED, { startLevel: 1 }, { directorEnabled: false });
    expect(sim.snapshot().tiles).toContainEqual({ family: kind === 'I' ? 'ice' : 'mud', id: -5,
      state: 'active', leftMs: 0, cells: [{ x: 2, y: 8, on: true }] });
  });
});

describe('BP-R9 reserved cells', () => {
  it('BP-R9 mango and orbs never land on a blueprint cell (any state) over 500 placements on L4', () => {
    const sim = frozen(4), s = stateOf(sim), states = ['solid', 'warn', 'crumble'] as const;
    const cells = s.families.fixedTerrain.cells;
    expect(cells.length).toBeGreaterThan(0);
    const rng = rngFrom(s.rng);
    for (let i = 0; i < 500; i++) {
      cells.forEach((c, j) => { c.state = states[(i + j) % states.length]!; c.leftMs = c.state === 'solid' ? 0 : g.hazard.crumbleMs; });
      const blocked = new Set(cells.map(xy));
      s.mango = null;
      expect(placeMango(s, g, rng)).toBe(true);
      expect(blocked.has(xy(s.mango!)), `mango ${i}`).toBe(false);
      for (const c of goodCells(s, g)) expect(blocked.has(xy(c)), `orb cell ${i}`).toBe(false);
    }
  });
});
