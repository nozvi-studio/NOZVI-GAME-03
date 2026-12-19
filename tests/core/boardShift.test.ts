// GRID-R5 / GRID-R7 the grid grows at a biome change; every board coordinate in the state moves by +k.
import { describe, expect, it } from 'vitest';
import { createSim } from '../../src/core/sim';
import { createSimInternal, stateOf } from '../../src/core/simInternal';
import { parseBalance } from '../../src/core/balance';
import { shiftAxisFields, shiftState } from '../../src/core/board';
import { DEFAULT_FAMILIES } from '../../src/core/hazards/registry';
import { coconut } from '../../src/core/hazards/coconut';
import { spawnCtx } from '../../src/core/hazards/director';
import { withTerrain } from '../../src/core/fixedTerrain';
import type { SimState } from '../../src/core/types';
import raw from '../../config/balance.json';
import terrainJson from '../fixtures/terrain.fixture.json';

const b = parseBalance(raw);
const bTerrain = withTerrain(b, structuredClone(terrainJson));
/** Every rock and fence shape on every level, so all families can be spawned on L5 for the property test. */
const bAllShapes = (() => {
  const copy = structuredClone(raw) as typeof raw;
  for (const row of copy.level.table) {
    row.rockShapes = ['single', 'lineH', 'lineV', 'corner', 'block'];
    row.fenceShapes = ['line', 'L', 'T', 'Z', 'F', 'U', 'plus'];
  }
  return parseBalance(copy);
})();
type XY = { x: number; y: number };
/** Every {x,y} under v, skipping direction-valued keys (snapshot dir, heading, NPC view dir). */
const DIR_KEYS = new Set(['dir', 'heading']);
const cellsOf = (v: unknown, out: XY[] = []): XY[] => {
  if (Array.isArray(v)) v.forEach(e => cellsOf(e, out));
  else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.x === 'number' && typeof o.y === 'number') out.push({ x: o.x, y: o.y });
    for (const [key, e] of Object.entries(o)) if (!DIR_KEYS.has(key)) cellsOf(e, out);
  }
  return out;
};

/** Frozen L5 state (11 grid) with every family that will spawn there, plus food, orbs and rain mangoes. */
function busyL5(seed: number) {
  const sim = createSimInternal(b, seed, { startLevel: 5 }, { directorEnabled: false, freezeSnake: true, ignoreOutcomes: true });
  const s = stateOf(sim);
  for (let round = 0; round < 3; round++)
    for (const f of DEFAULT_FAMILIES) f.spawn(s, spawnCtx(s, bAllShapes));
  s.orbs.push({ x: 1, y: 2, ageMs: 0 });
  s.rainMangoes.push({ x: 2, y: 3, ageMs: 0, castId: 0 });
  s.queue.push({ x: 0, y: -1 });
  // Families whose spawn needs conditions this frozen L5 board lacks are written directly (shape of their state only).
  const f = s.families;
  f.rottenRock.push({ family: 'rottenRock', x: 0, y: 10, state: 'solid', leftMs: 100 });
  f.snipWall.push({ family: 'snipWall', cells: [{ x: 10, y: 0 }], state: 'solid', leftMs: 100 });
  f.ice.patches.push({ id: f.ice.nextId++, state: 'warn', t: 0, warnMs: 100, lifeMs: 1000, cells: [{ x: 9, y: 9, on: true }], ring: [{ x: 8, y: 9 }] });
  f.gate.gates.push({ id: f.gate.nextId++, t: 0, lifeMs: 1000, state: 'warn',
    fence: [{ x: 0, y: 1, on: true, ageMs: 0 }], gate: [{ x: 0, y: 2, delay: 0, up: false, vis: 'down' }] });
  f.shrink.active = { t: 0, phase: 'warn', cells: [{ x: 0, y: 0, closed: false }, { x: 10, y: 10, closed: false }] };
  f.fixedTerrain.cells.push({ x: 1, y: 9, kind: 'R', state: 'solid', leftMs: 0 });
  return { sim, s };
}

