// HM-R2..R10, R13, R14 authored timed pieces in a running game: one clock, repeating cycles, Shield, level-up and biome change.
import { describe, expect, it } from 'vitest';
import raw from '../../../config/balance.json';
import terrain from '../../../config/terrain.json';
import { parseBalance } from '../../../src/core/balance';
import { goodCells } from '../../../src/core/energy';
import { withTerrain } from '../../../src/core/fixedTerrain';
import { bfsWall, reservedByFamilies, solidCauseAt } from '../../../src/core/hazards/queries';
import { resolveHeadCell } from '../../../src/core/hazards/collision';
import { createSimInternal, stateOf } from '../../../src/core/simInternal';
import type { SimState, StepCtx } from '../../../src/core/types';

const base = parseBalance(structuredClone(raw));
const EMPTY = Array.from({ length: 15 }, (_, y) => Array.from({ length: 15 }, (_, x) => (y === 1 && x === 1 ? 'R1' : '..')).join(' '));
const GATE = { id: 'gate', family: 'gate', stage: 1, cells: [[7, 4]], periodMs: 4800, offsetMs: 0 };
const LATE = { id: 'late', family: 'gate', stage: 2, cells: [[7, 10]], periodMs: 4800, offsetMs: 2400 };
const SPIKE = { id: 'spike', family: 'spike', stage: 1, cells: [[3, 12], [4, 12]], periodMs: 3600, offsetMs: 0 };
const COCO = { id: 'coco', family: 'coconut', stage: 1, lane: { axis: 'row', index: 3, from: 'start' }, periodMs: 7200, offsetMs: 0 };
const NPC_WARN = raw.npc.warnMs, STEP = raw.npc.variants.cat.cellMs, TRIP = 4 * STEP;
const CAT = { id: 'cat', family: 'cat', stage: 1, route: [[4, 4], [5, 4], [6, 4]], periodMs: TRIP, offsetMs: 0 };
/** The first cycle start that leaves room for the whole warning (HM-R4). */
const ENTER = Math.ceil(NPC_WARN / TRIP) * TRIP;
const OPEN = raw.gate.openMs, WARN = raw.gate.warnMs, CLOSED = raw.gate.closedMs;

function game(pieces: unknown[], level = 16, opts: { director?: boolean; seed?: number } = {}) {
  const file = structuredClone(terrain);
  Object.assign(file.blueprints[3]!, { rows: EMPTY, pieces });
  delete (file.blueprints[4] as { pieces?: unknown }).pieces;
  const b = withTerrain(base, file);
  const sim = createSimInternal(b, opts.seed ?? 5, { startLevel: level }, { directorEnabled: opts.director ?? false, freezeSnake: true });
  const s = stateOf(sim) as SimState;
  const events: { type: string; [k: string]: unknown }[] = [];
  const ctx: StepCtx = { balance: b, directorEnabled: false, snakeOn: (x, y) => s.snake.some(c => c.x === x && c.y === y), emit: e => { events.push(e); } };
  return { b, sim, s, ctx, events, gate: (i = 0) => sim.snapshot().families.gate[i]!.gate[0]!,
    npc: () => sim.snapshot().families.npc[0] };
}

