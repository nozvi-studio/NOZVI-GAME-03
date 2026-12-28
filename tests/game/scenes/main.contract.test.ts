// Contract of the boot wiring in main.ts. Phaser is doubled, so importing main.ts starts no game.
import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAME_BOOTED_EVENT } from '../../../src/game/boot/bootEvents';
import { Signals } from '../../support/scene';

const h = vi.hoisted(() => ({ booted: [] as unknown[], hooks: null as unknown as Record<string, (...a: never[]) => unknown>, syncReducedMotion: vi.fn(), setLocale: vi.fn(),
  debug: { preBoot: vi.fn(), postBoot: vi.fn() } }));
vi.mock('../../../src/debug/index', () => ({ startDebug: () => h.debug }));
vi.mock('phaser', async () => {
  const { default: phaser } = (await import('../../support/sceneFakes')).phaserStub();
  // Game keeps the config main.ts boots with; nothing runs.
  return { default: { ...phaser, Game: class { constructor(config: unknown) { h.booted.push(config); } } } };
});
vi.mock('../../../src/game/vendor/rigby2d/rigby2d-phaser-0.5.1.mjs', () => ({ rigbyPhaser: () => ({ RigbyPlugin: class {} }) }));
vi.mock('../../../src/game/audio/synth', () => ({ installAudioUnlock: vi.fn(), createSynth: vi.fn() }));
vi.mock('../../../src/game/viewport', async original => ({ ...await original<object>(), initViewport: vi.fn() }));
vi.mock('../../../src/game/dom/stageSync', () => ({ startStageSync: vi.fn() }));
vi.mock('../../../src/game/dom/uiHost', () => ({
  createUiHost: (_root: unknown, hooks: Record<string, (...a: never[]) => unknown>) => { h.hooks = hooks; return { syncReducedMotion: h.syncReducedMotion }; },
}));
vi.mock('../../../src/game/platform/crashLog', () => ({ installCrashLog: vi.fn() }));
vi.mock('../../../src/game/platform/localStore', () => ({ localStore: () => ({ get: () => null, set: () => {} }) }));
vi.mock('../../../src/game/i18n', async original => ({ ...await original<object>(), setLocale: h.setLocale }));

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

type Ctor = new () => { sceneKey?: string | { key: string } };
interface Config { scene: Ctor[]; callbacks: { preBoot(game: unknown): void; postBoot(game: unknown): void } }

async function boot(search = '') {
  vi.resetModules();
  const fired: string[] = [];
  vi.stubGlobal('window', { location: { search }, addEventListener() {}, removeEventListener() {}, dispatchEvent: (e: Event) => { fired.push(e.type); },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  vi.stubGlobal('navigator', { language: 'en', languages: ['en'] });
  vi.stubGlobal('document', { documentElement: {}, getElementById: () => ({}) });
  await import('../../../src/game/main');
  const config = h.booted.at(-1) as Config;
  return { config, fired, keys: config.scene.map(S => { const k = new S().sceneKey!; return typeof k === 'string' ? k : k.key; }) };
}

function fakeGame() {
  const registry = new Map<string, unknown>(), sleeping = new Set<string>(), sceneEvents = new Map<string, Signals>();
  const keyboard = { enableGlobalCapture: vi.fn(), disableGlobalCapture: vi.fn() };
  const game = {
    events: new Signals(), renderer: { type: 2, on: vi.fn() }, loop: { wake: vi.fn(), sleep: vi.fn() }, input: { enabled: true },
    canvas: { style: { visibility: '' }, getBoundingClientRect: () => ({}) },
    registry: { get: (k: string) => registry.get(k), set: (k: string, v: unknown) => { registry.set(k, v); } },
    scene: {
      start: vi.fn(), wake: vi.fn(), sleep: vi.fn(), sendToBack: vi.fn(), isSleeping: (k: string) => sleeping.has(k), isActive: () => true,
      getScenes: () => [{ input: { keyboard } }],
      getScene: (k: string) => { const e = sceneEvents.get(k) ?? new Signals(); sceneEvents.set(k, e); return { events: e }; },
    },
  };
  return { game, registry, sceneEvents, keyboard };
}

// The first import of main.ts loads the whole game; on a busy machine that passes the 5 s default.
describe('main.ts wiring', { timeout: 30_000 }, () => {
  it('GDD-13 scene order: loader first, background under the screens, and Hud over Game so it updates before it', async () => {
    const { keys } = await boot();
    expect(keys[0]).toBe('AssetLoader');
    for (const screen of ['Home', 'Loadout', 'Game', 'Results', 'Settings', 'Characters', 'Marble']) {
      expect(keys.indexOf('MetaBg')).toBeLessThan(keys.indexOf(screen));
    }
    // Phaser itself decides the step order from this list: run its real SceneManager loop over it.
    const manager = createRequire(import.meta.url)('phaser/src/scene/SceneManager.js') as { prototype: { update(t: number, d: number): void } };
    const stepped: string[] = [];
    manager.prototype.update.call({ processQueue() {}, scenes: ['Game', 'Hud'].sort((a, b) => keys.indexOf(a) - keys.indexOf(b))
      .map(key => ({ sys: { settings: { status: 5 }, step: () => stepped.push(key) } })) } as never, 0, 16);
    expect(stepped).toEqual(['Hud', 'Game']);
  });

  it('D4-P3-R3 the loop hooks drive the game, and the loop never sleeps while the background is still starting', async () => {
    const { config, fired } = await boot();
    const f = fakeGame();
    config.callbacks.postBoot(f.game);
    expect(fired).toEqual([GAME_BOOTED_EVENT]);
    expect(f.registry.get('uiHost')).toBeDefined();
    config.callbacks.preBoot(f.game);
    expect([h.debug.preBoot.mock.calls, h.debug.postBoot.mock.calls]).toEqual([[], []]); // DBG-R2 not loaded without ?debug=1
    const hooks = h.hooks;
    (hooks.inputEnabled as (on: boolean) => void)(false);
    (hooks.canvasVisible as (on: boolean) => void)(false);
    expect([f.game.input.enabled, f.game.canvas.style.visibility]).toEqual([false, 'hidden']);
    (hooks.keyboardCapture as (on: boolean) => void)(false);
    expect([f.keyboard.disableGlobalCapture.mock.calls.length, f.keyboard.enableGlobalCapture.mock.calls.length]).toEqual([1, 0]);
    (hooks.setMetaBg as (on: boolean) => void)(true);
    expect(f.game.scene.start).toHaveBeenCalledWith('MetaBg');
    (hooks.sleep as () => void)();
    expect(f.game.loop.sleep).not.toHaveBeenCalled();
    f.game.events.emit('meta-bg-ready');
    expect(h.syncReducedMotion).toHaveBeenCalledTimes(1);
    (hooks.sleep as () => void)();
    expect(f.game.loop.sleep).toHaveBeenCalledTimes(1);
  });

  it('I18N-R6 the saved language is applied again when Home or Results start; DBG-R2 ?debug=1 hands the game to the debug build', async () => {
    const { config } = await boot('?debug=1');
    const f = fakeGame();
    config.callbacks.preBoot(f.game);
    config.callbacks.postBoot(f.game);
    expect(h.debug.preBoot).toHaveBeenCalledWith(f.game);
    expect(h.debug.postBoot).toHaveBeenCalledWith(f.game, expect.anything());
    for (const key of ['Home', 'Results']) {
      h.setLocale.mockClear();
      f.sceneEvents.get(key)!.emit('start');
      expect(h.setLocale).toHaveBeenCalledTimes(1);
    }
  });
});
