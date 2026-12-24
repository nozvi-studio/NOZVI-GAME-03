// Contract of GameScene that the planned split (docs/design/code-architecture) must keep.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SimEvent, SimSnapshot } from '../../../src/core';
import { SKIN_RIG_LOADER_KEY, SkinRigLoader } from '../../../src/game/art/skinRigLoader';
import { setActiveSkin } from '../../../src/game/art/skins';
import { RIGGED_SKINS, SKIN_RIG_REGISTRY } from '../../../src/game/art/snakeRigModel';
import { cellPx } from '../../../src/game/layout';
import { setDisplaySettings } from '../../../src/game/render/palette';
import { screenBackground } from '../../../src/game/ui/background';
import { mountGame } from '../../support/sceneContract';
import { FakeSnakeRig, log, resetFakes, rigFlags } from '../../support/sceneFakes';

vi.mock('phaser', async () => (await import('../../support/sceneFakes')).phaserStub());
vi.mock('../../../src/game/art/snakeRig', async () => ({ SnakeRig: (await import('../../support/sceneFakes')).FakeSnakeRig }));
vi.mock('../../../src/game/art/hazardRig', async () => ({ HazardRigLayer: (await import('../../support/sceneFakes')).FakeHazardRig }));
vi.mock('../../../src/game/art/boardRig', async () => ({ BoardRigLayer: (await import('../../support/sceneFakes')).FakeBoardRig, PICKUP_KINDS: [] }));
vi.mock('../../../src/game/ui/background', () => ({ screenBackground: vi.fn(() => ({ destroy() {} })) }));

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); setDisplaySettings(null); setActiveSkin('snake'); resetFakes(); });

/** The real first snapshot with everything drawable taken off the board. */
function emptyBoard(s: SimSnapshot): SimSnapshot {
  return { ...structuredClone(s), mango: null, rottenRocks: [], orbs: [], rainMangoes: [], snipWall: [], hazards: [], terrains: [],
    tiles: [], fixedTerrain: { name: null, cells: [] }, headTile: null, slowmo: null, shield: null, invuln: null,
    families: { coconut: [], gate: [], spike: [], npc: [], bird: null, bomb: [], shrink: null } };
}
const cells = (x: number, y: number) => [{ x, y, on: true, ageMs: 500 }];
type Layer = 'ground' | 'terrain' | 'hazards' | 'mango' | 'skills' | 'overlay';

const CONTENT: [string, Layer, Partial<SimSnapshot>][] = [
  ['an ice tile', 'ground', { tiles: [{ family: 'ice', id: 1, state: 'active', leftMs: 4000, cells: [{ x: 1, y: 1, on: true }] }] }],
  ['terrain', 'terrain', { terrains: [{ t: 2000, lifeMs: 9000, cells: [{ x: 2, y: 2, vis: 'up', delay: 0 }] }] }],
  ['a fixed rock', 'hazards', { fixedTerrain: { name: 'x', cells: [{ x: 2, y: 2, kind: 'R', state: 'solid', leftMs: 0 }] } }],
  ['a timed rock', 'hazards', { hazards: [{ type: 'rock', state: 'solid', t: 500, warnMs: 800, lifeMs: 9000, cells: cells(4, 4) }] }],
  ['a gate', 'hazards', { families: { coconut: [], npc: [], bird: null, bomb: [], shrink: null, spike: [],
    gate: [{ id: 1, t: 500, lifeMs: 9000, state: 'live', fence: cells(5, 5), gate: [] }] } }],
  ['a coconut', 'hazards', { families: { gate: [], npc: [], bird: null, bomb: [], shrink: null, spike: [],
    coconut: [{ id: 1, path: [{ x: 1, y: 6 }, { x: 2, y: 6 }], cell: { x: 1, y: 6 }, state: 'live' as never, t: 100, warnMs: 800 }] } }],
  ['a bomb', 'hazards', { families: { coconut: [], gate: [], npc: [], bird: null, shrink: null, spike: [],
    bomb: [{ id: 1, x: 6, y: 6, state: 'count', leftMs: 900, area: [{ x: 6, y: 6 }] }] } }],
  ['the shrink ring', 'hazards', { families: { coconut: [], gate: [], npc: [], bird: null, bomb: [], spike: [],
    shrink: { state: 'closed', leftMs: 900, cells: [{ x: 0, y: 0, on: true }] } } }],
  ['a mango', 'mango', { mango: { x: 5, y: 2, golden: false, ageMs: 900, leftMs: 5000, totalMs: 8000 } }],
  ['a rotten rock', 'mango', { rottenRocks: [{ x: 5, y: 3, state: 'solid', leftMs: 900 } as never] }],
  ['an energy orb', 'skills', { orbs: [{ x: 5, y: 7, leftMs: 9000 }] }],
  ['slow-mo', 'overlay', { slowmo: { leftMs: 900 } }],
  ['a shield', 'overlay', { shield: { leftMs: 900 } }],
  ['the ice arrow', 'overlay', { headTile: 'ice' }],
];

