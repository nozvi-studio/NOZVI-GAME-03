// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { load, memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { settingsScreen } from '../../../src/game/dom/screens/settingsScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';
import { activeLocale, LOCALES, setLocale } from '../../../src/game/i18n';

beforeEach(() => { setLocale('en'); document.documentElement.lang = 'en'; });
afterEach(() => { setLocale('en'); vi.restoreAllMocks(); });

const { dispatch, setVolumes } = vi.hoisted(() => ({ dispatch: vi.fn(), setVolumes: vi.fn() }));
vi.mock('../../../src/game/audio/engine', () => ({ getAudioEngine: () => ({ dispatch, setVolumes }) }));

function mountSettings(params?: Record<string, unknown>) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  dispatch.mockClear(); setVolumes.mockClear();
  const store = memoryStore();
  const session = createSession({ balance, store, newSeed: () => 1, now: () => 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const goHome = vi.fn();
  const syncReducedMotion = vi.fn();
  const clock = new FakeClock();
  const bridge: UiBridge = {
    session, balance, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goMarble: vi.fn(), goHome,
    openSettingsOverlay: vi.fn(), syncReducedMotion,
    pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
  };
  const cleanup = settingsScreen(root, { bridge, debug: false, clock, params }) || (() => {});
  return { root, store, session, synth, goHome, syncReducedMotion, clock, cleanup };
}

describe('D4-P4-R2 Settings DOM screen', () => {
  it('I18N-R6 I18N-R10 standalone Language change saves and re-renders text', () => {
    const overlay = false;
    const { root, store, session, clock, cleanup } = mountSettings({ overlay });
    const catalogue = LOCALES.find(locale => locale.id === 'vi')!.catalogue;
    const oldTitle = catalogue['settings.title'];
    // A translation fixture makes re-render observable while I1 ships English stubs.
    catalogue['settings.title'] = 'Cài đặt';
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt-BR']);
    try {
      const select = root.querySelector<HTMLSelectElement>('select[data-qa="settings-language"]')!;
      expect(select).not.toBeNull();
      expect(select.value).toBe('');
      expect(select.labels?.[0]?.textContent).toBe('Language');
      expect([...select.options].map(option => option.textContent)).toEqual([
        'Auto (device)', 'English', 'Español', 'Português', 'Français', 'Deutsch',
        '日本語', '한국어', '简体中文', 'Bahasa Indonesia', 'Tiếng Việt',
      ]);
      expect(select.closest('.d4-settings-row')?.previousElementSibling?.querySelector('input')?.id).toBe('settings-sfxVolume');
      select.value = 'vi';
      select.dispatchEvent(new Event('change', { bubbles: true }));
      expect(session.save().settings.language).toBe('vi');
      expect(load(store).settings.language).toBe('vi');
      expect(activeLocale).toBe('vi');
      expect(document.documentElement.lang).toBe('vi');
      expect(root.querySelector('[data-qa="settings-title"]')?.textContent).toBe('Cài đặt');
      const rerendered = root.querySelector<HTMLSelectElement>('select[data-qa="settings-language"]')!;
      expect(rerendered.value).toBe('vi');
      catalogue['settings.title'] = oldTitle;
      rerendered.value = '';
      rerendered.dispatchEvent(new Event('change', { bubbles: true }));
      expect(load(store).settings.language).toBeNull();
      expect(activeLocale).toBe('pt');
      expect(root.querySelector('[data-qa="settings-title"]')?.textContent).toBe('Ajustes'); // I18N-R5 Auto follows the device (pt) with the real Portuguese catalogue
    } finally {
      catalogue['settings.title'] = oldTitle;
      cleanup(); root.remove();
    }
    expect(clock.pending()).toBe(0);
  });
  it('I18N-R6 overlay saves language and Auto immediately without changing run text or html lang', () => {
    const onClosed = vi.fn();
    const { root, store, cleanup } = mountSettings({ overlay: true, onClosed });
    const select = root.querySelector<HTMLSelectElement>('#settings-language')!;
    for (const value of ['vi', 'ja', '']) {
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      expect(load(store).settings.language).toBe(value || null);
      expect(activeLocale).toBe('en');
      expect(document.documentElement.lang).toBe('en');
      expect(root.querySelector('[data-qa="settings-title"]')?.textContent).toBe('Settings');
      expect(root.querySelector('#settings-language')).toBe(select);
    }
    root.querySelector<HTMLButtonElement>('[data-qa="settings-back"]')!.click();
    expect(onClosed).toHaveBeenCalledOnce();
    expect(activeLocale).toBe('en');
    cleanup(); root.remove();
  });
  it('AUD-R13 D4-P4-R2 full screen renders 3 switches, persists toggles immediately, syncs reducedMotion and Back goes Home', () => {
    const { root, session, synth, goHome, syncReducedMotion, clock, cleanup } = mountSettings({ returnTo: 'Home' });
    expect(root.querySelector('[data-qa="settings-title"]')?.textContent).toBe('Settings');
    const switches = root.querySelectorAll('[role="switch"]');
    expect(switches.length).toBe(3);

    root.querySelector<HTMLButtonElement>('[data-qa="settings-reducedMotion"]')?.click();
    expect(syncReducedMotion).toHaveBeenCalledTimes(1);

    root.querySelector<HTMLButtonElement>('[data-qa="settings-back"]')?.click();
    expect(goHome).toHaveBeenCalledTimes(1);

    cleanup();
    expect(clock.pending()).toBe(0);
    root.remove();
  });

  it('AUD-R13 D4-P4-R2 overlay mode renders inside a frosted sheet and Back invokes onClosed instead of goHome', () => {
    const onClosed = vi.fn();
    const { root, goHome, cleanup } = mountSettings({ overlay: true, onClosed });
    expect(root.querySelector('[data-qa="settings-sheet"]')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('[data-qa="settings-back"]')?.click();
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(goHome).not.toHaveBeenCalled();
    cleanup();
    root.remove();
  });
});

it('AUD-R13 real slider events save and apply live volume without replacing focused DOM; SFX previews once on release', () => {
  const { root, store, session, synth, cleanup } = mountSettings();
  const music = root.querySelector<HTMLInputElement>('[data-qa="settings-musicVolume"]')!;
  const sfx = root.querySelector<HTMLInputElement>('[data-qa="settings-sfxVolume"]')!;
  expect(music.type).toBe('range');
  expect(music.getAttribute('aria-label')).toBe('Music');
  expect(sfx.getAttribute('aria-label')).toBe('Sound effects');
  expect(music.step).toBe('0.05');
  music.focus();
  for (const value of ['0.4', '0.7', '0']) {
    music.value = value;
    music.dispatchEvent(new Event('input', { bubbles: true }));
    expect(session.save().settings.musicVolume).toBe(Number(value));
    expect(load(store).settings.musicVolume).toBe(Number(value));
    expect(setVolumes).toHaveBeenLastCalledWith(Number(value), 0.95);
    expect(root.querySelector('[data-qa="settings-musicVolume"]')).toBe(music);
    expect(document.activeElement).toBe(music);
  }
  music.value = '0.4';
  music.dispatchEvent(new Event('input', { bubbles: true }));
  expect(music.getAttribute('aria-valuetext')).toBe('40%');
  expect(root.querySelector('[data-qa="settings-musicVolume-percent"]')?.textContent).toBe('40%');
  music.dispatchEvent(new Event('change', { bubbles: true }));
  expect(synth.play).not.toHaveBeenCalled();
  sfx.value = '0.2';
  sfx.dispatchEvent(new Event('input', { bubbles: true }));
  expect(load(store).settings.sfxVolume).toBe(0.2);
  expect(setVolumes).toHaveBeenLastCalledWith(0.4, 0.2);
  expect(synth.play).not.toHaveBeenCalled();
  sfx.dispatchEvent(new Event('change', { bubbles: true }));
  expect(synth.play).toHaveBeenCalledExactlyOnceWith('uiTap');
  expect(root.querySelector('[data-qa="settings-sfxVolume"]')).toBe(sfx);
  cleanup(); root.remove();
});