/** GRID-R5 property: after shifting, every {x,y} not under a direction key moved by k; everything else is equal. */
function expectShifted(before: unknown, after: unknown, k: number, path: string): void {
  if (Array.isArray(before)) {
    expect(Array.isArray(after), path).toBe(true);
    expect((after as unknown[]).length, path).toBe(before.length);
    before.forEach((e, i) => expectShifted(e, (after as unknown[])[i], k, `${path}[${i}]`));
    return;
  }
  if (!before || typeof before !== 'object') { expect(after, path).toEqual(before); return; }
  const o = before as Record<string, unknown>, a = after as Record<string, unknown>;
  const isCell = typeof o.x === 'number' && typeof o.y === 'number';
  for (const key of Object.keys(o)) {
    if (isCell && key === 'x') expect(a.x, `${path}.x`).toBe((o.x as number) + k);
    else if (isCell && key === 'y') expect(a.y, `${path}.y`).toBe((o.y as number) + k);
    else expectShifted(o[key], a[key], k, `${path}.${key}`);
  }
}

describe('GRID-R5 grow at a biome change', () => {
  it('GRID-R5 L5 -> L6 grows 11 -> 13, shifts everything by +1 and emits boardResized after levelUp', () => {
    const sim = createSim(b, 7, { startLevel: 5 });
    const before = sim.snapshot();
    expect(before.board).toEqual({ cols: 11, rows: 11 });
    sim.drainEvents();
    expect(sim.debugSkipTo(6)).toBe(true);
    const after = sim.snapshot();
    expect(after.board).toEqual({ cols: 13, rows: 13 });
    const ev = sim.drainEvents();
    const iUp = ev.findIndex(e => e.type === 'levelUp'), iRes = ev.findIndex(e => e.type === 'boardResized');
    expect(iUp).toBeGreaterThanOrEqual(0);
    expect(iRes).toBeGreaterThan(iUp);
    expect(ev[iRes]).toEqual({ type: 'boardResized', cols: 13, rows: 13, offset: 1 });
    for (const c of cellsOf(after.snake)) { expect(c.x).toBeGreaterThanOrEqual(0); expect(c.x).toBeLessThan(13); }
    expect(after.snake[0]!.x).toBe(before.snake[0]!.x + 1);
    expect(after.snake[0]!.y).toBe(before.snake[0]!.y + 1);
    expect(after.dir).toEqual(before.dir);
  });
  it('GRID-R5 skipping two size steps (L5 -> L16, 11 -> 15) shifts by +2', () => {
    const sim = createSim(b, 7, { startLevel: 5 });
    const head = sim.snapshot().snake[0]!;
    sim.drainEvents();
    expect(sim.debugSkipTo(16)).toBe(true);
    expect(sim.snapshot().board).toEqual({ cols: 15, rows: 15 });
    expect(sim.snapshot().snake[0]).toEqual({ x: head.x + 2, y: head.y + 2 });
    expect(sim.drainEvents().filter(e => e.type === 'boardResized')).toEqual([{ type: 'boardResized', cols: 15, rows: 15, offset: 2 }]);
  });
  it('GRID-R5 no resize inside a biome or between equal-size biomes', () => {
    for (const [from, to, n] of [[6, 7, 13], [10, 11, 13]] as const) {
      const sim = createSim(b, 7, { startLevel: from });
      const head = sim.snapshot().snake[0]!;
      sim.drainEvents();
      expect(sim.debugSkipTo(to)).toBe(true);
      expect(sim.snapshot().board.cols).toBe(n);
      expect(sim.snapshot().snake[0]).toEqual(head);
      expect(sim.drainEvents().some(e => e.type === 'boardResized')).toBe(false);
    }
  });
  it('GRID-R5 shiftState moves every cell-shaped field of a busy state and leaves directions, counts and timers alone', () => {
    const { s } = busyL5(11);
    const families = s.families;
    const present = Object.entries(families).filter(([, v]) => cellsOf(v).length > 0).map(([k]) => k);
    expect(present.sort()).toEqual(Object.keys(families).sort()); // every family holds at least one cell
    expect(s.mango).not.toBeNull();
    const before = structuredClone(s);
    shiftState(s, 1);
    shiftAxisFields(s, 1);
    const skip = new Set(['dir', 'queue', 'events', 'rng', 'board']);
    for (const key of Object.keys(before) as (keyof SimState)[]) {
      if (key === 'families') continue;
      if (skip.has(key)) expect(s[key], key).toEqual(before[key]);
      else expectShifted(before[key], s[key], 1, key);
    }
    expect(s.dir).toEqual(before.dir);
    expect(s.queue).toEqual(before.queue);
    // families: coconut lane index is the only single-axis coordinate; compare it separately.
    const famBefore = structuredClone(before.families), famAfter = structuredClone(s.families);
    famBefore.coconut.rolls.forEach(r => { r.index += 1; });
    expectShifted(famBefore, famAfter, 1, 'families');
  });
  it('GRID-R5 shiftAxisFields: a coconut lane index moves by k across a real L5 -> L6 level-up', () => {
    const sim = createSimInternal(b, 3, { startLevel: 5 }, { directorEnabled: false, freezeSnake: true, ignoreOutcomes: true });
    const s = stateOf(sim);
    expect(coconut.spawn(s, spawnCtx(s, b))).not.toBeNull();
    const roll = s.families.coconut.rolls[0]!;
    const index = roll.index, path0 = { ...roll.mover.path[0]! }, pos = roll.mover.pos, dirSign = roll.mover.dirSign;
    expect(sim.debugSkipTo(6)).toBe(true);
    const after = s.families.coconut.rolls[0]!;
    expect(after.index).toBe(index + 1);
    expect(after.mover.path[0]).toEqual({ x: path0.x + 1, y: path0.y + 1 });
    expect(after.mover.pos).toBe(pos);
    expect(after.mover.dirSign).toBe(dirSign);
    const axis = after.lane === 'row' ? 'y' : 'x';
    expect(after.mover.path.every(c => c[axis] === after.index)).toBe(true);
  });
  it('GRID-R5 a busy L5 state skipped to L6 keeps every cell, direction and queued turn on the new grid', () => {
    const { sim, s } = busyL5(5);
    const before = cellsOf(sim.snapshot());
    const dir = { ...s.dir }, queue = structuredClone(s.queue);
    expect(sim.debugSkipTo(6)).toBe(true);
    const after = cellsOf(sim.snapshot());
    expect(before.length).toBeGreaterThan(0);
    expect(after.length).toBeGreaterThan(0);
    for (const c of after) {
      expect(c.x).toBeGreaterThanOrEqual(0); expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.x).toBeLessThan(13); expect(c.y).toBeLessThan(13);
    }
    expect(s.dir).toEqual(dir);
    expect(s.queue).toEqual(queue);
  });
  it('GRID-R5 fixed terrain diffs on the new grid: terrain cells stay inside the 13 grid after L5 -> L6', () => {
    const sim = createSim(bTerrain, 7, { startLevel: 5 });
    sim.drainEvents();
    expect(sim.debugSkipTo(6)).toBe(true);
    const cells = sim.snapshot().fixedTerrain.cells;
    expect(cells.length).toBeGreaterThan(0);
    expect(cells.every(c => c.x >= 0 && c.y >= 0 && c.x < 13 && c.y < 13)).toBe(true);
  });
});

describe('GRID-R7 determinism across a resize', () => {
  it('GRID-R7 same seed and inputs give the same snapshot after a biome change', () => {
    const run = () => {
      const sim = createSim(bTerrain, 21, { startLevel: 5 });
      sim.advance(200);
      expect(sim.debugSkipTo(6)).toBe(true);
      sim.advance(200);
      expect(sim.snapshot().board.cols).toBe(13);
      return JSON.stringify(sim.snapshot());
    };
    expect(run()).toBe(run());
  });
});