describe('HM-R2 HM-R3 one clock, repeating cycles', () => {
  it('HM-R3 a gate opens, warns and closes again and again, and never expires', () => {
    const g = game([GATE]);
    for (let cycle = 0; cycle < 5; cycle++) {
      g.sim.advance(OPEN - 10);
      expect([cycle, g.gate().vis]).toEqual([cycle, 'down']);
      g.sim.advance(20);
      expect(g.gate().vis).toBe('warn');
      expect(g.gate().warnLeftMs).toBeGreaterThan(WARN - 20);
      g.sim.advance(WARN);
      expect([g.gate().vis, solidCauseAt(g.s, 7, 4)]).toEqual(['up', 'gate']);
      g.sim.advance(CLOSED - 10);
    }
  });
  it('HM-R3 spikes rise with their own cause; two pieces keep their distance in time', () => {
    const g = game([GATE, SPIKE, { ...LATE, stage: 1 }]);
    g.sim.advance(2705);
    expect([solidCauseAt(g.s, 3, 12), solidCauseAt(g.s, 4, 12)]).toEqual(['spike', 'spike']);
    g.sim.advance(OPEN + WARN - 2705 + 5);
    expect([g.gate(0).vis, g.gate(1).vis]).toEqual(['up', 'down']);
    g.sim.advance(2400);
    expect([g.gate(0).vis, g.gate(1).vis]).toEqual(['down', 'up']);
  });
  it('HM-R3 a coconut lights its lane, rolls once and comes back a period later', () => {
    const g = game([COCO]);
    g.sim.advance(100);
    expect(g.sim.snapshot().families.coconut[0]).toMatchObject({ state: 'warn', cell: null });
    g.sim.advance(1500);
    expect(g.sim.snapshot().families.coconut[0]!.cell).toMatchObject({ y: 3 });
    g.sim.advance(2000);
    expect(g.sim.snapshot().families.coconut).toEqual([]);
    g.sim.advance(7200 - 3600 + 50);
    expect(g.sim.snapshot().families.coconut[0]!.state).toBe('warn');
  });
  it('HM-R4 a piece with an offset is harmless until its own first cycle', () => {
    const g = game([{ ...GATE, offsetMs: 3000 }]);
    for (let t = 0; t < 3000 + OPEN - 10; t += 10) { g.sim.advance(10); expect(g.gate().vis).toBe('down'); }
    g.sim.advance(30);
    expect(g.gate().vis).toBe('warn');
  });
});

describe('HM-R6 HM-R7 the snake and the Shield', () => {
  it('HM-R6 a gate does not close on the snake; it keeps warning', () => {
    const g = game([GATE]);
    g.s.snake[1] = { x: 7, y: 4 };
    g.sim.advance(OPEN + WARN + 100);
    expect([g.gate().vis, solidCauseAt(g.s, 7, 4)]).toEqual(['warn', null]);
    g.s.snake[1] = { x: 6, y: 4 };
    g.sim.advance(1);
    expect(g.gate().vis).toBe('up');
  });
  it('HM-R7 the Shield breaks a closed gate until its next cycle, then it warns and closes again', () => {
    const g = game([GATE]);
    g.sim.advance(OPEN + WARN + 100);
    g.s.shield = { leftMs: 5000 };
    expect(resolveHeadCell(g.s, 7, 4, g.ctx)).toEqual({ kind: 'broke', family: 'gate' });
    expect(g.events).toContainEqual({ type: 'shieldBroke', x: 7, y: 4, family: 'gate' });
    expect(solidCauseAt(g.s, 7, 4)).toBeNull();
    g.sim.advance(CLOSED - 150);
    expect(g.gate().vis).toBe('down');
    g.sim.advance(50 + OPEN + 100);
    expect(g.gate().vis).toBe('warn');
    g.sim.advance(WARN);
    expect(g.gate().vis).toBe('up');
  });
  it('HM-R7 the Shield breaks a rolling coconut; the next one comes on time', () => {
    const g = game([COCO]);
    g.sim.advance(1700);
    const c = g.sim.snapshot().families.coconut[0]!.cell!;
    g.s.shield = { leftMs: 5000 };
    expect(resolveHeadCell(g.s, c.x, c.y, g.ctx)).toEqual({ kind: 'broke', family: 'coconut' });
    expect(g.events[0]).toEqual({ type: 'moverHit', family: 'coconut', x: c.x, y: c.y });
    expect(g.sim.snapshot().families.coconut).toEqual([]);
    g.sim.advance(7200 - 1700 + 10);
    expect(g.sim.snapshot().families.coconut).toHaveLength(1);
  });
  it('HM-R7 one Shield breaks every coconut on the cell where two lanes cross', () => {
    const g = game([COCO, { ...COCO, id: 'down', lane: { axis: 'col', index: 3, from: 'start' } }]);
    const both = () => g.sim.snapshot().families.coconut.filter(c => c.cell?.x === 3 && c.cell.y === 3).length === 2;
    for (let t = 0; t < 2500 && !both(); t++) g.sim.advance(1);
    expect(both()).toBe(true);
    g.s.shield = { leftMs: 5000 };
    expect(resolveHeadCell(g.s, 3, 3, g.ctx)).toEqual({ kind: 'broke', family: 'coconut' });
    expect(g.sim.snapshot().families.coconut).toEqual([]);
  });
  it('HM-R3 without a Shield each piece kills with its own cause', () => {
    const g = game([GATE, SPIKE]);
    g.sim.advance(2750);
    expect(resolveHeadCell(g.s, 3, 12, g.ctx)).toEqual({ kind: 'death', cause: 'spike' });
    g.sim.advance(700);
    expect(resolveHeadCell(g.s, 7, 4, g.ctx)).toEqual({ kind: 'death', cause: 'gate' });
  });
  it('HM-R3 a coconut that rolls into the head ends the run', () => {
    const g = game([COCO]);
    g.s.snake = [{ x: 5, y: 3 }, { x: 5, y: 4 }, { x: 5, y: 5 }];
    g.sim.advance(2500);
    expect(g.s.outcome).toEqual({ won: false, cause: 'coconut' });
  });
});

