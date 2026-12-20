// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { activeSkin, setActiveSkin } from '../../../src/game/art/skins';
import { setCelebrationFx } from '../../../src/game/dom/confetti';
import { charactersScreen } from '../../../src/game/dom/screens/charactersScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

function mountChars(debug = false, extra: Partial<UiBridge> = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 1, now: () => 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const goHome = vi.fn();
  const clock = new FakeClock();
  const bridge: UiBridge = {
    session, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goMarble: vi.fn(), goHome,
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(),
    pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
    ...extra,
  };
  const cleanup = charactersScreen(root, { bridge, debug, clock }) || (() => {});
  return { root, session, synth, goHome, clock, cleanup, balance };
}

describe('NAV-R7 Characters has no Back', () => {
  it('NAV-R7 NAV-R3 no Back button; the dock is refreshed on mount and again after a buy / preview change', () => {
    const refreshNav = vi.fn();
    const { root, session, cleanup } = mountChars(false, { refreshNav });
    expect(root.querySelector('[data-qa="chars-back"]')).toBeNull();
    expect(refreshNav).toHaveBeenCalled();
    const before = refreshNav.mock.calls.length;
    session.debugAddCoins();
    root.querySelector<HTMLButtonElement>('[data-qa="chars-token-pup"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-qa="chars-action"]')?.click();
    expect(refreshNav.mock.calls.length).toBeGreaterThan(before);
    cleanup();
    root.remove();
  });
});

describe('D4-P3-R1 Characters DOM screen', () => {
  afterEach(() => {
    setActiveSkin('snake');
    setCelebrationFx(null);
  });

  it('SKA-R13 rapid taps load only the last focused skin, after previewDebounceMs with no further taps', () => {
    const balance = loadBalance();
    const load = vi.fn();
    const setSlot = vi.fn((_slot: { skin: string } | null) => false);
    const { root, clock, cleanup } = mountChars(false, { balance, metaHero: { setSlot, play: vi.fn(), isLive: () => true, load } });
    const wait = balance.skinAnim.load.previewDebounceMs;
    for (const id of ['ginger', 'pup', 'capy']) {
      root.querySelector<HTMLButtonElement>(`[data-qa="chars-token-${id}"]`)!.click();
      clock.advance(wait - 1);
    }
    expect(load).not.toHaveBeenCalled();
    expect(setSlot.mock.calls.at(-1)![0]).toMatchObject({ skin: 'capy' });   // the slot follows at once (static head until rigReady)
    clock.advance(1);
    expect(load.mock.calls).toEqual([['capy']]);
    cleanup();
    root.remove();
    expect(clock.pending()).toBe(0);
  });

  it('D4-P3-R1 renders header, stage hero, identity, 6 tiles and equipped action', () => {
    const { root, clock, cleanup } = mountChars();
    expect(root.querySelector('[data-qa="chars-title"]')?.textContent).toBe('CHARACTERS');
    expect(root.querySelector('[data-qa="chars-name"]')?.textContent).toBe('Snake'); // RENAME-R3
    expect(root.querySelector('[data-qa="chars-action"]')?.textContent).toContain('Equipped');
    expect(root.querySelector<HTMLButtonElement>('[data-qa="chars-token-soon"]')?.disabled).toBe(true);
    for (const btn of root.querySelectorAll('button')) {
      expect(btn.dataset.qa).toBeTruthy();
    }
    cleanup();
    root.remove();
    expect(clock.pending()).toBe(0);
  });

  it('D4-P3-R1 buy deducts coins, equips, plays unlock, celebrates and bursts confetti', () => {
    const burst = vi.fn(() => () => {});
    setCelebrationFx({ burst });
    const { root, session, synth, clock, cleanup } = mountChars(true);
    root.querySelector<HTMLButtonElement>('[data-qa="chars-debug-coins"]')?.click();
    clock.advance(400);
    expect(session.skinsModel().coins).toBe(500);

    const heroBefore = root.querySelector('[data-qa^="hero-"]');
    root.querySelector<HTMLButtonElement>('[data-qa="chars-token-ginger"]')?.click();
    expect(root.querySelector('[data-qa^="hero-"]')).toBe(heroBefore);

    root.querySelector<HTMLButtonElement>('[data-qa="chars-action"]')?.click();
    clock.advance(400);
    expect(session.skinsModel()).toMatchObject({ coins: 200, equipped: 'ginger' });
    expect(activeSkin()).toBe('ginger');
    expect(synth.play).toHaveBeenCalledWith('unlock');
    expect(burst).toHaveBeenCalledTimes(1);
    expect(root.querySelector('[data-qa="chars-coins"] .d4-num')?.textContent).toBe('200');
    cleanup();
    root.remove();
    expect(clock.pending()).toBe(0);
  });

  it('D4-P3-R1 need state plays nope, denies hero, leaves coins unchanged; equip works; Back goes Home', () => {
    const { root, session, synth, clock, cleanup } = mountChars();
    root.querySelector<HTMLButtonElement>('[data-qa="chars-token-capy"]')?.click();
    expect(root.querySelector('[data-qa="chars-action"]')?.textContent).toContain('Need 800 more');
    root.querySelector<HTMLButtonElement>('[data-qa="chars-action"]')?.click();
    expect(synth.play).toHaveBeenCalledWith('nope');
    expect(root.querySelector<HTMLElement>('[data-qa="hero-capy"]')?.dataset.reaction).toBe('denied');
    expect(session.skinsModel().coins).toBe(0);

    session.debugAddCoins();
    session.buySkin('pup');
    session.equipSkin('snake');
    root.querySelector<HTMLButtonElement>('[data-qa="chars-token-pup"]')?.click();
    expect(root.querySelector('[data-qa="chars-action"]')?.textContent).toContain('EQUIP');
    root.querySelector<HTMLButtonElement>('[data-qa="chars-action"]')?.click();
    expect(session.skinsModel().equipped).toBe('pup');
    expect(activeSkin()).toBe('pup');

    expect(root.querySelector('[data-qa="chars-back"]')).toBeNull(); // NAV-R7
    cleanup();
    root.remove();
    expect(clock.pending()).toBe(0);
  });
});
