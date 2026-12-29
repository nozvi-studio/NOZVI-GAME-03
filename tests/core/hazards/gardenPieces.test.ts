// HM-R3..R10 hedges, the storm and bombs of a blueprint in a running game (biome 6).
import { describe, expect, it } from 'vitest';
import raw from '../../../config/balance.json';
import terrain from '../../../config/terrain.json';
import { parseBalance } from '../../../src/core/balance';
import { withTerrain } from '../../../src/core/fixedTerrain';
import { resolveHeadCell } from '../../../src/core/hazards/collision';
import { bfsWall, reservedByFamilies, solidCauseAt } from '../../../src/core/hazards/queries';
import { createSimInternal, stateOf } from '../../../src/core/simInternal';
import type { SimState, StepCtx } from '../../../src/core/types';

const base = parseBalance(structuredClone(raw)), N = 15;
const EMPTY = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => (y === 1 && x === 1 ? 'R1' : '..')).join(' '));
const LONG = 28800, SHORT = 14400, FADE = raw.hazard.crumbleMs;
const H_WARN = raw.maze.warnMs, H_UP = LONG / 2 - H_WARN - FADE;
const S_WARN = raw.shrink.warnMs, S_CLOSED = raw.shrink.closedMs;
const B_WARN = raw.bomb.warnMs, B_COUNT = raw.bomb.countdownMs, B_PERIOD = 7200;
const HEDGE = { id: 'a', family: 'hedge', stage: 1, cells: [[7, 3], [8, 3]], periodMs: LONG, offsetMs: 0, fromStage: { 5: { periodMs: SHORT } } };
const OTHER = { id: 'b', family: 'hedge', stage: 1, cells: [[7, 11], [8, 11]], periodMs: LONG, offsetMs: LONG / 2, fromStage: { 5: { periodMs: SHORT, offsetMs: SHORT / 2 } } };
const STORM = { id: 'storm', family: 'shrink', stage: 1, periodMs: LONG, offsetMs: 0, fromStage: { 5: { periodMs: SHORT } } };
const BOMB = { id: 'bomb', family: 'bomb', stage: 1, cells: [[10, 4]], periodMs: B_PERIOD, offsetMs: 0 };

function game(pieces: unknown[], level = 16) {
  const file = structuredClone(terrain);
  Object.assign(file.blueprints[3]!, { rows: EMPTY, pieces });
  file.blueprints.slice(4).forEach(bp => { delete (bp as { pieces?: unknown }).pieces; });
  const b = withTerrain(base, file);
  const sim = createSimInternal(b, 5, { startLevel: level }, { directorEnabled: false, freezeSnake: true });
  const s = stateOf(sim) as SimState;
  const events: { type: string; [k: string]: unknown }[] = [];
  const ctx: StepCtx = { balance: b, directorEnabled: false, snakeOn: (x, y) => s.snake.some(c => c.x === x && c.y === y), emit: e => { events.push(e); } };
  return { b, sim, s, ctx, events, hedge: (i = 0) => sim.snapshot().hazards[i], storm: () => sim.snapshot().families.shrink, bomb: () => sim.snapshot().families.bomb[0] };
}
const on = (cells: readonly { on: boolean }[] | undefined): boolean[] => (cells ?? []).map(c => c.on);

