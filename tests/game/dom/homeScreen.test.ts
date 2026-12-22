// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { setActiveSkin } from '../../../src/game/art/skins';
import { createHomeScreen } from '../../../src/game/dom/screens/homeScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { grantCoins } from '../../support/grantCoins';
import { FakeClock } from './fakeClock';

const stores = new WeakMap<object, ReturnType<typeof memoryStore>>();
const grant = (session: Parameters<typeof grantCoins>[0]): void => grantCoins(session, stores.get(session)!);

function mountHome(opts: { debug?: boolean; debugLevel?: number | null; checkpoints?: number[]; coins?: number; marbleUnlocked?: boolean; marbles?: number; metaLogo?: UiBridge['metaLogo'] } = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const store = memoryStore();
  const session = createSession({ balance, store, newSeed: () => 1, now: () => 0 });
  stores.set(session, store);
  if (opts.coins) { for (let i = 0; i < Math.ceil(opts.coins / 500); i++) grant(session); }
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
  const setNavPlay = vi.fn();
  const clock = new FakeClock();
  const bridge: UiBridge = {
    session, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    open: () => Symbol('x'), close: () => true, startRun, playAgain: vi.fn(),
    goSettings, goCharacters, goLoadout: vi.fn(), goMarble, goHome: vi.fn(),
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(),
    pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
    setNavPlay,
    ...(opts.metaLogo ? { metaLogo: opts.metaLogo } : {}),
  };
  const screen = createHomeScreen({
    debugLevel: () => opts.debugLevel ?? null,
    exportLog: async () => {},
    onInstallSummarize,
  });
  const cleanup = screen(root, { bridge, debug: opts.debug === true, clock }) || (() => {});
  return { root, startRun, goCharacters, goSettings, goMarble, synth, onInstallSummarize, setNavPlay, clock, cleanup };
}

describe('D4-P3-R2 Simplified Home DOM screen', () => {
  afterEach(() => setActiveSkin('snake'));

  it('LOGO-R4 / LOGO-R7 / LOGO-R9 Home binds the logo slot on mount, forwards a click as a tap and clears the slot on unmount', () => {
    const setSlot = vi.fn();
    const tap = vi.fn();
    const { root, cleanup } = mountHome({ metaLogo: { setSlot, tap } });
    const slotEl = root.querySelector<HTMLElement>('[data-qa="home-logo-slot"]')!;
    expect(setSlot).toHaveBeenCalledTimes(1);
    const bound = setSlot.mock.calls[0]![0] as { readRect(): unknown };
    expect(typeof bound.readRect).toBe('function');
    slotEl.getBoundingClientRect = () => ({ left: 5, top: 6, width: 250, height: 125 }) as DOMRect;
    expect(bound.readRect()).toMatchObject({ left: 5, width: 250 });
    expect(tap).not.toHaveBeenCalled();
    slotEl.click();
    expect(tap).toHaveBeenCalledTimes(1);
    cleanup();
    expect(setSlot).toHaveBeenLastCalledWith(null);
    root.remove();
  });

  it('D4-P3-R2 shows wordmark, equipped hero and PLAY only; no bubble, mango, status pill or removed controls', () => {
    setActiveSkin('capy');
    const { root, clock, cleanup } = mountHome();
    expect(root.querySelector('[data-qa="hero-capy"]')).not.toBeNull();
    expect(root.querySelector('[data-qa="home-play"]')).toBeNull(); // NAV-R4
    // RENAME-R4 the Home logo is the shared "Mango & Snake" logo image (same as the loading screen), not the old SVG wordmark.
    const logo = root.querySelector<HTMLImageElement>('[data-qa="home-logo"]')!;
    expect([logo.getAttribute('src'), logo.getAttribute('alt'), logo.getAttribute('aria-hidden')]).toEqual(['/ui/logo/logo.webp', '', 'true']);
    const slotA = logo.parentElement!;
    expect([slotA.getAttribute('role'), slotA.getAttribute('aria-label')]).toEqual(['img', 'Mango & Snake']); // LOGO-R7
    expect(logo.parentElement?.getAttribute('data-qa')).toBe('home-logo-slot'); // LOGO-R3 stable 2:1 slot around the image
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

  it('NAV-R4 Home has no top-right buttons and no PLAY bar; they live in the dock', () => {
    const { root, cleanup } = mountHome({ checkpoints: [5, 10], coins: 500, marbleUnlocked: true, marbles: 4 });
    for (const qa of ['home-characters', 'home-settings', 'home-marble', 'home-play', 'home-chars-dot', 'home-marble-badge']) {
      expect(root.querySelector(`[data-qa="${qa}"]`), qa).toBeNull();
    }
    expect(root.querySelector('[data-qa="hero-snake"]')).not.toBeNull();
    cleanup();
    root.remove();
  });

  it('NAV-R2 Home registers its PLAY action for the dock centre coin (highest checkpoint) and clears it on cleanup', () => {
    const { root, startRun, setNavPlay, cleanup } = mountHome({ checkpoints: [5, 10] });
    const fn = setNavPlay.mock.calls[0]![0] as () => void;
    fn();
    expect(startRun).toHaveBeenCalledWith(10, false);
    cleanup();
    expect(setNavPlay).toHaveBeenLastCalledWith(null);
    root.remove();
  });

  it('D4-P3-R3 NAV-R4 Enter/Space starts a run only when focus is not on a button; the debug export button stays in debug', () => {
    const { root, startRun, onInstallSummarize, cleanup } = mountHome({ debug: true, debugLevel: 12 });
    expect(onInstallSummarize).toHaveBeenCalledTimes(1);
    const exportBtn = root.querySelector<HTMLButtonElement>('[data-qa="home-export"]')!;
    expect(exportBtn).not.toBeNull();
    exportBtn.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(startRun).not.toHaveBeenCalled();
    exportBtn.blur();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(startRun).toHaveBeenCalledWith(12, true);
    cleanup();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    expect(startRun).toHaveBeenCalledTimes(1);
    root.remove();
  });
});
