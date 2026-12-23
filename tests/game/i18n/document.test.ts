// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { defaultSave, load, memoryStore, save, SAVE_KEY, SAVE_VERSION } from '../../../src/meta';
import { loadBalance } from '../../support/balance';
import { activeLocale, setLocale, t } from '../../../src/game/i18n';

afterEach(() => { history.replaceState(null, '', '/'); setLocale('en'); document.documentElement.lang = 'en'; });

it('I18N-R6 runtime selection leaves html lang to the browser callers', () => {
  document.documentElement.lang = 'en';
  setLocale('zh-Hans');
  expect(activeLocale).toBe('zh-Hans');
  expect(document.documentElement.lang).toBe('en');
  expect(t('settings.title')).not.toBe('Settings');
});

it('I18N-R7 runtime ignores location and requires an explicit debug query', () => {
  history.replaceState(null, '', '/?debug=1&lang=xx');
  setLocale('xx');
  expect(activeLocale).toBe('en');
  setLocale('xx', location.search);
  expect(activeLocale).toBe('xx');
  expect(t('settings.title')).toMatch(/^\[/);
});

it.each([null, undefined, 'invalid', 'en'])('I18N-R5 I18N-R6 boot persists %s as explicit locale without losing progress and defers run choices', async (language) => {
  vi.resetModules();
  const store = memoryStore();
  const balance = loadBalance();
  const rules = { skillIds: balance.loadout.order, maxLevel: balance.level.maxLevel, carryMax: balance.checkpoints.carryMax, skins: balance.skins };
  const data = { ...defaultSave(), bestLevel: 8, coins: 123, marbles: 17, settings: { ...defaultSave().settings, language } };
  store.set(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, data }));
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['vi-VN']);
  const expected = language === 'en' ? 'en' : 'vi';
  const handlers = new Map<string, () => void>();
  const game = {
    scene: { getScene: (key: string) => ({ events: { on: (event: string, callback: () => void) => {
      expect(event).toBe('start'); handlers.set(key, callback);
    } } }) },
  };
  vi.doMock('phaser', () => ({ default: {
    AUTO: 0, Scale: { FIT: 0, CENTER_BOTH: 0 }, Scenes: { Events: { START: 'start' } },
    Game: class { constructor(config: { callbacks: { postBoot: (value: typeof game) => void } }) { config.callbacks.postBoot(game); } },
  } }));
  const scenes = ['AssetLoader', 'ArtPreview', 'Boot', 'Game', 'Home', 'Hud', 'Loadout', 'Marble', 'Results', 'Settings', 'Characters', 'RigLoader'];
  for (const name of scenes) vi.doMock(`../../../src/game/scenes/${name}Scene`, () => ({ [`${name}Scene`]: class {} }));
  vi.doMock('../../../src/game/scenes/MetaBgScene', () => ({ MetaBgScene: class {}, META_BG_KEY: 'MetaBg', META_BG_READY_EVENT: 'ready', META_BG_FAILED_EVENT: 'failed' }));
  vi.doMock('../../../src/game/vendor/rigby2d/rigby2d-phaser-0.5.1.mjs', () => ({ rigbyPhaser: () => ({ RigbyPlugin: class {} }) }));
  vi.doMock('../../../src/game/audio/synth', () => ({ installAudioUnlock: vi.fn() }));
  vi.doMock('../../../src/game/viewport', () => ({ initViewport: vi.fn(), setBandLock: vi.fn() }));
  vi.doMock('../../../src/game/dom/stageSync', () => ({ startStageSync: vi.fn() }));
  vi.doMock('../../../src/game/dom/uiHost', () => ({ createUiHost: vi.fn() }));
  vi.doMock('../../../src/game/platform/localStore', () => ({ localStore: () => store }));
  try {
    await import('../../../src/game/main');
    const runtime = await import('../../../src/game/i18n');
    expect(runtime.activeLocale).toBe(expected);
    expect(load(store, rules)).toMatchObject({ bestLevel: 8, coins: 123, marbles: 17, settings: { language: expected } });
    expect(document.documentElement.lang).toBe(expected);
    expect([...handlers.keys()]).toEqual(['Home', 'Results']);
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-DE']);
    handlers.get('Home')!();
    expect(runtime.activeLocale).toBe(expected);
    save(store, { ...load(store, rules), settings: { ...load(store, rules).settings, language: 'ja' } });
    expect(runtime.activeLocale).toBe(expected); // saving during the run leaves its language alone
    handlers.get('Results')!();
    expect(runtime.activeLocale).toBe('ja');
    expect(document.documentElement.lang).toBe('ja');
  } finally { vi.restoreAllMocks(); }
});