describe('HM-R3 HM-R6 HM-R7 hedges', () => {
  it('HM-R3 a hedge warns, stands, fades and comes back a period later', () => {
    const g = game([HEDGE]);
    for (let cycle = 0; cycle < 3; cycle++) {
      g.sim.advance(H_WARN - 5);
      expect([cycle, g.hedge()?.type, g.hedge()?.state, ...on(g.hedge()?.cells)]).toEqual([cycle, 'maze', 'warn', false, false]);
      expect(solidCauseAt(g.s, 7, 3)).toBeNull();
      g.sim.advance(10);
      expect([g.hedge()?.state, ...on(g.hedge()?.cells), solidCauseAt(g.s, 7, 3)]).toEqual(['solid', true, true, 'maze']);
      g.sim.advance(H_UP);
      expect([g.hedge()?.state, solidCauseAt(g.s, 7, 3)]).toEqual(['crumble', null]);
      g.sim.advance(FADE);
      expect(g.hedge()).toBeUndefined();
      g.sim.advance(LONG - H_WARN - H_UP - FADE - 5);
    }
  });
  it('HM-R3 it rises with the dust and the landing of the random hedges, once per cycle', () => {
    const g = game([HEDGE]);
    g.sim.advance(H_WARN + 50);
    const e = g.sim.drainEvents();
    expect(e.filter(x => x.type === 'dust')).toHaveLength(2);
    expect(e.filter(x => x.type === 'landed')).toEqual([{ type: 'landed', hazardType: 'maze' }]);
    expect(g.hedge()!.cells[0]!.ageMs).toBeGreaterThan(40);
  });
  it('HM-R6 it does not rise under the snake; that cell warns until it is free', () => {
    const g = game([HEDGE]);
    g.s.snake[1] = { x: 7, y: 3 };
    g.sim.advance(H_WARN + 100);
    expect([g.hedge()!.state, ...on(g.hedge()!.cells)]).toEqual(['solid', false, true]);
    g.s.snake[1] = { x: 7, y: 8 };
    g.sim.advance(1);
    expect(on(g.hedge()!.cells)).toEqual([true, true]);
  });
  it('HM-R7 a Shield opens one cell until the next cycle', () => {
    const g = game([HEDGE]);
    g.sim.advance(H_WARN + 100);
    g.s.shield = { leftMs: 5000 };
    expect(resolveHeadCell(g.s, 7, 3, g.ctx)).toEqual({ kind: 'broke', family: 'maze' });
    expect(g.events).toContainEqual({ type: 'shieldBroke', x: 7, y: 3, family: 'maze' });
    g.sim.advance(H_UP - 200);
    expect([solidCauseAt(g.s, 7, 3), solidCauseAt(g.s, 8, 3), g.hedge()!.cells.length]).toEqual([null, 'maze', 1]);
    g.sim.advance(LONG - H_UP + 200);
    expect([solidCauseAt(g.s, 7, 3), solidCauseAt(g.s, 8, 3)]).toEqual(['maze', 'maze']);
  });
  it('HM-R8 HM-R9 never food on it; a wall for the way to the mango while it warns or stands', () => {
    const g = game([HEDGE]);
    const both = () => [reservedByFamilies(g.s, 7, 3), bfsWall(g.s, 7, 3)];
    g.sim.advance(100);
    expect(both()).toEqual([true, true]);
    g.sim.advance(H_WARN);
    expect(both()).toEqual([true, true]);
    g.sim.advance(H_UP + FADE);
    expect(both()).toEqual([true, false]);
  });
  it('HM-R5 the short rhythm starts at the next multiple of the long period, and the pairs are never up together', () => {
    for (const after of [1000, 20000]) {
      const g = game([HEDGE, OTHER], 19), warns: number[] = [];
      g.sim.advance(after);
      g.sim.skipTo(20);
      for (let t = after, was = false; t < 2.6 * LONG; t += 50) {
        g.sim.advance(50);
        const a = solidCauseAt(g.s, 7, 3) !== null, o = solidCauseAt(g.s, 7, 11) !== null;
        expect(a && o, `${after} ${t}`).toBe(false);
        if (a && !was) warns.push(t + 50 - H_WARN);
        was = a;
      }
      const first = Math.ceil(after / LONG) * LONG;
      expect(warns.filter(t => t >= first - 50).map(t => Math.round((t - first) / SHORT)), String(after)).toEqual([...warns.filter(t => t >= first - 50).keys()]);
      expect(warns.filter(t => t >= first - 50).length).toBeGreaterThanOrEqual(3);
    }
  });
  it('HM-R4 a start on the last level uses the short rhythm at once', () => {
    const g = game([HEDGE], 20);
    g.sim.advance(SHORT + H_WARN + 10);
    expect(g.hedge()?.state).toBe('solid');
    g.sim.advance(SHORT / 2);
    expect(g.hedge()).toBeUndefined();
  });
});