describe('GameScene board drawing', () => {
  it.each(CONTENT)('GDD-13 %s is drawn on the %s layer and is gone the frame after it leaves', (_name, layer, content) => {
    const g = mountGame();
    g.game.create();
    let snap = emptyBoard(g.session.snapshot());
    g.script(() => snap);
    g.update();
    const bare = g.layers()[layer].commands.length;
    const empty = snap;
    snap = { ...empty, ...content };
    g.update();
    expect(g.layers()[layer].commands.length).toBeGreaterThan(bare);
    snap = empty;
    g.update();
    expect(g.layers()[layer].commands.length).toBe(bare);
  });

  it('GDD-13 the snake is drawn on its own layer, redrawn each frame and not stacked on the last one', () => {
    const g = mountGame();
    g.game.create();
    const snap = emptyBoard(g.session.snapshot());
    g.script(() => snap);
    g.update(0);
    const first = g.layers().snake.commands.length;
    expect(first).toBeGreaterThan(0);
    g.update(0);
    expect(g.layers().snake.commands.length).toBe(first);
  });

  it('GDD-13 board effects are drawn on the top layer, and a skin with effects draws them on their own layer', () => {
    setActiveSkin('otter'); // a skin with an eat effect
    const g = mountGame();
    g.game.create();
    const snap = emptyBoard(g.session.snapshot());
    let events: SimEvent[] = [];
    g.script(() => snap, () => events);
    g.play();
    g.update();
    expect(g.layers().effects.commands).toEqual([]);
    g.game.playBoardFx([{ kind: 'burst', x: 2, y: 2, color: 'food', count: 3, speed: 1, lifeMs: 500 }]);
    events = [{ type: 'ate', x: 3, y: 3, golden: false, points: 1 } as SimEvent];
    g.update();
    expect(g.layers().effects.commands.length).toBeGreaterThan(0);
    events = [];
    g.update();
    expect(g.layers().skinFx.commands.length).toBeGreaterThan(0);
  });

  it('RIG-BOARD-R6 board rigs are synced before the mango and orbs are drawn, so a rigged pickup is never drawn twice', () => {
    rigFlags.webgl = rigFlags.board = true;
    const g = mountGame();
    g.game.create();
    let snap = emptyBoard(g.session.snapshot());
    g.script(() => snap);
    g.update();
    const bare = { mango: g.layers().mango.commands.length, skills: g.layers().skills.commands.length };
    snap = { ...snap, mango: { x: 5, y: 2, golden: false, ageMs: 900, leftMs: 5000, totalMs: 8000 }, orbs: [{ x: 5, y: 7, leftMs: 9000 }] };
    g.update(); // the first frame with them: a late sync would still show the procedural art
    expect({ mango: g.layers().mango.commands.length, skills: g.layers().skills.commands.length }).toEqual(bare);
  });

  it('RIG-BOARD-R9 the board rigs hear the events of a frame before they are synced to it', () => {
    rigFlags.webgl = rigFlags.board = true;
    const g = mountGame();
    g.game.create();
    g.play();
    log.length = 0;
    g.update();
    expect(log.filter(l => l.startsWith('board.'))).toEqual(['board.onEvents', 'board.sync']);
  });
});

