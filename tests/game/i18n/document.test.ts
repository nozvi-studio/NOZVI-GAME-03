// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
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

it('I18N-R6 boot applies saved locale and Home/Results starts apply deferred choices before rendering', async () => {
  let savedLanguage: string | null = 'vi';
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
  const scenes = ['ArtPreview', 'Boot', 'Game', 'Home', 'Hud', 'Loadout', 'Marble', 'Results', 'Settings', 'Characters'];
  for (const name of scenes) vi.doMock(`../../../src/game/scenes/${name}Scene`, () => ({ [`${name}Scene`]: class {} }));
  vi.doMock('../../../src/game/scenes/MetaBgScene', () => ({ MetaBgScene: class {}, META_BG_KEY: 'MetaBg', META_BG_READY_EVENT: 'ready', META_BG_FAILED_EVENT: 'failed' }));
  vi.doMock('../../../src/game/vendor/rigby2d/rigby2d-phaser-0.5.1.mjs', () => ({ rigbyPhaser: () => ({ RigbyPlugin: class {} }) }));
  vi.doMock('../../../src/game/audio/synth', () => ({ installAudioUnlock: vi.fn() }));
  vi.doMock('../../../src/game/viewport', () => ({ initViewport: vi.fn(), setBandLock: vi.fn() }));
  vi.doMock('../../../src/game/dom/stageSync', () => ({ startStageSync: vi.fn() }));
  vi.doMock('../../../src/game/dom/uiHost', () => ({ createUiHost: vi.fn() }));
  vi.doMock('../../../src/game/platform/localStore', () => ({ localStore: () => ({}) }));
  vi.doMock('../../../src/meta', () => ({ load: () => ({ settings: { language: savedLanguage } }), recordError: vi.fn() }));
  try {
    await import('../../../src/game/main');
    expect(activeLocale).toBe('vi');
    expect(document.documentElement.lang).toBe('vi');
    expect([...handlers.keys()]).toEqual(['Home', 'Results']);
    savedLanguage = 'ja';
    expect(activeLocale).toBe('vi'); // saving during the run leaves its language alone
    handlers.get('Results')!();
    expect(activeLocale).toBe('ja');
    expect(document.documentElement.lang).toBe('ja');
    savedLanguage = null;
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['ko-KR']);
    handlers.get('Home')!();
    expect(activeLocale).toBe('ko');
    expect(document.documentElement.lang).toBe('ko');
  } finally { vi.restoreAllMocks(); }
});
