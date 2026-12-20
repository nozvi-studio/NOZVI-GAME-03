// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { loadoutScreen } from '../../../src/game/dom/screens/loadoutScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

function mountLoadout(params: Record<string, unknown> = { level: 5 }) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 1, now: () => 0 });
  const orig = session.loadoutModel.bind(session);
  session.loadoutModel = () => ({ ...orig(), slotCount: 2, unlocked: ['slowmo', 'tailSnip'], equipped: ['slowmo'], selection: ['slowmo', null] });
  const confirmSpy = vi.spyOn(session, 'confirmLoadout');
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const startRun = vi.fn();
  const goHome = vi.fn();
  const clock = new FakeClock();
  const bridge: UiBridge = {
    session, balance, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    open: () => Symbol('x'), close: () => true, startRun, playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goMarble: vi.fn(), goHome,
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(),
    pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
  };
  const cleanup = loadoutScreen(root, { bridge, debug: false, clock, params }) || (() => {});
  return { root, session, confirmSpy, synth, startRun, goHome, clock, cleanup };
}

describe('D4-P4-R3 Loadout DOM screen', () => {
  it('NAV-R8 tab mode: no PLAY, no Back, a note, and every edit is saved at once', () => {
    const { root, confirmSpy, startRun, cleanup } = mountLoadout();
    expect(root.querySelector('[data-qa="loadout-play"]')).toBeNull();
    expect(root.querySelector('[data-qa="loadout-back"]')).toBeNull();
    expect(root.querySelector('.d4-loadout')!.classList.contains('is-tab')).toBe(true);
    expect(root.querySelector('[data-qa="loadout-note"]')!.textContent).toBe('These skills go with you when you tap PLAY');
    expect(root.querySelector('.d4-loadout > .d4-loadout-scroll [data-qa="loadout-note"]')).not.toBeNull(); // NAV-R8 header, cards and note scroll together below the pills
    root.querySelector<HTMLButtonElement>('[data-qa="loadout-slot-1"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-qa="loadout-card-tailSnip"]')?.click();
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(confirmSpy.mock.calls).toEqual([[['slowmo', 'tailSnip']]]); // the saved selection, not just that a save happened
    expect(startRun).not.toHaveBeenCalled();
    cleanup();
  });

  it('NAV-R8 tab mode: a skill replaces the active filled slot, and one already in the other slot swaps; each saves the new order', () => {
    const { root, confirmSpy, cleanup } = mountLoadout();
    const click = (qa: string) => root.querySelector<HTMLButtonElement>(`[data-qa="${qa}"]`)?.click();
    click('loadout-card-tailSnip'); // slot 0 is active and holds slowmo: replaced
    expect(confirmSpy.mock.calls.at(-1)).toEqual([['tailSnip', null]]);
    click('loadout-slot-1');
    click('loadout-card-slowmo'); // slot 1 is empty: filled
    expect(confirmSpy.mock.calls.at(-1)).toEqual([['tailSnip', 'slowmo']]);
    click('loadout-card-slowmo'); // active slot 0 again; slowmo sits in the other slot: swap
    expect(confirmSpy.mock.calls.at(-1)).toEqual([['slowmo', 'tailSnip']]);
    cleanup();
  });

  it('D4-P4-R3 NAV-R11 from Results: renders slots and cards, rejects locked skill, equips unlocked skill, confirms on Go! and has no note', () => {
    const { root, confirmSpy, synth, startRun, goHome, clock, cleanup } = mountLoadout({ level: 5, fromResults: true });
    expect(root.querySelector('[data-qa="loadout-note"]')).toBeNull();
    expect(root.querySelector('[data-qa="loadout-title"]')).not.toBeNull();
    expect(root.querySelectorAll('.d4-loadout-slot').length).toBe(2);
    expect(root.querySelectorAll('.d4-skill').length).toBe(4);

    // Locked skill rejects with nope
    root.querySelector<HTMLButtonElement>('[data-qa="loadout-card-mangoRain"]')?.click();
    expect(synth.play).toHaveBeenCalledWith('nope');

    // Select slot 2 and pick tailSnip
    root.querySelector<HTMLButtonElement>('[data-qa="loadout-slot-1"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-qa="loadout-card-tailSnip"]')?.click();
    expect(root.querySelector('[data-qa="loadout-card-tailSnip"]')?.classList.contains('is-selected')).toBe(true);

    // Go! saves selection and starts run at level 5
    root.querySelector<HTMLButtonElement>('[data-qa="loadout-play"]')?.click();
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(startRun).toHaveBeenCalledWith(5, false, 'home');

    // Back navigates Home
    root.querySelector<HTMLButtonElement>('[data-qa="loadout-back"]')?.click();
    expect(goHome).toHaveBeenCalledTimes(1);

    cleanup();
    clock.advance(1000);
    expect(clock.pending()).toBe(0);
    root.remove();
  });
});
