// Contract of the Phaser side of the UI port that the planned split (docs/design/code-architecture) must keep.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SKIN_RIG_LOADER_KEY } from '../../../src/game/art/skinRigLoader';
import { setDisplaySettings } from '../../../src/game/render/palette';
import { META_BG_READY_EVENT } from '../../../src/game/scenes/MetaBgScene';
import { bridgeOf, createPhaserPort } from '../../../src/game/scenes/phaserPort';
import { defaultSettings, memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { loadBalance } from '../../support/balance';
import { Signals } from '../../support/scene';

const h = vi.hoisted(() => ({ goTo: vi.fn(), setScreen: vi.fn(), setVolumes: vi.fn(), bridge: vi.fn((deps: unknown) => ({ deps })) }));
vi.mock('phaser', async () => (await import('../../support/sceneFakes')).phaserStub());
vi.mock('../../../src/game/motion', () => ({ goTo: h.goTo }));
vi.mock('../../../src/game/audio/engine', () => ({ getAudioEngine: () => ({ setScreen: h.setScreen, setVolumes: h.setVolumes }) }));
vi.mock('../../../src/game/audio/synth', () => ({ createSynth: () => ({ setOn() {} }) }));
vi.mock('../../../src/game/dom/bridge', () => ({ createUiBridge: h.bridge }));

afterEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals(); setDisplaySettings(null); });

function fakeGame() {
  const events = new Signals(), wake = vi.fn(), launch = vi.fn(), startRun = vi.fn();
  const registry = new Map<string, unknown>([['session', { startRun }]]);
  const home = { scene: { key: 'Home', launch }, registry: { get: (k: string) => registry.get(k) } };
  const meta = { setHeroSlot: vi.fn(() => true), setLogoSlot: vi.fn(), playHeroAnim: vi.fn(), tapLogo: vi.fn(), setHeroContext: vi.fn() };
  let metaUp = false;
  const game = {
    events, loop: { wake }, registry: { get: (k: string) => registry.get(k) },
    scene: { getScenes: () => [{ scene: { key: 'MetaBg' } }, home], getScene: (k: string) => (k === 'MetaBg' && metaUp ? meta : null) },
  };
  return { port: createPhaserPort(game as never), game, home, meta, events, wake, launch, startRun, registry,
    bootMeta: () => { metaUp = true; events.emit(META_BG_READY_EVENT); } };
}

describe('PhaserPort contract', () => {
  it('AUD-R5 MOT-2-R11 each scene entry selects its music and direction; Game starts the run, then Game and Hud', () => {
    const f = fakeGame();
    f.port.startScene('Game', { level: 4, source: 'results', unranked: true });
    expect(f.wake).toHaveBeenCalled(); // uiHost may have slept the loop
    expect(f.startRun).toHaveBeenCalledWith(4, 'results', true);
    expect(h.setScreen.mock.calls).toEqual([['loading']]); // AUD-R20 its music rises with the countdown
    expect(h.goTo.mock.calls[0]!.slice(0, 4)).toEqual([f.home, 'Game', undefined, 'start']);
    (h.goTo.mock.calls[0]![4] as { after(): void }).after();
    expect(f.launch).toHaveBeenCalledWith('Hud');
    h.goTo.mockClear(); h.setScreen.mockClear();
    f.port.startScene('Home');
    f.port.startScene('Results', { x: 1 });
    expect(h.setScreen.mock.calls).toEqual([['menu']]); // Results picks its own track when it mounts
    f.port.startScene('Marble');
    expect(h.setScreen).toHaveBeenLastCalledWith('marble'); // AUD-R16
    expect(h.goTo.mock.calls.map(c => [c[1], c[2], c[3]])).toEqual([['Home', undefined, 'back'], ['Results', { x: 1 }, 'forward'], ['Marble', undefined, 'forward']]);
  });

  it('META-BG-R2 LOGO-R4 hero and logo slots set before the background exists are replayed when it is ready', () => {
    const f = fakeGame();
    const hero = { skin: 'snake', readRect: () => ({ left: 0, top: 0, width: 1, height: 1 }) };
    const logo = { readRect: hero.readRect };
    expect(f.port.metaHero!.setSlot(hero)).toBe(false);
    f.port.metaLogo!.setSlot(logo);
    f.bootMeta();
    expect(f.meta.setHeroSlot.mock.calls).toEqual([[hero]]);
    expect(f.meta.setLogoSlot.mock.calls).toEqual([[logo]]);
    f.port.metaHero!.play('poke', { loop: false });
    f.port.metaHero!.setContext!('reveal');
    f.port.metaLogo!.tap!();
    expect(f.meta.playHeroAnim).toHaveBeenCalledWith('poke', { loop: false });
    expect(f.meta.setHeroContext).toHaveBeenCalledWith('reveal');
    expect(f.meta.tapLogo).toHaveBeenCalledTimes(1);
    const closed = vi.fn();
    f.events.on('settings-closed', closed);
    f.port.emit!('settings-closed');
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('SKA-R9 SKA-R13 loading a skin wakes a slept loop, and Reduce Motion loads nothing', () => {
    const f = fakeGame(), request = vi.fn(() => true);
    f.registry.set(SKIN_RIG_LOADER_KEY, { request });
    const media = { matches: false, addEventListener() {}, removeEventListener() {} };
    vi.stubGlobal('window', { matchMedia: () => media });
    setDisplaySettings({ ...defaultSettings(), reducedMotion: true });
    f.port.metaHero!.load!('ginger');
    expect([request.mock.calls.length, f.wake.mock.calls.length]).toEqual([0, 0]);
    setDisplaySettings({ ...defaultSettings(), reducedMotion: false });
    f.port.metaHero!.load!('ginger');
    expect(request).toHaveBeenCalledWith('ginger');
    expect(f.wake).toHaveBeenCalledTimes(1);
  });

  it('D4-P3-R3 AUD-R12 bridgeOf builds one bridge per game, with the saved volumes and every screen', () => {
    const balance = loadBalance();
    const session = createSession({ balance, store: memoryStore(), newSeed: () => 7, today: () => 20_000, now: () => 0 });
    const registry = new Map<string, unknown>([['session', session], ['balance', balance]]);
    const scene = { registry: { get: (k: string) => registry.get(k), set: (k: string, v: unknown) => { registry.set(k, v); } }, game: fakeGame().game as never };
    expect(bridgeOf(scene)).toBeNull(); // no UI host yet
    registry.set('uiHost', {});
    const bridge = bridgeOf(scene);
    expect(bridgeOf(scene)).toBe(bridge);
    expect(h.bridge).toHaveBeenCalledTimes(1);
    expect(h.setVolumes).toHaveBeenCalledWith(session.save().settings.musicVolume, session.save().settings.sfxVolume);
    const deps = h.bridge.mock.calls[0]![0] as { screens: object };
    expect(Object.keys(deps.screens).sort()).toEqual(['characters', 'home', 'loadout', 'marble', 'results', 'settings']);
  });
});
