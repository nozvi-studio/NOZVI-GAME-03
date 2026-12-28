// Contract of the board parts of GameScene (src/game/board): what the scene shows and sends, whoever draws it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SimEvent, SimSnapshot } from '../../../src/core';
import { setActiveSkin } from '../../../src/game/art/skins';
import { BOARD, cellPx } from '../../../src/game/layout';
import { setDisplaySettings } from '../../../src/game/render/palette';
import { screenBackground } from '../../../src/game/ui/background';
import { defaultSettings } from '../../../src/meta';
import { mountGame } from '../../support/sceneContract';
import type { DrawObject } from '../../support/scene';
import { FakeBoardRig, FakeHazardRig, FakeSnakeRig, log, resetFakes, rigFlags } from '../../support/sceneFakes';

vi.mock('phaser', async () => (await import('../../support/sceneFakes')).phaserStub());
vi.mock('../../../src/game/art/snakeRig', async () => ({ SnakeRig: (await import('../../support/sceneFakes')).FakeSnakeRig }));
vi.mock('../../../src/game/art/hazardRig', async () => ({ HazardRigLayer: (await import('../../support/sceneFakes')).FakeHazardRig }));
vi.mock('../../../src/game/art/boardRig', async () => ({ BoardRigLayer: (await import('../../support/sceneFakes')).FakeBoardRig, PICKUP_KINDS: [] }));
vi.mock('../../../src/game/ui/background', () => ({ screenBackground: vi.fn(() => ({ destroy() {} })) }));

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); setDisplaySettings(null); setActiveSkin('snake'); resetFakes(); });

type Game = ReturnType<typeof mountGame>;
const reducedMotion = (on: boolean): void => setDisplaySettings({ ...defaultSettings(), reducedMotion: on });

/** A started scene on a scripted session: `set` changes what it sees, `send` queues the events of the next frame. */
function scripted(opts: Parameters<typeof mountGame>[0] = {}, before: (g: Game) => void = () => {}) {
  const g = mountGame(opts);
  before(g);
  g.game.create();
  const first = structuredClone(g.session.snapshot()) as SimSnapshot;
  let snap: SimSnapshot = { ...first, mango: null }, events: SimEvent[] = [];
  g.script(() => snap, () => { const e = events; events = []; return e; });
  return {
    ...g, first,
    get snap(): SimSnapshot { return snap; },
    set(part: Partial<SimSnapshot>): void { snap = { ...snap, ...part }; },
    send(...e: unknown[]): void { events = e as SimEvent[]; },
    grow(): number { const cols = snap.board.cols + 2; snap = { ...snap, board: { cols, rows: cols } }; return cols; },
    board: (): DrawObject => g.h.last('board'),
    capy: (): DrawObject => g.h.last('capy-head'),
  };
}
const mango = (x = 5, y = 2, golden = false) => ({ x, y, golden, ageMs: 0, leftMs: 5000, totalMs: 8000 });