describe('HM-R3 HM-R6 HM-R7 HM-R9 the storm', () => {
  it('HM-R3 the outer ring warns, closes, fades and comes back', () => {
    const g = game([STORM]);
    g.sim.advance(100);
    expect([g.storm()!.state, g.storm()!.cells.length, solidCauseAt(g.s, 0, 5)]).toEqual(['warn', 4 * (N - 1), null]);
    expect(g.storm()!.leftMs).toBe(S_WARN - 100);
    g.sim.advance(S_WARN);
    expect([g.storm()!.state, on(g.storm()!.cells).every(Boolean), solidCauseAt(g.s, 0, 5)]).toEqual(['closed', true, 'shrink']);
    g.sim.advance(S_CLOSED);
    expect([g.storm()!.state, solidCauseAt(g.s, 0, 5)]).toEqual(['fade', null]);
    g.sim.advance(FADE);
    expect(g.storm()).toBeNull();
    g.sim.advance(LONG - S_WARN - S_CLOSED - FADE);
    expect(g.storm()!.state).toBe('warn');
  });
  it('MEC-018-R3 a cell next to the head or under the body stays open, and a closed cell never opens for the snake', () => {
    const g = game([STORM]);
    g.s.snake = [{ x: 1, y: 5 }, { x: 1, y: 6 }, { x: 0, y: 6 }];
    g.s.dir = { x: 0, y: -1 };
    g.sim.advance(S_WARN + 50);
    expect([solidCauseAt(g.s, 0, 5), solidCauseAt(g.s, 0, 6), solidCauseAt(g.s, 0, 13)]).toEqual([null, null, 'shrink']);
    g.s.snake = [{ x: 1, y: 13 }, { x: 2, y: 13 }, { x: 3, y: 13 }];
    g.sim.advance(50);
    expect([solidCauseAt(g.s, 0, 5), solidCauseAt(g.s, 0, 6), solidCauseAt(g.s, 0, 13)]).toEqual(['shrink', 'shrink', 'shrink']);
  });
  it('HM-R7 MEC-019-R7 neither a Shield nor invulnerability opens the ring', () => {
    const g = game([STORM]);
    g.sim.advance(S_WARN + 50);
    g.s.shield = { leftMs: 5000 };
    expect(resolveHeadCell(g.s, 0, 5, g.ctx)).toEqual({ kind: 'death', cause: 'shrink' });
    g.s.shield = null;
    g.s.invuln = { leftMs: 500 };
    expect(resolveHeadCell(g.s, 0, 5, g.ctx)).toEqual({ kind: 'death', cause: 'shrink' });
  });
  it('MEC-019-R7 an invulnerable snake still passes a hedge', () => {
    const g = game([HEDGE]);
    g.sim.advance(H_WARN + 50);
    g.s.invuln = { leftMs: 500 };
    expect(resolveHeadCell(g.s, 7, 3, g.ctx)).toEqual({ kind: 'clear' });
  });
  it('HM-R8 HM-R9 the storm is on time and moves the food off the ring; without it the ring is free for food', () => {
    const g = game([{ ...STORM, offsetMs: 500 }]);
    g.sim.advance(400);
    expect(reservedByFamilies(g.s, 0, 5)).toBe(false);
    Object.assign(g.s.mango!, { x: 0, y: 5 });
    g.s.orbs.push({ x: 14, y: 5, ageMs: 0 });
    g.sim.drainEvents();
    g.sim.advance(110);
    expect(g.sim.drainEvents().map(e => e.type)).toEqual(expect.arrayContaining(['mangoDisplaced', 'orbExpired']));
    expect(g.storm()!.state).toBe('warn');
    const m = g.s.mango!;
    expect(m.x > 0 && m.y > 0 && m.x < N - 1 && m.y < N - 1).toBe(true);
    expect([reservedByFamilies(g.s, 0, 5), bfsWall(g.s, 0, 5)]).toEqual([true, true]);
  });
});