describe('HM-R8 HM-R9 food and paths', () => {
  it('HM-R8 gates and spikes are never given food; a lane only while it is in use', () => {
    const g = game([GATE, SPIKE, COCO]);
    const good = (x: number, y: number) => goodCells(g.s, g.b).some(c => c.x === x && c.y === y);
    expect([reservedByFamilies(g.s, 7, 4), good(7, 4), good(3, 12)]).toEqual([true, false, false]);
    g.sim.advance(10);
    expect(reservedByFamilies(g.s, 9, 3)).toBe(true);
    g.sim.advance(3500);
    expect(reservedByFamilies(g.s, 9, 3)).toBe(false);
  });
  it('HM-R9 a closed gate is no wall for the way to the mango', () => {
    const g = game([GATE]);
    g.sim.advance(OPEN + WARN + 100);
    expect(bfsWall(g.s, 7, 4)).toBe(false);
  });
});

describe('HM-R4 HM-R10 HM-R13 levels', () => {
  it('HM-R4 a new gate joins harmless at a level-up and keeps the beat of the biome clock', () => {
    const g = game([GATE, LATE]);
    g.sim.advance(1000);
    g.sim.drainEvents();
    expect(g.sim.skipTo(17)).toBe(true);
    expect(g.sim.drainEvents().find(e => e.type === 'levelUp')).not.toHaveProperty('unlocked');
    expect(g.sim.snapshot().families.gate).toHaveLength(2);
    g.sim.advance(2400 - 1000 + OPEN - 10);
    expect(g.gate(1).vis).toBe('down');
    g.sim.advance(WARN + 20);
    expect([g.gate(0).vis, g.gate(1).vis]).toEqual(['down', 'up']);
  });
  it('HM-R4 joining after the first offset waits for the next one', () => {
    const g = game([GATE, LATE]);
    g.sim.advance(3000);
    g.sim.skipTo(17);
    g.sim.advance(2400 + WARN); // clock 6300: the beat would be closed
    expect(g.gate(1).vis).toBe('down');
    g.sim.advance(7200 + OPEN + WARN + 10 - 6300);
    expect(g.gate(1).vis).toBe('up');
  });
  it('HM-R8 food on the cell of a new gate moves away; an orb there expires', () => {
    const g = game([GATE, LATE]);
    Object.assign(g.s.mango!, { x: 7, y: 10 });
    g.s.orbs.push({ x: 7, y: 10, ageMs: 0 });
    g.sim.drainEvents();
    g.sim.skipTo(17);
    const types = g.sim.drainEvents().map(e => e.type);
    expect(types).toEqual(expect.arrayContaining(['mangoDisplaced', 'orbExpired']));
    expect(types).not.toContain('terrainChanged'); // no wall changed
    expect([g.s.mango!.x, g.s.mango!.y]).not.toEqual([7, 10]);
  });
  it('HM-R13 a new family is announced on the first level that has it, also with the director off', () => {
    const g = game([GATE, { ...SPIKE, stage: 2 }]);
    g.sim.skipTo(17);
    expect(g.sim.drainEvents().find(e => e.type === 'levelUp')).toMatchObject({ unlocked: 'spike' });
    const from15 = game([GATE], 15);
    from15.sim.skipTo(16);
    expect(from15.sim.drainEvents().find(e => e.type === 'levelUp')).toMatchObject({ unlocked: 'gate', biomeChanged: true });
  });
  it('HM-R10 at a biome change everything is harmless at once and soon gone', () => {
    const g = game([GATE, SPIKE, COCO], 20);
    g.sim.advance(2720);
    expect(solidCauseAt(g.s, 3, 12)).toBe('spike');
    g.sim.skipTo(21);
    for (const [x, y] of [[3, 12], [7, 4]] as const) expect(solidCauseAt(g.s, x, y)).toBeNull();
    expect(g.sim.snapshot().families.coconut).toEqual([]);
    expect(g.sim.snapshot().families.gate[0]!.state).toBe('crumble');
    g.sim.advance(base.hazard.crumbleMs + 1);
    expect('pieces' in g.s.families).toBe(false);
  });
  it('HM-R10 a closed gate opens at the biome change', () => {
    const g = game([GATE], 20);
    g.sim.advance(OPEN + WARN + 100);
    expect(solidCauseAt(g.s, 7, 4)).toBe('gate');
    g.sim.skipTo(21);
    for (const c of g.s.families.pieces!.list[0]!.cells) expect(solidCauseAt(g.s, c.x, c.y)).toBeNull();
  });
  it('HM-R2 the clock starts at 0 when the biome begins', () => {
    const g = game([GATE], 15);
    g.sim.advance(3333);
    g.sim.skipTo(16);
    g.sim.advance(OPEN - 10);
    expect(g.gate().vis).toBe('down');
    g.sim.advance(20);
    expect(g.gate().vis).toBe('warn');
  });
});