describe('GameScene board view', () => {
  it('GDD-13 the board container holds the ground, the shadow, the nine layers and the head, in that order', () => {
    const g = scripted();
    const kinds = g.board().list.map(o => (o as unknown as { kind?: string }).kind ?? o.name);
    expect(kinds.slice(1, 9)).toEqual(['graphics', 'graphics', 'graphics', 'graphics', 'graphics', 'graphics', 'graphics', 'graphics']);
    expect(g.board().list[0]!.texture).not.toBe('');
    expect(g.board().list.indexOf(g.capy())).toBe(g.board().list.indexOf(g.layers().snake) + 1);
    expect(g.board().list.indexOf(g.h.find('steer-chevron'))).toBeLessThan(g.board().list.indexOf(g.capy()));
    const order = ['board-border', 'board', 'board-clip', 'steer-trail', 'steer-chevron', 'capy-head'].map(n => g.h.objects.indexOf(g.h.find(n)));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('GRID-R6 a grid change zooms the board from the old cell size and ends on the board rect', () => {
    const g = scripted();
    g.update();
    const from = g.snap.board.cols, to = g.grow();
    g.update();
    expect(g.board().scale).toBeCloseTo(to / from);
    const offset = (BOARD.size / 2) * (1 - to / from);
    expect([g.board().x, g.board().y]).toEqual([BOARD.x + offset, BOARD.y + offset]);
    const tween = g.h.adds.at(-1) as { duration: number; targets: { t: number }; onUpdate(): void; onComplete(): void };
    expect(tween.duration).toBe(g.balance.ui.board.resizeMs);
    tween.targets.t = 0.5; tween.onUpdate();
    expect(g.board().scale).toBeCloseTo(1 + (to / from - 1) * 0.5);
    g.update(); // the frame and the clip never take the zoom offset
    expect([g.h.find('board-clip').x, g.h.find('board-border').x]).toEqual([BOARD.x, BOARD.x]);
    tween.onComplete();
    expect([g.board().scale, g.board().x, g.board().y]).toEqual([1, BOARD.x, BOARD.y]);
  });

  it('GRID-R6 Reduce Motion snaps to the new grid without a zoom', () => {
    const g = scripted({}, () => reducedMotion(true));
    g.update();
    const tweens = g.h.adds.length;
    g.grow();
    g.update();
    expect([g.h.adds.length, g.board().scale, g.board().x, g.board().y]).toEqual([tweens, 1, BOARD.x, BOARD.y]);
  });

  it('GRID-R3 a grid change resizes the head, the chevron and the live effects, which ride with their board spot', () => {
    const g = scripted();
    g.play();
    g.update();
    g.game.playBoardFx([{ kind: 'floatText', x: 2, y: 3, points: 1, big: false }]);
    g.update(0);
    const label = g.board().list.find(o => o.text === '+1')!;
    const from = g.snap.board.cols, scale = g.capy().scaleX;
    const width = (): number => g.h.find('steer-chevron').commands.find(c => c[0] === 'lineStyle')![1] as number;
    g.game.events.emit('steer', { dx: 0, dy: -1 });
    g.update(0);
    const stroke = width();
    expect(label.x).toBeCloseTo(2.5 * cellPx(from));
    const to = g.grow();
    g.update(0);
    expect(label.x).toBeCloseTo(3.5 * cellPx(to));
    expect(g.capy().scaleX).toBeCloseTo(scale * cellPx(to) / cellPx(from));
    expect(width()).toBeCloseTo(stroke * cellPx(to) / cellPx(from));
  });

  it('GRID-R6 a shake moves the board, the frame and the clip, composes with the zoom and returns to rest', () => {
    const g = scripted();
    const chains: { targets: { x: number; y: number }; tweens: { x: number; y: number; duration: number; onUpdate(): void }[]; onComplete(): void }[] = [];
    const stop = vi.fn();
    vi.spyOn(g.h.scene.tweens, 'chain').mockImplementation(c => { chains.push(c as never); return { stop }; });
    g.update();
    g.game.playBoardFx([{ kind: 'shake', amplitudePx: 6, ms: 200 }]);
    const c = chains[0]!;
    expect(c.tweens.map(t => [Math.round(t.x * 1000) / 1000, Math.round(t.y * 1000) / 1000, t.duration])).toEqual(
      [[-6, 2, 40], [4.98, -1.66, 40], [-3, 1, 40], [1.98, -0.66, 40], [0, 0, 40]]);
    c.targets.x = 4; c.targets.y = -2; c.tweens[0]!.onUpdate();
    expect([g.board().x, g.board().y]).toEqual([BOARD.x + 4, BOARD.y - 2]);
    g.update();
    for (const name of ['board-clip', 'board-border']) expect([g.h.find(name).x, g.h.find(name).y]).toEqual([BOARD.x + 4, BOARD.y - 2]);
    const from = g.snap.board.cols, to = g.grow();
    g.update();
    expect(g.board().x).toBeCloseTo(BOARD.x + 4 + (BOARD.size / 2) * (1 - to / from));
    g.game.playBoardFx([{ kind: 'shake', amplitudePx: 2, ms: 100 }]);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(chains[1]!.targets).toEqual({ x: 4, y: -2 });
    chains[1]!.onComplete();
    expect(g.board().x).toBeCloseTo(BOARD.x + (BOARD.size / 2) * (1 - to / from));
  });

  it('GRID-R3 every Graphics of the board is cleared before it is drawn again', () => {
    const g = scripted();
    g.set({ shield: { leftMs: 900 }, mango: mango(), tiles: [{ family: 'ice', id: 1, state: 'active', leftMs: 4000, cells: [{ x: 1, y: 1, on: true }] }] });
    g.update(0); g.update(0);
    const sizes = () => Object.values(g.layers()).map(l => l.commands.length);
    const before = sizes();
    g.update(0);
    expect(sizes()).toEqual(before);
  });
});

describe('GameScene run reset', () => {
  it('GDD-13 a new run clears the effects, the zoom, the shake and the tweens, and resets the head and the rigs', () => {
    rigFlags.webgl = rigFlags.snake = rigFlags.hazard = rigFlags.board = true;
    const g = scripted();
    const resets = [vi.spyOn(FakeSnakeRig.prototype, 'reset'), vi.spyOn(FakeHazardRig.prototype, 'reset'), vi.spyOn(FakeBoardRig.prototype, 'reset')];
    const killed = vi.spyOn(g.h.scene.tweens, 'killTweensOf');
    g.play();
    g.send({ type: 'died', cause: 'rock', x: 1, y: 1 });
    g.update();
    expect(g.game.hazardDeathHoldMs()).toBeGreaterThan(0);
    g.grow();
    g.update();
    g.game.playBoardFx([{ kind: 'floatText', x: 2, y: 3, points: 1, big: false }]);
    const label = g.board().list.find(o => o.text === '+1')!;
    const gone = vi.spyOn(label, 'destroy');
    g.game.apply([{ type: 'newRun' }]);
    for (const reset of resets) expect(reset).toHaveBeenCalledTimes(1);
    expect(killed).toHaveBeenCalledWith(g.board());
    expect([gone.mock.calls.length, g.board().scale, g.board().x, g.board().y, g.game.hazardDeathHoldMs()]).toEqual([1, 1, BOARD.x, BOARD.y, 0]);
  });

  it('GDD-13 a second run in the same scene instance starts clean, with one set of listeners and one board', () => {
    const g = scripted();
    g.play();
    g.update();
    g.h.scene.events.emit('shutdown');
    const events = g.h.scene.game.events;
    const counts = () => [events.count('blur'), events.count('hidden'), events.count('settings-closed'), g.h.scene.events.count('steer')];
    expect(counts()).toEqual([0, 0, 0, 0]);
    g.game.create();
    const first = g.board();
    expect(g.game.flow.status).toBe('countdown');
    expect(counts()).toEqual([1, 1, 1, 1]);
    vi.mocked(screenBackground).mockClear();
    const border = g.h.last('board-border').commands;
    g.update();
    expect(screenBackground).not.toHaveBeenCalled(); // the look of the first run stays valid: nothing is rebuilt
    expect(g.h.last('board-border').commands).toBe(border);
    expect(first.mask).toBeDefined();
    g.h.scene.events.emit('shutdown');
    expect(first.mask).toBeUndefined();
  });

  it('D4-P4-R5 shutdown destroys the snake rig, then the hazard rigs, then the board rigs, once, and drops the effects', () => {
    rigFlags.webgl = rigFlags.snake = rigFlags.hazard = rigFlags.board = true;
    const g = scripted();
    g.game.playBoardFx([{ kind: 'floatText', x: 2, y: 3, points: 1, big: false }]);
    const gone = vi.spyOn(g.board().list.find(o => o.text === '+1')!, 'destroy');
    log.length = 0;
    g.h.scene.events.emit('shutdown');
    expect(log).toEqual(['snake.destroy:run:snake', 'hazard.destroy', 'board.destroy']);
    expect(gone).toHaveBeenCalledTimes(1);
  });
});

describe('GameScene rigs and head', () => {
  it('ANIM-HAZ-RIG-R4 R8 a broken shield and a rock, fence or terrain death reach the hazard rigs; a wall death does not', () => {
    rigFlags.webgl = rigFlags.hazard = true;
    const g = scripted();
    const broke = vi.spyOn(FakeHazardRig.prototype, 'onShieldBroke'), hit = vi.spyOn(FakeHazardRig.prototype, 'onDeathHit');
    g.play();
    g.set({ timeMs: 1234 });
    g.send({ type: 'shieldBroke', x: 3, y: 4 });
    g.update();
    expect(broke.mock.calls).toEqual([[3, 4, g.snap.dir, 1234]]);
    for (const cause of ['rock', 'fence', 'terrain', 'wall']) {
      hit.mockClear();
      g.send({ type: 'died', cause, x: 5, y: 6 });
      g.update();
      expect([cause, hit.mock.calls, g.game.hazardDeathHoldMs() > 0]).toEqual(
        cause === 'wall' ? [cause, [], false] : [cause, [[5, 6, g.snap.dir, expect.any(Number)]], true]);
    }
  });

  it('ANIM-HAZ-RIG-R1 without the hazard rigs a rock death holds nothing and a broken shield is not reported', () => {
    const g = scripted();
    const broke = vi.spyOn(FakeHazardRig.prototype, 'onShieldBroke');
    g.play();
    g.send({ type: 'shieldBroke', x: 3, y: 4 }, { type: 'died', cause: 'rock', x: 1, y: 1 });
    g.update();
    expect([broke.mock.calls.length, g.game.hazardDeathHoldMs()]).toEqual([0, 0]);
  });

  it('ANIM-SNAKE-R6 an eat and a death reach the snake rig and the head', () => {
    rigFlags.webgl = rigFlags.snake = true;
    const g = scripted();
    const play = vi.spyOn(FakeSnakeRig.prototype, 'play');
    g.play();
    g.send({ type: 'ate', x: 1, y: 1, points: 1, golden: false });
    g.update();
    g.send({ type: 'died', cause: 'wall', x: 1, y: 1 });
    g.update();
    expect(play.mock.calls).toEqual([['eat'], ['dead']]);
  });

  it('ANIM-SNAKE-R3 the rig head is updated with the frame time, cell and pause state', () => {
    rigFlags.webgl = rigFlags.snake = true;
    const g = scripted();
    const update = vi.spyOn(FakeSnakeRig.prototype, 'update');
    g.play();
    g.update(16);
    expect(update).toHaveBeenLastCalledWith(g.snap, 16, cellPx(g.snap.board.cols), 0, false);
    g.game.flowKey('Space');
    g.update(16);
    expect(update).toHaveBeenLastCalledWith(g.snap, 16, cellPx(g.snap.board.cols), 0, true);
  });

  it.each([['rig', true], ['static', false]])('MEC-019-R7 the invulnerable snake blinks as one picture, body and %s head together', (_name, rig) => {
    rigFlags.webgl = rigFlags.snake = rig;
    const g = scripted();
    g.play();
    g.update();
    expect(g.h.objects.some(o => o.name === 'snake-fade')).toBe(false); // most runs never need it
    const head = rig ? FakeSnakeRig.made.at(-1)!.body : g.capy(), body = g.layers().snake;
    g.set({ invuln: { leftMs: 500 } });
    const frames = new Set<string>();
    for (let k = 0; k < 20; k++) {
      g.update();
      const fade = g.h.objects.find(o => o.name === 'snake-fade');
      frames.add(fade?.visible ? 'faded' : 'full');
      if (!fade?.visible) { expect([body.alpha, head.alpha]).toEqual([1, 1]); continue; }
      expect([body.alpha, head.alpha, fade.alpha]).toEqual([0, 0, g.balance.ui.invulnLowAlpha]);
      expect(fade.commands).toHaveLength(1);
      const drawn = fade.commands[0]!.slice(1) as { part: unknown; alpha: number }[];
      expect(drawn.map(d => [d.part === body, d.part === head, d.alpha])).toEqual([[true, false, 1], [false, true, 1]]);
      expect(g.board().list.indexOf(fade)).toBe(g.board().list.indexOf(g.layers().overlay) - 1);
    }
    expect(frames).toEqual(new Set(['faded', 'full']));
    g.set({ invuln: null });
    g.update();
    expect([body.alpha, head.alpha, g.h.find('snake-fade').visible]).toEqual([1, 1, false]);
  });

  it('SKA-R11 settings-closed applies Reduce Motion and the skin: rigs go and come back, live effects are dropped, the board is redrawn', () => {
    rigFlags.webgl = rigFlags.snake = rigFlags.hazard = rigFlags.board = true;
    setActiveSkin('otter');
    const g = scripted();
    g.play();
    g.send({ type: 'ate', x: 3, y: 3, golden: false, points: 1 });
    g.update();
    expect(g.layers().skinFx.commands.length).toBeGreaterThan(0);
    const border = g.h.find('board-border').commands;
    vi.mocked(screenBackground).mockClear();
    log.length = 0;
    reducedMotion(true);
    g.h.scene.game.events.emit('settings-closed');
    expect(log).toEqual(expect.arrayContaining(['hazard.destroy', 'board.destroy']));
    expect(screenBackground).toHaveBeenCalledTimes(1);
    expect(g.h.find('board-border').commands).not.toBe(border);
    const redrawn = g.h.find('board-border').commands;
    g.update();
    expect(screenBackground).toHaveBeenCalledTimes(2); // the ground texture and frame are rebuilt on the next draw
    expect(g.h.find('board-border').commands).not.toBe(redrawn);
    expect(g.layers().skinFx.commands).toEqual([]);
    g.game.playBoardFx([{ kind: 'burst', x: 2, y: 2, color: 'food', count: 3, speed: 0.001, lifeMs: 500 }]);
    g.update();
    expect(g.layers().effects.commands).toEqual([]);
    g.game.events.emit('steer', { dx: 0, dy: -1 });
    g.game.trailPoint(BOARD.x + 10, BOARD.y + 10); g.game.trailPoint(BOARD.x + 60, BOARD.y + 10);
    g.update();
    expect(g.h.find('steer-trail').commands).toEqual([]);
    reducedMotion(false);
    log.length = 0;
    g.h.scene.game.events.emit('settings-closed');
    g.update();
    expect(log).toEqual(expect.arrayContaining(['hazard.sync', 'board.sync', 'snake.update']));
    g.game.playBoardFx([{ kind: 'burst', x: 2, y: 2, color: 'food', count: 3, speed: 0.001, lifeMs: 500 }]);
    g.update();
    expect(g.layers().effects.commands.length).toBeGreaterThan(0);
  });
});

describe('GameScene static head', () => {
  it('TI-58 Reduce Motion switched during a pause stops and restarts the breathing of the static head in the same run', () => {
    const g = scripted();
    g.play();
    const head = g.h.find('capy-head');
    /** Head heights over one breath. */
    const heights = (): number => new Set(Array.from({ length: 8 }, () => { g.update(200); return head.scaleY.toFixed(4); })).size;
    expect(heights()).toBeGreaterThan(1);
    reducedMotion(true);
    g.h.scene.game.events.emit('settings-closed');
    expect(heights()).toBe(1);
    reducedMotion(false);
    g.h.scene.game.events.emit('settings-closed');
    expect(heights()).toBeGreaterThan(1);
  });
});

describe('GameScene cues and effects', () => {
  it('D3-R25 the chevron and the swipe trail are drawn; points outside the board or a paused run leave no trail', () => {
    const g = scripted();
    g.play();
    const trail = g.h.find('steer-trail');
    g.game.trailPoint(BOARD.x - 5, BOARD.y + 10); g.game.trailPoint(BOARD.x - 25, BOARD.y + 10);
    g.update(0);
    expect(trail.commands).toEqual([]);
    g.game.trailPoint(BOARD.x + 10, BOARD.y + 10); g.game.trailPoint(BOARD.x + 60, BOARD.y + 10);
    g.update(0);
    expect(trail.commands.some(c => c[0] === 'lineBetween')).toBe(true);
    g.game.events.emit('steer', { dx: 0, dy: -1 });
    g.update(0);
    expect(g.h.find('steer-chevron').commands.length).toBeGreaterThan(0);
    g.game.apply([{ type: 'newRun' }]);
    expect([trail.commands, g.h.find('steer-chevron').commands]).toEqual([[], []]);
    g.game.flow.status = 'paused';
    g.game.trailPoint(BOARD.x + 10, BOARD.y + 10); g.game.trailPoint(BOARD.x + 60, BOARD.y + 10);
    g.update(0);
    expect(trail.commands).toEqual([]);
  });

  it('D3-R25 an accepted turn is announced as derived-juice and steer', () => {
    const g = scripted();
    const seen: unknown[] = [];
    g.game.events.on('derived-juice', (i: unknown) => seen.push(i));
    g.game.events.on('steer', (d: unknown) => seen.push(d));
    g.play();
    seen.length = 0;
    vi.spyOn(g.session, 'turn').mockReturnValue(true);
    const dir = g.snap.dir, turned = { dx: dir.y === 0 ? 0 : 1, dy: dir.y === 0 ? 1 : 0 } as const;
    g.game.turn(turned.dx, turned.dy);
    expect(seen).toEqual([{ type: 'turned', ...turned }, turned]);
  });

  it('MOT-3-R11 a new mango is announced once and pops in again after an eat, a rot and a new run', () => {
    const g = scripted();
    const spawned: { type: string }[] = [];
    g.game.events.on('derived-juice', (i: { type: string }) => spawned.push(i));
    g.play();
    spawned.length = 0;
    g.set({ mango: mango() });
    g.update();
    expect(spawned.map(s => s.type)).toEqual(['mangoSpawned']);
    const drawn = (): string => JSON.stringify(g.layers().mango.commands);
    const born = drawn();
    g.update(0);
    expect(spawned).toHaveLength(1);
    expect(drawn()).toBe(born);
    for (let k = 0; k < 40; k++) g.update();
    for (const event of [{ type: 'rotted', x: 1, y: 1, leftRock: false }, { type: 'ate', x: 1, y: 1, points: 1, golden: false }]) {
      g.update(0);
      const grown = drawn();
      g.send(event);
      g.update(0);
      expect(drawn()).not.toBe(grown);
      for (let k = 0; k < 40; k++) g.update();
    }
    g.update(0);
    const grown = drawn();
    g.game.apply([{ type: 'newRun' }]);
    g.update(0);
    expect(drawn()).not.toBe(grown);
  });

  it('MOT-3-R13 a golden mango sparkles while playing, and not when paused, under Reduce Motion or for a plain mango', () => {
    const stars = (golden: boolean, reduced = false, paused = false): number => {
      const g = scripted({}, () => reducedMotion(reduced));
      g.play();
      g.set({ mango: mango(5, 2, golden) });
      if (paused) g.game.flowKey('Space');
      let count = 0;
      for (let k = 0; k < 40; k++) { g.update(); count += g.layers().effects.commands.filter(c => c[0] === 'fillRect').length; }
      return count;
    };
    expect(stars(true)).toBeGreaterThan(0);
    expect([stars(false), stars(true, true), stars(true, false, true)]).toEqual([0, 0, 0]);
  });

  it('MOT-3-R11 an eat or a rot clears the live sparkles', () => {
    for (const event of [{ type: 'rotted', x: 1, y: 1, leftRock: false }, { type: 'ate', x: 1, y: 1, points: 1, golden: false }]) {
      const g = scripted();
      g.play();
      g.update();
      g.game.playBoardFx([{ kind: 'sparkle', x: 2, y: 2, color: 'gold', lifeMs: 5000 }]);
      const stars = (): number => g.layers().effects.commands.filter(c => c[0] === 'fillRect').length;
      g.update();
      expect(stars()).toBe(2);
      g.send(event);
      g.update();
      expect(stars()).toBe(0);
    }
  });

  it('BODY-JELLY-R10 an eat sends a gulp wave down the body, and a new run drops it', () => {
    const body = (eat: boolean, restart = false): string => {
      const g = scripted();
      g.play();
      if (eat) g.send({ type: 'ate', x: 3, y: 3, golden: false, points: 1 });
      g.update();
      if (restart) g.game.apply([{ type: 'newRun' }]);
      g.update();
      return JSON.stringify(g.layers().snake.commands);
    };
    expect(body(true)).not.toBe(body(false));
    expect(body(true, true)).toBe(body(false, true));
  });

  it('MEC-011-R22 an eat bursts skin particles at the head', () => {
    setActiveSkin('otter');
    const drawn = (eat: boolean): number => {
      const g = scripted();
      g.play();
      if (eat) g.send({ type: 'ate', x: 3, y: 3, golden: false, points: 1 });
      g.update();
      return g.layers().skinFx.commands.length;
    };
    expect(drawn(true)).toBeGreaterThan(drawn(false));
  });

  it('MEC-011-R23 a tail leaf trail is left only while playing', () => {
    setActiveSkin('otter');
    const trail = (play: boolean): number => {
      const g = scripted();
      if (play) g.play();
      let count = 0;
      for (let k = 0; k < 20; k++) {
        const s = g.snap.snake.map(c => ({ ...c, x: c.x + (k % 2) }));
        g.set({ snake: s });
        g.update(200);
        count += g.layers().skinFx.commands.length;
      }
      return count;
    };
    expect(trail(false)).toBe(0);
    expect(trail(true)).toBeGreaterThan(0);
  });

});

describe('GameScene input', () => {
  it('HUD-SKILL-R4 a swipe on the board or below it turns the snake, and a double tap below the board names its side', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const g = mountGame();
    Object.assign(g.game, { scale: { displayScale: { x: 1 } } });
    Object.assign(g.h.scene.input, { keyboard: g.h.scene.input.keyboard });
    Object.assign((g.game as unknown as { game: { canvas: object } }).game.canvas, { getBoundingClientRect: () => ({ left: 0, width: 720 }) });
    g.game.create();
    const turns = vi.spyOn(g.game, 'turn'), sides: number[] = [];
    g.game.events.on('skill-doubletap', (side: number) => sides.push(side));
    const zones = g.h.objects.filter(o => o.input && o.width > 0);
    expect(zones.map(z => [z.x, z.y, z.width, z.height])).toEqual(
      [[BOARD.x, BOARD.y, BOARD.size, BOARD.size], [0, BOARD.y + BOARD.size, expect.any(Number), expect.any(Number)]]);
    const pointer = (x: number) => ({ id: 1, identifier: 1, x, y: 100, event: { clientX: x, clientY: 100 } });
    for (const [i, zone] of zones.entries()) {
      zone.emit('pointerdown', pointer(100));
      g.h.scene.input.emit('pointermove', pointer(160));
      g.h.scene.input.emit('pointerup', pointer(160));
      expect(turns).toHaveBeenCalledTimes(i + 1);
      now += 2000;
    }
    const below = zones[1]!;
    for (const [x, at] of [[600, 0], [600, 100]] as const) {
      now = 10000 + at;
      below.emit('pointerdown', pointer(x));
      g.h.scene.input.emit('pointerup', pointer(x));
    }
    expect(sides).toEqual([1]);
  });
});