describe('HM-R3 HM-R6 HM-R7 HM-R8 bombs', () => {
  it('HM-R3 a bomb warns, counts down, blows up in a cross and comes back', () => {
    const g = game([BOMB]);
    for (let cycle = 0; cycle < 3; cycle++) {
      g.sim.advance(100);
      expect([cycle, g.bomb()?.state]).toEqual([cycle, 'warn']);
      g.sim.advance(B_WARN);
      expect([g.bomb()!.state, solidCauseAt(g.s, 10, 4), g.bomb()!.area.length]).toEqual(['count', 'bomb', 1 + 4 * raw.bomb.arm]);
      g.sim.drainEvents();
      g.sim.advance(B_COUNT - 90);
      expect(g.bomb()!.state).toBe('active');
      expect(g.sim.drainEvents().filter(e => e.type === 'bombBlast')).toHaveLength(1);
      g.sim.advance(1000);
      expect(g.bomb()).toBeUndefined();
      g.sim.advance(B_PERIOD - 100 - B_WARN - B_COUNT + 90 - 1000);
    }
  });
  it('HM-R3 the blast kills a head in the cross, with its own cause', () => {
    const g = game([BOMB]);
    g.s.snake = [{ x: 12, y: 4 }, { x: 13, y: 4 }, { x: 13, y: 5 }];
    g.sim.advance(B_WARN + B_COUNT + 20);
    expect(g.s.outcome).toEqual({ won: false, cause: 'bomb' });
  });
  it('HM-R6 under the snake it lands late, counts in full and skips the cycles that start meanwhile', () => {
    const g = game([BOMB]);
    g.s.snake[1] = { x: 10, y: 4 };
    g.sim.advance(B_PERIOD - 500);
    expect(g.bomb()!.state).toBe('warn');
    g.s.snake[1] = { x: 10, y: 9 };
    g.sim.advance(10);
    expect(g.bomb()!.state).toBe('count');
    expect(g.bomb()!.leftMs).toBeGreaterThan(B_COUNT - 20);
    g.sim.advance(B_COUNT + 1000);
    expect(g.bomb()).toBeUndefined(); // the cycle at one period was skipped
    g.sim.advance(2 * B_PERIOD - (B_PERIOD - 500 + 10 + B_COUNT + 1000) + 10);
    expect(g.bomb()!.state).toBe('warn');
  });
  it('HM-R7 a Shield defuses it until the next cycle, or absorbs one blast', () => {
    const g = game([BOMB]);
    g.sim.advance(B_WARN + 100);
    g.s.shield = { leftMs: 5000 };
    expect(resolveHeadCell(g.s, 10, 4, g.ctx)).toEqual({ kind: 'broke', family: 'bomb' });
    expect(g.bomb()).toBeUndefined();
    g.sim.advance(B_PERIOD - B_WARN);
    expect(g.bomb()!.state).toBe('warn');
    g.sim.advance(B_WARN + B_COUNT - 80);
    expect(g.bomb()!.state).toBe('active');
    g.s.shield = { leftMs: 5000 };
    expect(resolveHeadCell(g.s, 11, 4, g.ctx)).toEqual({ kind: 'absorbed', family: 'bomb' });
    expect(resolveHeadCell(g.s, 11, 4, g.ctx)).toEqual({ kind: 'clear' });
  });
  it('HM-R8 food never lies in the cross; what lies there when the bomb joins moves away', () => {
    const g = game([HEDGE, { ...BOMB, stage: 2 }]);
    Object.assign(g.s.mango!, { x: 12, y: 4 });
    g.s.orbs.push({ x: 10, y: 2, ageMs: 0 });
    g.sim.drainEvents();
    g.sim.skipTo(17);
    expect(g.sim.drainEvents().map(e => e.type)).toEqual(expect.arrayContaining(['mangoDisplaced', 'orbExpired']));
    expect([[10, 4], [12, 4], [10, 2], [11, 5]].map(([x, y]) => reservedByFamilies(g.s, x!, y!))).toEqual([true, true, true, false]);
  });
  it('HM-R9 only the bomb cell is a wall for the way to the mango, and only until the blast', () => {
    const g = game([BOMB]);
    g.sim.advance(100);
    expect([bfsWall(g.s, 10, 4), bfsWall(g.s, 11, 4)]).toEqual([true, false]);
    g.sim.advance(B_WARN + B_COUNT + 1000);
    expect(bfsWall(g.s, 10, 4)).toBe(false);
  });
});