describe('HM-R14 determinism', () => {
  it('HM-R14 no piece, no state key: biomes without pieces keep their old state', () => {
    expect('pieces' in game([GATE], 3).s.families).toBe(false);
  });
  it('HM-R14 with the random director on the pieces stay away', () => {
    const g = game([GATE], 16, { director: true });
    g.sim.advance(1);
    expect(g.s.families.pieces).toBeUndefined();
  });
  it('HM-R14 a copy of a running game goes on the same', () => {
    const g = game([GATE, SPIKE, COCO]);
    g.sim.advance(1800);
    const copy = g.sim.clone();
    g.sim.advance(9000);
    copy.advance(9000);
    expect(copy.snapshot()).toEqual(g.sim.snapshot());
  });
});
describe('HM-R3 R4 R6 R7 R8 R9 R10 patrol monsters', () => {
  it('HM-R4 nothing is there before the warning; the whole warning comes right before a cycle start', () => {
    const g = game([CAT]);
    g.sim.advance(ENTER - NPC_WARN - 5);
    expect(g.npc()).toBeUndefined();
    g.sim.advance(10);
    expect(g.npc()).toMatchObject({ variant: 'cat', state: 'warn', cell: null, warnMs: NPC_WARN });
    expect(g.npc()!.path).toHaveLength(3);
    g.sim.advance(NPC_WARN - 15);
    expect(g.npc()!.cell).toBeNull();
    g.sim.advance(20);
    expect(g.npc()!.cell).toEqual({ x: 4, y: 4 });
  });
  it('HM-R3 it walks to and fro for ever, in step with the clock', () => {
    const g = game([CAT]);
    g.sim.advance(ENTER + STEP / 2);
    for (let i = 0; i < 40; i++) {
      expect([i, g.npc()!.cell!.x]).toEqual([i, [4, 5, 6, 5][i % 4]]);
      g.sim.advance(STEP);
    }
  });
  it('HM-R6 it waits for the body and goes on later than the beat', () => {
    const g = game([CAT]);
    g.s.snake[1] = { x: 5, y: 4 };
    g.sim.advance(ENTER + 3 * STEP);
    expect(g.npc()!.cell).toEqual({ x: 4, y: 4 });
    g.s.snake[1] = { x: 5, y: 9 };
    g.sim.advance(2);
    expect(g.npc()!.cell).toEqual({ x: 5, y: 4 });
  });
  it.each([['cat', 'cat'], ['chicken', 'chicken']] as const)('HM-R3 %s kills with its own cause, by its step and by the step of the snake', (family, cause) => {
    const piece = { ...CAT, family, cellMs: STEP }, walk = game([piece]);
    walk.s.snake = [{ x: 5, y: 4 }, { x: 5, y: 5 }, { x: 5, y: 6 }];
    walk.sim.advance(ENTER + STEP + 5);
    expect(walk.s.outcome).toEqual({ won: false, cause });
    const g = game([piece]);
    g.sim.advance(ENTER + 5);
    expect(resolveHeadCell(g.s, 4, 4, g.ctx)).toEqual({ kind: 'death', cause });
    expect(g.events).toEqual([{ type: 'moverHit', family: 'npc', x: 4, y: 4 }]);
  });
  it('HM-R7 the Shield removes it for at least one period; it comes back with its warning', () => {
    const g = game([CAT]);
    g.sim.advance(ENTER + 5);
    g.s.shield = { leftMs: 5000 };
    expect(resolveHeadCell(g.s, 4, 4, g.ctx)).toEqual({ kind: 'broke', family: 'npc' });
    expect(g.npc()).toBeUndefined();
    let gone = 0, warned = 0;
    while (!g.npc()?.cell && gone < 5 * TRIP) { g.sim.advance(1); gone++; if (g.npc()?.state === 'warn') warned++; }
    expect(gone).toBeGreaterThanOrEqual(TRIP);
    expect(gone).toBeLessThanOrEqual(2 * TRIP);
    expect(Math.abs(warned - NPC_WARN)).toBeLessThanOrEqual(1);
  });
  it('HM-R8 HM-R9 no food on the route at any time; only its own cell is a wall for the way to the mango', () => {
    const g = game([CAT]);
    expect([4, 5, 6].map(x => goodCells(g.s, g.b).some(c => c.x === x && c.y === 4))).toEqual([false, false, false]);
    g.sim.advance(ENTER + 5);
    expect([bfsWall(g.s, 4, 4), bfsWall(g.s, 5, 4), solidCauseAt(g.s, 4, 4)]).toEqual([true, false, null]);
  });
  it('HM-R8 food on the route of a new monster moves away', () => {
    const g = game([{ ...CAT, stage: 2 }]);
    Object.assign(g.s.mango!, { x: 5, y: 4 });
    g.sim.skipTo(17);
    expect(g.s.mango!.y === 4 && [4, 5, 6].includes(g.s.mango!.x)).toBe(false);
  });
  it('HM-R1 a new speed starts at the first cell of the route, so no step comes early', () => {
    const fast = 100, g = game([{ ...CAT, fromStage: { 2: { cellMs: fast, periodMs: 4 * fast } } }]);
    g.sim.advance(ENTER + STEP + 50); // on the second cell
    g.sim.skipTo(17);
    const seen: [number, number][] = [];
    for (let t = 0, last = 5; t < 4 * STEP; t++) { g.sim.advance(1); const x = g.npc()!.cell!.x; if (x !== last) { seen.push([x, t]); last = x; } }
    expect(seen.slice(0, 5).map(s => s[0])).toEqual([6, 5, 4, 5, 6]);
    expect(seen[1]![1] - seen[0]![1]).toBe(STEP);
    expect(seen[3]![1] - seen[2]![1]).toBe(fast);
  });
  it('HM-R10 at a biome change it is gone at once', () => {
    const g = game([CAT], 20);
    g.sim.advance(ENTER + 5);
    g.sim.skipTo(21);
    expect(g.npc()).toBeUndefined();
    expect(bfsWall(g.s, 4, 4)).toBe(false);
  });
  it('HM-R14 a copy of a running game goes on the same', () => {
    const g = game([CAT, GATE]);
    g.sim.advance(ENTER + 700);
    const copy = g.sim.clone();
    g.sim.advance(9000);
    copy.advance(9000);
    expect(copy.snapshot()).toEqual(g.sim.snapshot());
  });
});
