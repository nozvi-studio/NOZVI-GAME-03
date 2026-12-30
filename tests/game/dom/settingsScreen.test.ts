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
import { APP_INFO } from '../../../src/game/config/appInfo';

// META3-R22 open the custom language picker and click one option.
const pick = (root: HTMLElement, id: string): void => {
  root.querySelector<HTMLButtonElement>('[data-qa="settings-language"]')!.click();
  root.querySelector<HTMLElement>(`[role="option"][data-value="${id}"]`)!.click();
};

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
  const session = createSession({ balance, store, newSeed: () => 1, today: () => 20_000, now: () => 0 });
  session.updateSettings({ language: 'en' });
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
  const cleanup = settingsScreen(root, { bridge, clock, params }) || (() => {});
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
      const select = root.querySelector<HTMLButtonElement>('button[data-qa="settings-language"]')!;
      expect(select).not.toBeNull();
      expect(select.textContent).toContain('English');
      expect(root.querySelector('#settings-language-after-run')).toBeNull();
      expect(document.getElementById(select.getAttribute('aria-labelledby')!.split(' ')[0])?.textContent).toBe('Language');
      select.click();
      expect([...root.querySelectorAll('[data-qa="settings-group-general"] [role="option"]')].map(option => option.textContent!.trim())).toEqual([
        'English', 'Español', 'Português', 'Français', 'Deutsch',
        '日本語', '한국어', '简体中文', 'Bahasa Indonesia', 'Tiếng Việt',
      ]);
      expect(select.closest('[data-qa="settings-group-general"]')?.previousElementSibling?.querySelector('input[data-qa="settings-sfxVolume"]')?.id).toBe('settings-sfxVolume'); // META3-R13 AUDIO group precedes GENERAL
      root.querySelector<HTMLElement>('[role="option"][data-value="vi"]')!.click();
      expect(session.save().settings.language).toBe('vi');
      expect(load(store).settings.language).toBe('vi');
      expect(activeLocale).toBe('vi');
      expect(document.documentElement.lang).toBe('vi');
      expect(root.querySelector('[data-qa="settings-title"]')?.textContent).toBe('Cài đặt');
      const rerendered = root.querySelector<HTMLButtonElement>('button[data-qa="settings-language"]')!;
      expect(rerendered.textContent).toContain('Tiếng Việt');
      catalogue['settings.title'] = oldTitle;

    } finally {
      catalogue['settings.title'] = oldTitle;
      cleanup(); root.remove();
    }
    expect(clock.pending()).toBe(0);
  });
  it('I18N-R6 overlay shows the after-run hint and saves language immediately without changing run text or html lang', () => {
    const onClosed = vi.fn();
    const { root, store, cleanup } = mountSettings({ overlay: true, onClosed });
    const select = root.querySelector<HTMLButtonElement>('#settings-language')!;
    expect(root.querySelector('#settings-language-after-run')?.textContent).toBe('Applies after this run');
    expect(select.getAttribute('aria-describedby')).toBe('settings-language-after-run');
    for (const value of ['vi', 'ja']) {
      pick(root, value);
      expect(load(store).settings.language).toBe(value);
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
  it('META3-R21 legal links open Privacy and Terms in a new tab (tab only)', () => {
    const { root, cleanup } = mountSettings({ overlay: false });
    const priv = root.querySelector<HTMLAnchorElement>('a[data-qa="settings-privacy"]')!;
    const terms = root.querySelector<HTMLAnchorElement>('a[data-qa="settings-terms"]')!;
    expect(priv.getAttribute('href')).toBe(APP_INFO.privacyUrl);
    expect(terms.getAttribute('href')).toBe(APP_INFO.termsUrl);
    for (const a of [priv, terms]) { expect(a.target).toBe('_blank'); expect(a.rel).toContain('noopener'); }
    expect(priv.textContent).toContain(t('settings.privacy'));
    expect(terms.textContent).toContain(t('settings.terms'));
    cleanup(); root.remove();
    const o = mountSettings({ overlay: true });
    expect(o.root.querySelector('[data-qa="settings-privacy"]')).toBeNull();
    expect(o.root.querySelector('[data-qa="settings-terms"]')).toBeNull();
    o.cleanup(); o.root.remove();
  });
  it('AUD-R13 D4-P4-R2 full screen renders 5 switches, persists toggles immediately, syncs reducedMotion and has no Back button (NAV-R9)', () => {
    // NAV-R9 the full screen has no Back; the dock is the way out
    const { root, syncReducedMotion, clock, cleanup } = mountSettings({ returnTo: 'Home' });
    expect(root.querySelector('[data-qa="settings-title"]')?.textContent).toBe('Settings');
    const switches = root.querySelectorAll('[role="switch"]');
    expect(switches.length).toBe(5);

    root.querySelector<HTMLButtonElement>('[data-qa="settings-reducedMotion"]')?.click();
    expect(syncReducedMotion).toHaveBeenCalledTimes(1);

    expect(root.querySelector('[data-qa="settings-back"]')).toBeNull();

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

describe('META3 grouped Settings tab', () => {
  it('META3-R13 renders four groups in order with titles; clicking Show Hints saves false', () => {
    const { root, session, cleanup } = mountSettings();
    const groups = [...root.querySelectorAll<HTMLElement>('[data-qa^="settings-group-"]')];
    expect(groups.map(g => g.getAttribute('data-qa'))).toEqual(['settings-group-audio', 'settings-group-general', 'settings-group-gameplay', 'settings-group-about']);
    groups.forEach((g, i) => expect(g.querySelector('.d4-settings-group-title')?.textContent).toBe(t(`settings.group.${['audio', 'general', 'gameplay', 'about'][i]}`)));
    const gameplay = groups[2];
    const sw = gameplay.querySelector<HTMLElement>('[data-qa="settings-showHints"]')!;
    expect(sw).not.toBeNull();
    expect(session.save().settings.showHints).toBe(true);
    sw.click();
    expect(session.save().settings.showHints).toBe(false);
    cleanup(); root.remove();
  });

  it('ECO-R18 the switch of the daily gift is saved; it has an icon of its own and is not in the Pause sheet', () => {
    const { root, store, cleanup } = mountSettings();
    const sw = root.querySelector<HTMLElement>('[data-qa="settings-group-gameplay"] [data-qa="settings-dailyGift"]')!;
    expect([sw.getAttribute('role'), sw.getAttribute('aria-label'), sw.getAttribute('aria-checked')]).toEqual(['switch', 'Daily gift', 'true']);
    expect(root.querySelector('[data-qa="settings-row-dailyGift"] svg')).not.toBeNull();
    sw.click();
    expect(load(store).settings.dailyGift).toBe(false);
    expect(sw.getAttribute('aria-checked')).toBe('false');
    cleanup(); root.remove();
    const pause = mountSettings({ overlay: true });
    expect(pause.root.querySelector('[data-qa="settings-dailyGift"]')).toBeNull();
    expect(pause.root.querySelectorAll('[role="switch"]').length).toBe(4);
    pause.cleanup(); pause.root.remove();
  });

  it('META3-R16 Contact link is a mailto anchor and the version line is localized', () => {
    const { root, cleanup } = mountSettings();
    const a = root.querySelector<HTMLAnchorElement>('[data-qa="settings-contact"]')!;
    expect(a.tagName).toBe('A');
    expect(a.getAttribute('href')).toBe(`mailto:${APP_INFO.supportEmail}`);
    expect(root.querySelector('[data-qa="settings-version"]')?.textContent).toBe(t('settings.version', { v: APP_INFO.version }));
    cleanup(); root.remove();
  });

  it('META3-R17 overlay keeps the flat list with Show Hints and no groups or contact', () => {
    const { root, session, cleanup } = mountSettings({ overlay: true });
    expect(root.querySelector('[data-qa^="settings-group-"]')).toBeNull();
    expect(root.querySelector('[data-qa="settings-contact"]')).toBeNull();
    root.querySelector<HTMLElement>('[data-qa="settings-showHints"]')!.click();
    expect(session.save().settings.showHints).toBe(false);
    cleanup(); root.remove();
  });

  it('META3-R13 the tab card drops the old outlined card class and About has its own icon', () => {
    const { root, cleanup } = mountSettings();
    expect(root.querySelector('.d4-settings-card')?.classList.contains('d4-card')).toBe(false);
    expect(root.querySelectorAll('#ms-hint-bulb').length).toBe(1); // only the Show Hints row owns the bulb
    cleanup(); root.remove();
  });

  it('META3-R13 each group header carries its own single-colour white glyph; every row has a leading icon; Contact Us has an envelope', () => {
    const { root, cleanup } = mountSettings();
    const heads = ['audio', 'general', 'gameplay', 'about'].map(g => root.querySelector(`[data-qa="settings-group-${g}"] .d4-settings-group-icon`)!.innerHTML);
    expect(new Set(heads).size).toBe(4);
    for (const h of heads) { expect(h).toContain('d4-group-glyph'); expect(h).toContain('stroke="#fff"'); expect(h).not.toContain('Gradient'); }
    expect(root.querySelectorAll('[data-qa^="settings-group-"] .d4-settings-volume > .d4-settings-icon').length).toBe(2);
    expect(root.querySelector('.d4-settings-language > .d4-settings-icon')).not.toBeNull();
    expect(root.querySelector('[data-qa="settings-contact"] .d4-contact-glyph')).not.toBeNull();
    cleanup(); root.remove();
  });

  it('META3-R14 the tab scroll container hides its scrollbar', () => {
    const { root, cleanup } = mountSettings();
    expect(root.querySelector('.d4-settings-card')?.classList.contains('d4-settings-noscroll')).toBe(true);
    cleanup(); root.remove();
  });
});