describe('HM-R15 obstacles take turns', () => {
  const ROUND = 28800, CELL = raw.npc.variants.cat.cellMs, TRIP = 4 * CELL, N_WARN = raw.npc.warnMs;
  const SPIKE = { id: 's', family: 'spike', stage: 1, cells: [[3, 12]], periodMs: 3600, offsetMs: 0, turn: { roundMs: ROUND, fromMs: 0, toMs: 7200 } };
  const CAT = { id: 'c', family: 'cat', stage: 1, route: [[4, 4], [5, 4], [6, 4]], periodMs: TRIP, offsetMs: 0, turn: { roundMs: ROUND, fromMs: 9 * TRIP, toMs: 11 * TRIP } };
  it('HM-R15 a spike rises only in its turn, and again in the next round', () => {
    const g = game([SPIKE]), ups: number[] = [];
    for (let t = 0, was = false; t < 2 * ROUND; t += 10) { g.sim.advance(10); const up = solidCauseAt(g.s, 3, 12) !== null; if (up && !was) ups.push(Math.round(t / 100) * 100); was = up; }
    const rise = raw.spike.downMs + raw.spike.warnMs;
    expect(ups).toEqual([rise, 3600 + rise, ROUND + rise, ROUND + 3600 + rise]);
  });
  it('HM-R15 a monster warns, walks its trips and leaves from the first cell; it comes back in the next round with its warning', () => {
    const g = game([CAT]), seen: { from: number; to: number }[] = []; let warned = 0;
    for (let t = 1, was = false; t <= 2 * ROUND; t++) {
      g.sim.advance(1);
      const n = g.sim.snapshot().families.npc[0], here = !!n?.cell;
      if (n?.state === 'warn') warned++;
      if (here && !was) { seen.push({ from: t, to: 0 }); expect(n!.cell).toEqual({ x: 4, y: 4 }); }
      if (!here && was) seen[seen.length - 1]!.to = t;
      was = here;
    }
    expect(seen).toHaveLength(2);
    for (const [i, s] of seen.entries()) {
      expect(Math.abs(s.from - (i * ROUND + 9 * TRIP))).toBeLessThanOrEqual(2);
      expect(Math.abs(s.to - s.from - 2 * TRIP)).toBeLessThanOrEqual(5);
    }
    expect(Math.abs(warned - 2 * N_WARN)).toBeLessThanOrEqual(4);
  });
  it('HM-R15 a monster held up by the body finishes its trip late, then leaves', () => {
    const g = game([CAT]);
    g.sim.advance(9 * TRIP + 10);
    g.s.snake[1] = { x: 5, y: 4 };
    g.sim.advance(2 * TRIP);
    expect(g.sim.snapshot().families.npc[0]!.cell).toEqual({ x: 4, y: 4 });
    g.s.snake[1] = { x: 5, y: 9 };
    g.sim.advance(TRIP + 10);
    expect(g.sim.snapshot().families.npc).toEqual([]);
  });
  it('HM-R7 HM-R15 a monster broken by the Shield in its last trip waits for its next turn', () => {
    const g = game([CAT]);
    g.sim.advance(10 * TRIP + 10);
    g.s.shield = { leftMs: 5000 };
    const c = g.sim.snapshot().families.npc[0]!.cell!;
    expect(resolveHeadCell(g.s, c.x, c.y, g.ctx)).toEqual({ kind: 'broke', family: 'npc' });
    g.sim.advance(ROUND - TRIP - N_WARN - 100);
    expect(g.sim.snapshot().families.npc).toEqual([]);
    g.sim.advance(N_WARN);
    expect(g.sim.snapshot().families.npc[0]!.state).toBe('warn');
  });
  it('HM-R4 HM-R15 a start in the middle of a round keeps the turns of the clock', () => {
    const g = game([{ ...CAT, stage: 2 }, SPIKE]);
    g.sim.advance(10 * TRIP); // in the middle of its turn, but no time left for the warning of the last trip
    g.sim.skipTo(17);
    g.sim.advance(ROUND - TRIP - N_WARN - 50);
    expect(g.sim.snapshot().families.npc).toEqual([]);
    g.sim.advance(N_WARN + 100);
    expect(g.sim.snapshot().families.npc[0]!.cell).toEqual({ x: 4, y: 4 });
  });
});

describe('HM-R10 HM-R14 all three', () => {
  it('HM-R10 at a biome change everything is harmless at once and soon gone', () => {
    const g = game([HEDGE, STORM, BOMB], 20);
    g.sim.advance(H_WARN + 100);
    expect([solidCauseAt(g.s, 7, 3), solidCauseAt(g.s, 0, 5), solidCauseAt(g.s, 10, 4)]).toEqual(['maze', 'shrink', 'bomb']);
    g.sim.skipTo(21);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!(x === 1 && y === 1)) expect(['maze', 'shrink', 'bomb']).not.toContain(solidCauseAt(g.s, x, y));
    expect([g.hedge()!.state, g.storm()!.state, g.bomb()]).toEqual(['crumble', 'fade', undefined]);
    g.sim.advance(FADE + 1);
    expect('pieces' in g.s.families).toBe(false);
  });
  it('HM-R10 what was down at the biome change does not show up to crumble', () => {
    const g = game([OTHER, { ...STORM, offsetMs: 9000 }], 19);
    g.sim.advance(100);
    g.sim.skipTo(21);
    expect([g.hedge(), g.storm()]).toEqual([undefined, null]);
  });
  it('HM-R14 a copy of a running game goes on the same', () => {
    const g = game([HEDGE, OTHER, STORM, BOMB], 19);
    g.sim.advance(3000);
    g.sim.skipTo(20);
    const copy = g.sim.clone();
    g.sim.advance(40000);
    copy.advance(40000);
    expect(copy.snapshot()).toEqual(g.sim.snapshot());
  });
});