describe('GameScene frame order', () => {
  it('GRID-R3 the board is on the new grid and biome before the frame\'s events and effects are sent out', () => {
    rigFlags.webgl = rigFlags.board = true;
    const g = mountGame();
    g.game.create();
    const first = structuredClone(g.session.snapshot()) as SimSnapshot;
    let snap: SimSnapshot = { ...first, mango: null }, events: SimEvent[] = [];
    g.script(() => snap, () => events);
    g.play();
    g.update();
    const clip = g.h.find('board-clip');
    const radius = (): number => clip.commands.find(c => c[0] === 'fillRoundedRect')![5] as number;
    const before = radius();
    const seen: Record<string, number> = {};
    g.game.events.on('derived-juice', () => { seen['derived-juice'] = radius(); });
    g.game.events.on('sim-events', () => { seen['sim-events'] = radius(); });
    vi.mocked(screenBackground).mockClear();
    const cols = first.board.cols + 2;
    snap = { ...first, biome: 2, board: { cols, rows: cols }, mango: { x: 1, y: 1, golden: false, ageMs: 0, leftMs: 5000, totalMs: 8000 } };
    events = [{ type: 'rotted', x: 1, y: 1, leftRock: false }];
    g.update();
    const after = before * cellPx(cols) / cellPx(first.board.cols);
    expect(seen['sim-events']).toBeCloseTo(after);
    expect(seen['derived-juice']).toBeCloseTo(after);
    expect(vi.mocked(screenBackground).mock.calls.map(c => c[1])).toEqual([2]);
  });

  it('GRID-R6 a biome change redraws the frame; a grid change also resizes the clip and zooms the board; neither happens twice', () => {
    const g = mountGame();
    g.game.create();
    let snap = structuredClone(g.session.snapshot()) as SimSnapshot;
    g.script(() => snap);
    g.update();
    const border = g.h.find('board-border'), clip = g.h.find('board-clip');
    const frame = border.commands, mask = clip.commands, tweens = g.h.adds.length;
    g.update();
    expect([border.commands, clip.commands]).toEqual([frame, mask]);
    expect(border.commands).toBe(frame);
    snap = { ...snap, biome: 3 };
    g.update();
    expect(border.commands).not.toBe(frame);
    expect(border.commands).not.toEqual(frame);
    expect(g.h.adds.length).toBe(tweens);
    snap = { ...snap, board: { cols: snap.board.cols + 2, rows: snap.board.rows + 2 } };
    g.update();
    expect(clip.commands).not.toEqual(mask);
    expect(g.h.adds.length).toBe(tweens + 1);
  });

  it('ANIM-HAZ-RIG-R8 a death is handled before sim-events goes out, and run-over comes last, once', () => {
    rigFlags.webgl = rigFlags.hazard = true;
    const g = mountGame();
    g.game.create();
    const alive = structuredClone(g.session.snapshot()) as SimSnapshot;
    let snap = alive, events: SimEvent[] = [];
    g.script(() => snap, () => events);
    g.play();
    const seen: string[] = [];
    g.game.events.on('sim-events', (e: SimEvent[]) => { if (e.length) seen.push(`sim-events hold=${g.game.hazardDeathHoldMs()}`); });
    g.game.events.on('run-over', (s: SimSnapshot) => seen.push(`run-over ${s.status}`));
    snap = { ...alive, status: 'over' };
    events = [{ type: 'died', cause: 'rock', x: 1, y: 1 }];
    g.update();
    events = [];
    g.update(); g.update();
    expect(seen).toEqual([`sim-events hold=${g.balance.ui.hazardRig.deathHoldMs}`, 'run-over over']);
    expect(g.balance.ui.hazardRig.deathHoldMs).toBeGreaterThan(0);
  });
});

