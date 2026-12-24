// tests/game/gridFrame.test.ts - GRID-R3 / GRID-R6 board fx of the biome-change frame land on the new grid exactly once.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSim, parseBalance, type SimEvent, type SimSnapshot } from '../../src/core';
import { cellPx } from '../../src/game/layout';
import { JuicePlayer } from '../../src/game/juice/JuicePlayer';
import { toGrid } from '../../src/game/juice/juiceMap';
import type { BoardVisual, JuiceInput } from '../../src/game/juice/types';
import { setDisplaySettings } from '../../src/game/render/palette';
import type { SkinFxState } from '../../src/game/render/skinFxModel';
import { GameScene } from '../../src/game/scenes/GameScene';
import { defaultSettings } from '../../src/meta';
import raw from '../../config/balance.json';
import { loadBalance } from '../support/balance';
import { DrawObject, sceneHarness, Signals } from '../support/scene';

vi.mock('../../src/game/ui/background', () => ({ screenBackground: vi.fn(() => ({ destroy() {} })) }));
vi.mock('phaser', () => ({ default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } }, Core: { Events: { BLUR: 'blur', HIDDEN: 'hidden' } },
  Math: { Easing: { Cubic: { Out: (t: number) => t } } } } }));
afterEach(() => { vi.unstubAllGlobals(); setDisplaySettings(null); });

type Pt = { x: number; y: number };
interface FxView { particles: Pt[]; floats: Pt[]; reset(): void }

/** A real GameScene on the boundary doubles, fed by a scripted session, with a JuicePlayer on its sim-events / derived-juice. */
function mount(first: SimSnapshot) {
  setDisplaySettings({ ...defaultSettings(), reducedMotion: false });
  vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  const h = sceneHarness(), game = new GameScene(), balance = loadBalance();
  let snap = first, pending: SimEvent[] = [];
  h.registry.set('balance', balance);
  h.registry.set('session', { snapshot: () => snap, frame: () => { const e = pending; pending = []; return e; }, pause() {}, hidden() {}, turn: () => false });
  Object.assign(game, h.scene, {
    time: { ...h.scene.time, now: 1000 },
    add: { ...h.scene.add,
      graphics: () => { const base = h.scene.add.graphics(); const p: DrawObject = new Proxy(base, { get: (t, k, r) => (k in t ? Reflect.get(t, k, r) : () => p) }); return p; },
      image: () => new DrawObject(), renderTexture: () => new DrawObject() },
    children: { getByName: () => null }, textures: { ...h.scene.textures, exists: () => false },
    cameras: { main: { setBackgroundColor() {}, fadeIn() {} } },
    game: { events: new Signals(), canvas: { addEventListener() {}, removeEventListener() {} }, loop: { actualFps: 60 } },
  });
  vi.spyOn(game, 'startRun').mockImplementation(() => {});
  game.create();
  (game.flow as { status: string }).status = 'playing';
  const juice = new JuicePlayer({
    balance, synth: { play: () => {}, buzz: () => {} }, board: game, screen: { play: () => {} },
    settings: () => ({ sound: false, haptics: false }), reduced: () => false,
    makeCard: () => ({ show: () => {}, armSkip: () => {}, destroy: () => {} }), later: () => ({ remove: () => {} }), onDone: () => {},
    grid: () => game.snapshot()!.board,
  });
  game.events.on('sim-events', (e: SimEvent[]) => juice.handleBatch(e));
  game.events.on('derived-juice', (i: JuiceInput) => juice.handleBatch([i]));
  const fx = (game as unknown as { fx: { effects: FxView } }).fx.effects;
  return { game, fx, frame: (next: SimSnapshot, events: SimEvent[]) => { snap = next; pending = events; game.update(2000, 0); } };
}

describe('GRID-R3 GRID-R6 the biome-change frame', () => {
  it('GRID-R3 toGrid moves only the cell-positioned visuals by k', () => {
    const list: BoardVisual[] = [
      { kind: 'burst', x: 1, y: 2, color: 'food', count: 3, speed: 1, lifeMs: 1 }, { kind: 'floatText', x: 1, y: 2, points: 1, big: false },
      { kind: 'ringPulse', x: 1, y: 2, color: 'shield', scale: 2, ms: 1 }, { kind: 'sparkle', x: 1, y: 2, color: 'gold', lifeMs: 1 },
      { kind: 'gulp' }, { kind: 'shake', amplitudePx: 3, ms: 1 },
    ];
    expect(toGrid(list, 0)).toBe(list);
    expect(toGrid(list, 2).map(v => ('x' in v ? [v.x, v.y] : v.kind))).toEqual([[3, 4], [3, 4], [3, 4], [3, 4], 'gulp', 'shake']);
  });

  it('GRID-R3 GRID-R6 [ate on the old grid, levelUp, boardResized] + a derived mangoSpawned on the new grid both land at the new-grid px', () => {
    const shipped = parseBalance(structuredClone(raw)), sim = createSim(shipped, 7, { startLevel: 5 });
    const s0 = structuredClone(sim.snapshot()) as SimSnapshot;
    sim.drainEvents();
    expect(sim.debugSkipTo(6)).toBe(true);
    const s1 = structuredClone(sim.snapshot()) as SimSnapshot, grow = sim.drainEvents();
    const resized = grow.find(e => e.type === 'boardResized');
    expect(s0.board.cols).toBe(11); expect(s1.board.cols).toBe(13); expect(resized).toMatchObject({ offset: 1 });
    s1.mango = { ...(s1.mango ?? { x: 0, y: 0 }), x: 9, y: 2, golden: false } as SimSnapshot['mango'];
    const { game, fx, frame } = mount(s0);
    frame(s0, []);                    // settle: first mango seen, grid 11
    fx.reset();
    const skin = (game as unknown as { fx: { skinFx: SkinFxState } }).fx.skinFx;
    skin.live.push({ x: 4.5, y: 6.5, vx: 0, vy: 0, born: 2000, life: 1000, size: 0.1, shape: 'leaf', colour: null, slot: 'trail', rot: 0 });
    const ate: SimEvent = { type: 'ate', x: 2, y: 3, golden: false, points: 1, progressGain: 1, source: 'mango' } as SimEvent;
    frame(s1, [ate, ...grow]);        // one frame: eat on 11, grow to 13, new mango placed on 13
    const cell = cellPx(13), px = (c: number): number => (c + 0.5) * cell;
    const at = (p: Pt): string => `${p.x.toFixed(3)},${p.y.toFixed(3)}`;
    const ateAt = at({ x: px(2 + 1), y: px(3 + 1) }), mangoAt = at({ x: px(9), y: px(2) });
    expect(new Set(fx.particles.map(at))).toEqual(new Set([ateAt, mangoAt]));
    expect(fx.floats.map(at)).toEqual([ateAt]);
    expect(skin.live.map(p => [p.x, p.y])).toEqual([[5.5, 7.5]]); // GRID-R6 live skin fx follow the +1 shift
  });
});
