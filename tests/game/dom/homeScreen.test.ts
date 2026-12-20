// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { setActiveSkin } from '../../../src/game/art/skins';
import { createHomeScreen } from '../../../src/game/dom/screens/homeScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

function mountHome(opts: { debug?: boolean; debugLevel?: number | null; checkpoints?: number[]; coins?: number; marbleUnlocked?: boolean; marbles?: number } = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 1, now: () => 0 });
  if (opts.coins) { for (let i = 0; i < Math.ceil(opts.coins / 500); i++) session.debugAddCoins(); }
  if (opts.checkpoints?.length) {
    const orig = session.homeModel.bind(session);
    session.homeModel = () => ({ ...orig(), checkpoints: opts.checkpoints!, defaultStart: Math.max(...opts.checkpoints!) });
  }
  const home = session.homeModel.bind(session);
  session.homeModel = () => ({ ...home(), marbleUnlocked: opts.marbleUnlocked ?? false, marbles: opts.marbles ?? 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const startRun = vi.fn();
  const goCharacters = vi.fn();
  const goSettings = vi.fn();
  const goMarble = vi.fn();
  const onInstallSummarize = vi.fn();
  const clock = new FakeClock();
  const bridge: UiBridge = {
    session, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    open: () => Symbol('x'), close: () => true, startRun, playAgain: vi.fn(),
    goSettings, goCharacters, goLoadout: vi.fn(), goMarble, goHome: vi.fn(),
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(),
    pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
  };
  const screen = createHomeScreen({
    debugLevel: () => opts.debugLevel ?? null,
    exportLog: async () => {},
    onInstallSummarize,
  });
  const cleanup = screen(root, { bridge, debug: opts.debug === true, clock }) || (() => {});
  return { root, startRun, goCharacters, goSettings, goMarble, synth, onInstallSummarize, clock, cleanup };
}

describe('D4-P3-R2 Simplified Home DOM screen', () => {
  afterEach(() => setActiveSkin('snake'));

  it('MEC-009-R6 debug Home exposes the Marble button and navigates with tap feedback', () => {
    const { root, goMarble, synth, cleanup } = mountHome({ debug: true });
    try {
      const button = root.querySelector<HTMLButtonElement>('[data-qa="home-marble"]');
      expect(button).not.toBeNull();
      expect(button?.getAttribute('aria-label')).toBe('Marble machine, 0 marbles');
      button!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(synth.play).toHaveBeenCalledWith('uiTap');
      expect(goMarble).toHaveBeenCalledTimes(1);
    } finally {
      cleanup();
      root.remove();
    }
  });

  it('MEC-009-R6 Home hides the Marble button outside debug mode', () => {
    const { root, cleanup } = mountHome({ debug: false });
    try {
      expect(root.querySelector('[data-qa="home-marble"]')).toBeNull();
    } finally {
      cleanup();
      root.remove();
    }
  });

  it('D4-P3-R2 shows wordmark, equipped hero and PLAY only; no bubble, mango, status pill or removed controls', () => {
    setActiveSkin('capy');
    const { root, clock, cleanup } = mountHome();
    expect(root.querySelector('[data-qa="hero-capy"]')).not.toBeNull();
    expect(root.querySelector('[data-qa="home-play"]')).not.toBeNull();
    // RENAME-R4 the Home logo is the shared "Mango & Snake" logo image (same as the loading screen), not the old SVG wordmark.
    const logo = root.querySelector<HTMLImageElement>('[data-qa="home-logo"]')!;
    expect([logo.getAttribute('src'), logo.getAttribute('alt')]).toEqual(['/loading/logo.png', 'Mango & Snake']);
    expect(root.querySelector('.d4-mystic-wordmark-svg')).toBeNull();
    for (const removed of ['home-bubble', 'home-mango', 'home-status', 'home-prev', 'home-next', 'home-l1', 'home-loadout', 'home-best']) {
      expect(root.querySelector(`[data-qa="${removed}"]`)).toBeNull();
    }
    clock.advance(100);
    const img = root.querySelector<HTMLImageElement>('.d4-hero-img')!;
    expect(img.getAttribute('src')).toBe('/skins/capy/portrait.webp');
    cleanup();
    root.remove();
    expect(clock.pending()).toBe(0);
  });

  it('D4-P3-R2 PLAY uses highest checkpoint or debug level; Characters dot reflects affordability', () => {
    const { root, startRun, goCharacters, goSettings, cleanup } = mountHome({ checkpoints: [5, 10], coins: 500 });
    expect(root.querySelector('[data-qa="home-chars-dot"]')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('[data-qa="home-play"]')?.click();
    expect(startRun).toHaveBeenCalledWith(10, false);
    root.querySelector<HTMLButtonElement>('[data-qa="home-characters"]')?.click();
    expect(goCharacters).toHaveBeenCalledTimes(1);
    root.querySelector<HTMLButtonElement>('[data-qa="home-settings"]')?.click();
    expect(goSettings).toHaveBeenCalledTimes(1);
    cleanup();
    root.remove();
  });

  it('D4-P3-R3 Enter/Space starts run only when focus is not on a button; debug export & summarize only in debug', () => {
    const { root, startRun, onInstallSummarize, cleanup } = mountHome({ debug: true, debugLevel: 12 });
    expect(onInstallSummarize).toHaveBeenCalledTimes(1);
    expect(root.querySelector('[data-qa="home-export"]')).not.toBeNull();

    const settingsBtn = root.querySelector<HTMLButtonElement>('[data-qa="home-settings"]')!;
    settingsBtn.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(startRun).not.toHaveBeenCalled();

    settingsBtn.blur();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(startRun).toHaveBeenCalledWith(12, true);

    cleanup();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    expect(startRun).toHaveBeenCalledTimes(1);
    root.remove();
  });
});


it.each([[0, '0', true], [12, '12', false], [99, '99', false], [100, '99+', false]] as const)(
  'MEC-009-R6 unlocked Home count %i has badge %s with hidden=%s and opens Marble', (marbles, text, hidden) => {
    const { root, goMarble, synth, cleanup } = mountHome({ marbleUnlocked: true, marbles });
    try {
      const button = root.querySelector<HTMLButtonElement>('[data-qa="home-marble"]')!;
      expect(button).not.toBeNull();
      expect(button.getAttribute('aria-label')).toBe(`Marble machine, ${marbles} marbles`);
      const badge = button.querySelector<HTMLElement>('[data-qa="home-marble-badge"]')!;
      expect(badge.textContent).toBe(text);
      expect(badge.hidden).toBe(hidden);
      button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(goMarble).toHaveBeenCalledTimes(1);
      expect(synth.play).toHaveBeenCalledWith('uiTap');
    } finally { cleanup(); root.remove(); }
  },
);
