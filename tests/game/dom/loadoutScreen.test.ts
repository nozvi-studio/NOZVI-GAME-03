// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { loadoutScreen } from '../../../src/game/dom/screens/loadoutScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { initEdit } from '../../../src/game/flow/loadoutEdit';
import { loadoutView } from '../../../src/game/flow/loadoutView';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

function mountLoadout(params: Record<string, unknown> = { level: 5 }, metaHero?: { setSlot: (s: unknown) => void }) {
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
    ...(metaHero ? { metaHero: metaHero as unknown as UiBridge['metaHero'] } : {}),
  };
  const cleanup = loadoutScreen(root, { bridge, debug: false, clock, params }) || (() => {});
  return { root, session, confirmSpy, synth, startRun, goHome, clock, cleanup };
}

describe('D4-P4-R3 Loadout DOM screen', () => {
  const q = (root: HTMLElement, qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const click = (root: HTMLElement, qa: string) => q(root, qa)?.click();
  const cardMain = (root: HTMLElement, id: string) => root.querySelector<HTMLButtonElement>(`[data-qa="loadout-card-${id}"] .d4-skill-row-main`)!;

  it('NAV-R8 META3-R24 tab mode: no PLAY, no Back, no note, and every edit is saved at once', () => {
    const { root, confirmSpy, startRun, cleanup } = mountLoadout();
    expect(q(root, 'loadout-play')).toBeNull();
    expect(q(root, 'loadout-back')).toBeNull();
    expect(root.querySelector('.d4-loadout')!.classList.contains('is-tab')).toBe(true);
    expect(q(root, 'loadout-note')).toBeNull();
    click(root, 'loadout-slot-1');
    click(root, 'loadout-equip-tailSnip');
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(confirmSpy.mock.calls).toEqual([[['slowmo', 'tailSnip']]]); // the saved selection, not just that a save happened
    expect(startRun).not.toHaveBeenCalled();
    cleanup();
  });

  it('NAV-R8 META3-R23 tab mode: EQUIP replaces the active filled slot, and a skill already in the other slot swaps; each saves the new order', () => {
    const { root, confirmSpy, cleanup } = mountLoadout();
    click(root, 'loadout-equip-tailSnip'); // slot 0 is active and holds slowmo: replaced
    expect(confirmSpy.mock.calls.at(-1)).toEqual([['tailSnip', null]]);
    click(root, 'loadout-slot-1');
    click(root, 'loadout-equip-slowmo'); // slot 1 is empty: filled
    expect(confirmSpy.mock.calls.at(-1)).toEqual([['tailSnip', 'slowmo']]);
    click(root, 'loadout-slot-0');
    expect(q(root, 'loadout-equip-slowmo')).toBeNull(); // slowmo is in a slot: IN USE, no button (no unequip, MEC-007-R8)
    cleanup();
  });

  it('META3-R23 tapping a card expands its description only', () => {
    const { root, session, confirmSpy, cleanup } = mountLoadout();
    const before = session.loadoutModel().selection;
    const desc = q(root, 'loadout-desc-tailSnip')!;
    expect(desc.hasAttribute('hidden')).toBe(true);
    cardMain(root, 'tailSnip').click();
    expect(cardMain(root, 'tailSnip').getAttribute('aria-expanded')).toBe('true');
    const open = q(root, 'loadout-desc-tailSnip')!;
    expect(open.hasAttribute('hidden')).toBe(false);
    const view = loadoutView(initEdit(session.loadoutModel()), loadBalance(), { level: 5, carried: 0 });
    const d = view.cards.find(c => c.id === 'tailSnip')!.desc!;
    expect(open.textContent).toBe(t(d.key, d.vars));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(session.loadoutModel().selection).toEqual(before);
    expect(root.querySelector('[data-qa="loadout-slot-0"] img')).not.toBeNull();
    expect(root.querySelector('[data-qa="loadout-slot-1"] img')).toBeNull(); // slot 1 still empty
    cleanup();
  });

  it('META3-R23 one card expanded at a time', () => {
    const { root, cleanup } = mountLoadout();
    const open = (id: string) => cardMain(root, id).getAttribute('aria-expanded');
    cardMain(root, 'slowmo').click();
    cardMain(root, 'tailSnip').click();
    expect(open('slowmo')).toBe('false');
    expect(open('tailSnip')).toBe('true');
    cardMain(root, 'tailSnip').click();
    expect(open('tailSnip')).toBe('false');
    cleanup();
  });

  it('META3-R23 EQUIP follows tapCard, saves in tab mode, and does not toggle expansion', () => {
    const { root, confirmSpy, cleanup } = mountLoadout();
    expect(cardMain(root, 'tailSnip').getAttribute('aria-expanded')).toBe('false');
    click(root, 'loadout-slot-1'); // active slot 1 (empty)
    click(root, 'loadout-equip-tailSnip');
    expect(confirmSpy.mock.calls).toEqual([[['slowmo', 'tailSnip']]]);
    expect(q(root, 'loadout-inuse-tailSnip')).not.toBeNull();
    expect(q(root, 'loadout-equip-tailSnip')).toBeNull();
    expect(cardMain(root, 'tailSnip').getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('[data-qa="loadout-slot-1"] img')).not.toBeNull();
    cleanup();
  });

  it('META3-R23 keyboard focus survives a re-render: EQUIP becomes IN USE and focus lands on the card main button; a toggled main stays focused', () => {
    const { root, cleanup } = mountLoadout();
    click(root, 'loadout-slot-1');
    const equip = q(root, 'loadout-equip-tailSnip')!;
    equip.focus();
    expect(document.activeElement).toBe(equip);
    equip.click();
    expect(document.activeElement).toBe(cardMain(root, 'tailSnip'));
    cardMain(root, 'slowmo').focus();
    cardMain(root, 'slowmo').click();
    expect(document.activeElement).toBe(cardMain(root, 'slowmo'));
    cleanup();
  });

  it('META3-R23 in-use label is not a button, and the active slot stays highlighted', () => {
    const { root, cleanup } = mountLoadout();
    const label = q(root, 'loadout-inuse-slowmo')!;
    expect(label.textContent).toBe(t('loadout.inUse'));
    expect(label.tagName).not.toBe('BUTTON');
    expect(label.querySelector('button')).toBeNull();
    expect(q(root, 'loadout-slot-0')!.classList.contains('is-active')).toBe(true);
    cleanup();
  });

  it('META3-R23 locked card: no EQUIP, shows the unlock level; expanding it shows the same unlock text', () => {
    const { root, cleanup } = mountLoadout();
    const level = loadBalance().skills.mangoRain.unlockLevel;
    expect(q(root, 'loadout-equip-mangoRain')).toBeNull();
    expect(q(root, 'loadout-inuse-mangoRain')).toBeNull();
    cardMain(root, 'mangoRain').click();
    expect(cardMain(root, 'mangoRain').getAttribute('aria-expanded')).toBe('true');
    expect(q(root, 'loadout-desc-mangoRain')!.textContent).toBe(t('loadout.unlocksAt', { level }));
    cleanup();
  });

  it('META3-R24 header: no snake portrait, no note, no hero slot; the slot row keeps slotCount buttons', () => {
    const setSlot = vi.fn();
    const { root, cleanup } = mountLoadout({ level: 5 }, { setSlot });
    expect(root.querySelector('.d4-loadout-hero-wrap')).toBeNull();
    expect(q(root, 'loadout-note')).toBeNull();
    expect(root.querySelectorAll('.d4-loadout-slot').length).toBe(2);
    expect(setSlot).not.toHaveBeenCalled();
    cleanup();
    expect(setSlot).not.toHaveBeenCalled();
  });

  it('D4-P4-R3 NAV-R11 META3-R23 from Results: renders slots and cards, equips unlocked skill, confirms on Go! and has no note', () => {
    const { root, confirmSpy, startRun, goHome, clock, cleanup } = mountLoadout({ level: 5, fromResults: true });
    expect(q(root, 'loadout-note')).toBeNull();
    expect(q(root, 'loadout-title')).not.toBeNull();
    expect(root.querySelectorAll('.d4-loadout-slot').length).toBe(2);
    expect(root.querySelectorAll('.d4-skill-row').length).toBe(4);
    expect(q(root, 'loadout-equip-mangoRain')).toBeNull(); // locked: nothing to press

    click(root, 'loadout-slot-1');
    click(root, 'loadout-equip-tailSnip');
    expect(q(root, 'loadout-card-tailSnip')?.classList.contains('is-selected')).toBe(true);
    expect(confirmSpy).not.toHaveBeenCalled(); // from Results the choice is confirmed by Go!

    click(root, 'loadout-play');
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(startRun).toHaveBeenCalledWith(5, false, 'home');

    click(root, 'loadout-back');
    expect(goHome).toHaveBeenCalledTimes(1);

    cleanup();
    clock.advance(1000);
    expect(clock.pending()).toBe(0);
    root.remove();
  });
});
