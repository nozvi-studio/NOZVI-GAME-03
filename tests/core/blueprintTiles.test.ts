import { expect, it } from 'vitest';
import raw from '../../config/balance.json';
import { parseBalance } from '../../src/core/balance';
import { withTerrain } from '../../src/core/fixedTerrain';
import { breachTerrain, fixedTerrain } from '../../src/core/hazards/fixedTerrain';
import { bfsWall, tileAt } from '../../src/core/hazards/queries';
import { newPatch } from '../../src/core/hazards/blocks/groundTiles';
import { createSimInternal, stateOf } from '../../src/core/simInternal';
import { effectiveTick } from '../../src/core/skills';
import { testCtx } from '../../src/core/testing';

function setup() {
  const base = parseBalance(structuredClone(raw));
  const b = withTerrain(base, { blueprints: base.board.sizeByBiome!.map((size, i) => ({
    biome: i + 1, name: `Test biome ${i + 1}`,
    rows: Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => {
      if (i !== 2) return '..';
      if (y === 2 && x === 8) return 'R1';
      if (y === 4 && (x === 2 || x === 3)) return 'I1';
      if (y === 4 && (x === 4 || x === 5)) return 'M1';
      if (y === 5 && x === 4) return 'F1';
      return '..';
    }).join(' ')),
  })) });
  const sim = createSimInternal(b, 1, { startLevel: 13 }, { directorEnabled: false });
  const s = stateOf(sim);
  s.snake = [{ x: 2, y: 4 }, { x: 1, y: 4 }, { x: 0, y: 4 }];
  s.dir = { x: 1, y: 0 }; s.queue = []; s.mango = null; s.retryMs = -100000;
  s.rampActive = false; s.tickMs = effectiveTick(s, b); s.acc = 0;
  const move = () => {
    const head = s.snake[0];
    for (let ms = 0; ms < 2000 && s.snake[0] === head && s.status === 'playing'; ms++) sim.advance(1);
    expect(s.status).toBe('playing');
  };
  return { b, sim, s, move };
}

it("BP-R7 a solid I cell under the head reports headTile 'ice' and the snake cannot turn until it leaves the ice", () => {
  const { sim, s, move } = setup();
  expect(sim.snapshot().headTile).toBe('ice');
  expect(sim.turn(0, -1)).toBe(true);
  move(); expect(s.snake[0]).toEqual({ x: 3, y: 4 });
  expect(s.queue).toEqual([{ x: 0, y: -1 }]);
  move(); expect(s.snake[0]).toEqual({ x: 4, y: 4 });
  move(); expect(s.snake[0]).toEqual({ x: 4, y: 3 });
  expect(s.queue).toEqual([]);
});

it("BP-R7 a solid M cell under the head reports headTile 'mud' and the tick doubles", () => {
  const { b, sim, s, move } = setup();
  s.snake = [{ x: 4, y: 4 }, { x: 3, y: 4 }, { x: 2, y: 4 }];
  const normal = s.tickMs;
  sim.advance(1);
  expect(sim.snapshot().headTile).toBe('mud');
  expect(s.tickMs).toBe(normal * 2);
  sim.advance(normal - 1);
  expect(s.snake[0]).toEqual({ x: 4, y: 4 });
  move(); expect(s.snake[0]).toEqual({ x: 5, y: 4 });
  move(); expect(s.snake[0]).toEqual({ x: 6, y: 4 });
  sim.advance(1);
  expect(sim.snapshot().headTile).toBeNull();
  expect(s.tickMs).toBe(normal);
  expect(b.mud.tickFactor).toBe(2);
});

it('BP-R7 I/M cells are never solid: driving into them does not kill', () => {
  const { sim, s, move } = setup();
  s.snake = [{ x: 1, y: 4 }, { x: 0, y: 4 }];
  s.shield = { leftMs: 10000 };
  for (const x of [2, 3, 4, 5]) {
    expect(fixedTerrain.solidAt(s, x, 4)).toBe(false);
    move(); expect(s.snake[0]).toEqual({ x, y: 4 });
    expect(s.shield).not.toBeNull();
  }
  expect(sim.drainEvents().some(e => e.type === 'shieldBroke' || e.type === 'died')).toBe(false);
});

it('BP-R7 Shield breach does not remove I/M cells', () => {
  const { b, s } = setup();
  s.snake = [{ x: 1, y: 4 }, { x: 0, y: 4 }];
  const tiles = s.families.fixedTerrain.cells.filter(c => c.kind === 'I' || c.kind === 'M');
  const ctx = testCtx(b, s);
  breachTerrain(s, ctx, 4, 5);
  expect(s.families.fixedTerrain.cells.filter(c => c.kind === 'I' || c.kind === 'M')).toEqual(tiles);
  expect(ctx.events).toContainEqual({ type: 'terrainBreached', cells: [{ x: 4, y: 5 }] });
});

it('BP-R7 ice cells are BFS walls, mud cells are not', () => {
  const { s } = setup();
  for (const state of ['warn', 'solid', 'crumble'] as const) {
    for (const c of s.families.fixedTerrain.cells) c.state = state;
    expect(bfsWall(s, 2, 4)).toBe(state !== 'crumble');
    expect(bfsWall(s, 4, 4)).toBe(false);
    expect(bfsWall(s, 8, 2)).toBe(state !== 'crumble');
    expect(tileAt(s, 2, 4)).toBe(state === 'solid' ? 'ice' : null);
    expect(tileAt(s, 4, 4)).toBe(state === 'solid' ? 'mud' : null);
    expect(tileAt(s, 8, 2)).toBeNull();
    expect(tileAt(s, 0, 0)).toBeNull();
  }
});

it('BP-R7 snapshot tiles include the blueprint I/M cells with negative ids and mapped states', () => {
  const { b, sim, s } = setup();
  const patch = newPatch(1, [{ x: 9, y: 9 }], b.mud.warnMs, b.mud.lifeMs);
  s.families.mud.patches.push(patch);
  for (const [state, mapped, on] of [['warn', 'warn', false], ['solid', 'active', true], ['crumble', 'fade', false]] as const) {
    for (const c of s.families.fixedTerrain.cells) { c.state = state; c.leftMs = 123; }
    const tiles = sim.snapshot().tiles;
    expect(tiles[0]).toMatchObject({ family: 'mud', id: 1 });
    expect(tiles.slice(1)).toEqual([
      { family: 'ice', id: -2, state: mapped, leftMs: 123, cells: [{ x: 2, y: 4, on }] },
      { family: 'ice', id: -3, state: mapped, leftMs: 123, cells: [{ x: 3, y: 4, on }] },
      { family: 'mud', id: -4, state: mapped, leftMs: 123, cells: [{ x: 4, y: 4, on }] },
      { family: 'mud', id: -5, state: mapped, leftMs: 123, cells: [{ x: 5, y: 4, on }] },
    ]);
    expect(tiles[1]!.cells[0]).not.toBe(s.families.fixedTerrain.cells[1]);
  }
});