describe('GameScene run flow', () => {
  it('MEC-003 a real run that hits the wall emits run-over exactly once, with the final snapshot', () => {
    const g = mountGame();
    g.game.create();
    const over: SimSnapshot[] = [];
    g.game.events.on('run-over', (s: SimSnapshot) => over.push(s));
    g.play();
    for (let k = 0; over.length === 0 && k < 600; k++) g.update();
    for (let k = 0; k < 20; k++) g.update();
    expect(over).toHaveLength(1);
    expect(over[0]).toMatchObject({ status: 'over' });
    expect(g.game.flow.status).toBe('over');
  });

  it('MEC-008-R7 a paused run does not advance; blur and hidden both pause', () => {
    const g = mountGame();
    g.game.create();
    const hidden = vi.spyOn(g.session, 'hidden');
    g.play();
    g.update();
    g.h.scene.game.events.emit('blur');
    expect(g.game.flow.status).toBe('paused');
    const at = g.session.snapshot().timeMs;
    for (let k = 0; k < 10; k++) g.update();
    expect(g.session.snapshot().timeMs).toBe(at);
    g.game.flowKey('Space'); // resume: countdown, the sim still waits
    g.update();
    expect(g.session.snapshot().timeMs).toBe(at);
    g.play();
    g.update();
    expect(g.session.snapshot().timeMs).toBeGreaterThan(at);
    g.h.scene.game.events.emit('hidden');
    expect(g.game.flow.status).toBe('paused');
    expect(hidden).toHaveBeenCalledTimes(1);
  });

  it('D4-P4-R5 shutdown removes every window, game and scene listener and destroys the rigs', () => {
    rigFlags.webgl = rigFlags.snake = rigFlags.hazard = rigFlags.board = true;
    const g = mountGame();
    const offEvict = vi.fn();
    const onEvict = SkinRigLoader.prototype.onEvict;
    vi.spyOn(SkinRigLoader.prototype, 'onEvict').mockImplementation(function (this: SkinRigLoader, fn) {
      const off = onEvict.call(this, fn);
      return () => { offEvict(); off(); };
    });
    g.game.create();
    const turn = vi.spyOn(g.session, 'turn');
    const mask = g.h.last('board');
    expect(mask.mask).toBeDefined();
    expect(g.browser.count()).toBeGreaterThan(0);
    log.length = 0;
    g.h.scene.events.emit('shutdown');
    const game = g.h.scene.game.events;
    expect([g.browser.count(), g.doc.count(), game.count('blur'), game.count('hidden'), game.count('settings-closed'), g.h.scene.events.count()])
      .toEqual([0, 0, 0, 0, 0, 0]);
    g.browser.emit('keydown', { code: 'ArrowUp', preventDefault() {} });
    expect(turn).not.toHaveBeenCalled();
    expect(log).toEqual(expect.arrayContaining(['snake.destroy:run:snake', 'hazard.destroy', 'board.destroy']));
    expect(mask.mask).toBeUndefined();
    expect(offEvict).toHaveBeenCalledTimes(1);
  });

  it('SKA-R11 an evicted rig is destroyed before its textures are removed, and the static head comes back', () => {
    rigFlags.webgl = rigFlags.snake = true;
    const g = mountGame();
    const cache = new Map<string, { pages: Map<string, string> }>();
    const put = (key: string): void => { cache.set(key, { pages: new Map([['p', `page:${key}`]]) }); };
    put(SKIN_RIG_REGISTRY.snake.key);
    const done: (() => void)[] = [];
    const scene = {
      registry: g.h.scene.registry,
      cache: { custom: { rigby2d: { get: (k: string) => cache.get(k), remove: (k: string) => cache.delete(k) } } },
      textures: { exists: () => true, remove: (k: string) => { log.push(`texture.remove:${k}`); } },
      load: { rigby: (key: string) => put(key), once: (_e: string, fn: () => void) => done.push(fn), start() {}, isLoading: () => false },
    };
    const loader = new SkinRigLoader(scene as never, 0, 'snake');
    g.h.registry.set(SKIN_RIG_LOADER_KEY, loader);
    g.game.create();
    expect(FakeSnakeRig.made.map(r => r.skin)).toEqual(['snake']);
    loader.attach(scene as never);
    log.length = 0;
    loader.pin(RIGGED_SKINS.find(s => s !== 'snake')!); // no spare slot: the pin moves and the snake rig is freed
    done.splice(0).forEach(fn => fn());
    expect(log).toEqual(['snake.destroy:run:snake', `texture.remove:page:${SKIN_RIG_REGISTRY.snake.key}`]);
    expect(g.h.last('capy-head').visible).toBe(true);
    loader.dispose();
  });
});
