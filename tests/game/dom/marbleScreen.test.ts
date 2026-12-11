// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { marbleScreen } from '../../../src/game/dom/screens/marbleScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
});

function mount(opts: { marbles?: number; debug?: boolean } = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 7, now: () => 0 });
  if ((opts.marbles ?? 0) > 0) session.debugAddMarbles();
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const goHome = vi.fn();
  const setSlot = vi.fn(() => true); const play = vi.fn();
  const bridge: UiBridge = {
    session, balance, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    metaHero: { setSlot, play, isLive: () => true },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goHome, goMarble: vi.fn(),
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(), pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
  };
  const clock = new FakeClock();
  const cleanup = marbleScreen(root, { bridge, debug: opts.debug ?? true, clock }) || (() => {});
  cleanups.push(cleanup);
  return { root, session, synth, goHome, setSlot, play, clock, cleanup, balance };
}
const q = (r: HTMLElement, qa: string) => r.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
const pct = (v: string | undefined) => Number.parseFloat(v ?? 'NaN');
const reaction = (root: HTMLElement) => q(root, 'marble-mascot-slot')?.querySelector<HTMLElement>('[data-reaction]')?.dataset.reaction;

describe('MM-R2 top row', () => {
  it('MM-R2 shows marbles and coins and Back goes Home', () => {
    const { root, goHome } = mount({ marbles: 1 });
    expect(q(root, 'marble-marbles')?.textContent).toContain('50');
    expect(q(root, 'marble-coins')).not.toBeNull();
    q(root, 'marble-back')?.click();
    expect(goHome).toHaveBeenCalledTimes(1);
  });
});

describe('MM-R7 pockets', () => {
  it('MM-R7 renders 5 icon-only pockets with no numbers', () => {
    const { root } = mount({ marbles: 1 });
    for (let i = 0; i < 5; i++) expect(q(root, `marble-pocket-${i}`)).not.toBeNull();
    expect(q(root, 'marble-pocket-0')?.textContent?.trim()).toBe('');
  });
});

describe('MM-R4 PUSH', () => {
  it('MM-R4 with 0 marbles the tap shows the toast and the denied reaction, state unchanged', () => {
    const { root, session, play } = mount({ marbles: 0 });
    expect(q(root, 'marble-push')?.getAttribute('aria-disabled')).toBe('true');
    q(root, 'marble-push')?.click();
    expect(q(root, 'marble-toast')?.textContent).toBe('No marbles - play a run');
    expect(play).toHaveBeenCalledWith('denied');
    expect(session.marbleModel().marbles).toBe(0);
  });
  it('MM-R4 / MM-R13 a tap spends one marble, saves first, lights one pocket and shows the result', () => {
    const { root, session, balance } = mount({ marbles: 1 });
    const before = session.marbleModel().marbles;
    q(root, 'marble-push')?.click();
    expect(session.marbleModel().marbles).toBe(before - balance.marbleMachine.shotCost);
    expect(root.querySelectorAll('.mm-pocket.is-lit').length).toBe(1);
    expect(q(root, 'marble-result')?.textContent).toMatch(/coins|skin/i);
  });
  it('MM-R4 landing light clears after ui.marble.landingLightMs', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    clock.advance(balance.ui.marble.landingLightMs + 1);
    expect(root.querySelectorAll('.mm-pocket.is-lit').length).toBe(0);
  });
});

describe('MM-R6 odds sheet', () => {
  it('MM-R6 hidden until i is tapped, then lists the 5 config rows and the pity line, and closes', () => {
    const { root } = mount({ marbles: 1 });
    expect(q(root, 'marble-odds-sheet')).toBeNull();
    q(root, 'marble-info')?.click();
    expect(q(root, 'marble-odds-sheet')).not.toBeNull();
    expect(q(root, 'marble-odds-row-0')?.textContent).toContain('30%');
    expect(q(root, 'marble-odds-row-1')?.textContent).toContain('17.5%');
    expect(q(root, 'marble-odds-row-2')?.textContent).toContain('5%');
    expect(q(root, 'marble-odds-sheet')?.textContent).toContain('40 marbles');
    q(root, 'marble-odds-close')?.click();
    expect(q(root, 'marble-odds-sheet')).toBeNull();
  });
});

describe('MM-R5 mascot', () => {
  it('MM-R5 registers the equipped skin slot in the screen corner, outside the cabinet (owner 2026-12-11)', () => {
    const { root, setSlot } = mount({ marbles: 1 });
    // Owner: the live Rigby2D rig shakes its head; it sits in the band under the cabinet, never under it.
    expect(setSlot).toHaveBeenCalledWith(expect.objectContaining({ skin: 'snake' }));
    const slot = q(root, 'marble-mascot-slot');
    expect(slot?.parentElement?.classList.contains('mm-machine-stage')).toBe(true);
    expect(slot?.closest('.mm-machine')).toBeNull();
    expect(slot?.closest('.mm-screen')).not.toBeNull();
  });
  it('MM-R5 a shot plays the reaction of shotReaction for its reward on the portrait and the live rig', () => {
    const { root, session, play } = mount({ marbles: 1 });
    const shoot = vi.spyOn(session, 'shoot');
    q(root, 'marble-push')?.click();
    const shot = shoot.mock.results[0]?.value;
    expect(shot?.ok).toBe(true);
    const left = session.marbleModel().marbles;
    const expected = shot.reward.kind !== 'coins' ? 'celebrate' : left < 1 ? 'denied' : 'poke';
    expect(reaction(root)).toBe(expected);
    expect(play).toHaveBeenLastCalledWith(expected);
  });
  it('MM-R5 spending the last marble on coins shakes the head, never a grey hurt face; a grant pokes', () => {
    const { root, session, play } = mount({ marbles: 0 });
    q(root, 'marble-debug-marbles')?.click();
    while (session.marbleModel().marbles > 1) session.shoot();
    const realShoot = session.shoot.bind(session);
    // The real last shot spends the marble; only its reward is forced to a coin slot.
    vi.spyOn(session, 'shoot').mockImplementationOnce(() => {
      const r = realShoot();
      return r.ok ? { ...r, reward: { kind: 'coins', amount: 10 } } : r;
    });
    q(root, 'marble-push')?.click();
    expect(session.marbleModel().marbles).toBe(0);
    expect(reaction(root)).toBe('denied');
    expect(play).toHaveBeenLastCalledWith('denied');
    q(root, 'marble-push')?.click();
    expect(reaction(root)).toBe('denied');
    expect(play).not.toHaveBeenCalledWith('hurt');
    q(root, 'marble-debug-marbles')?.click();
    expect(reaction(root)).toBe('poke');
    expect(play).toHaveBeenLastCalledWith('poke');
  });
});

describe('MM-R4 / MM-R6 lifecycle', () => {
  it('MM-R4 clears the toast at the configured timeout and restarts it on another denied tap', () => {
    const { root, clock, balance } = mount();
    q(root, 'marble-push')?.click();
    clock.advance(balance.ui.marble.toastMs - 1);
    expect(q(root, 'marble-toast')?.textContent).toBe('No marbles - play a run');
    q(root, 'marble-push')?.click();
    clock.advance(1);
    expect(q(root, 'marble-toast')?.textContent).toBe('No marbles - play a run');
    clock.advance(balance.ui.marble.toastMs);
    expect(q(root, 'marble-toast')?.textContent).toBe('');
  });

  it('MM-R4 keeps only the latest landing lit until its own timeout', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    clock.advance(balance.ui.marble.landingLightMs - 1);
    q(root, 'marble-push')?.click();
    clock.advance(1);
    expect(root.querySelectorAll('.mm-pocket.is-lit')).toHaveLength(1);
    clock.advance(balance.ui.marble.landingLightMs);
    expect(root.querySelectorAll('.mm-pocket.is-lit')).toHaveLength(0);
  });

  it('MM-R6 keeps one sheet open, includes config rarity odds, and closes on Escape', () => {
    const { root } = mount({ marbles: 1 });
    q(root, 'marble-info')?.click();
    q(root, 'marble-info')?.click();
    expect(root.querySelectorAll('[data-qa="marble-odds-sheet"]')).toHaveLength(1);
    expect(q(root, 'marble-odds-sheet')?.textContent).toContain('Common 73.7%');
    expect(q(root, 'marble-odds-sheet')?.textContent).toContain('Rare 26.3%');
    q(root, 'marble-odds-close')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(q(root, 'marble-odds-sheet')).toBeNull();
  });

  it('MM-R5 cleanup releases the mascot, timers, coin animation and open sheet', () => {
    const { root, clock, setSlot, cleanup } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    q(root, 'marble-info')?.click();
    cleanup();
    expect(setSlot).toHaveBeenLastCalledWith(null);
    expect(clock.pending()).toBe(0);
    expect(q(root, 'marble-odds-sheet')).toBeNull();
  });
});

describe('MM-R13 debug marble grant', () => {
  it('MM-R4 clears the denied toast and cancels its timer when a grant enables PUSH', () => {
    const { root, clock } = mount();
    q(root, 'marble-push')?.click();
    expect(q(root, 'marble-toast')?.textContent).toBe('No marbles - play a run');
    // Let the denied mascot reaction settle, leaving only the toast timer.
    clock.advance(1000);
    const pending = clock.pending();
    q(root, 'marble-debug-marbles')?.click();
    expect(q(root, 'marble-push')?.getAttribute('aria-disabled')).toBe('false');
    expect(q(root, 'marble-toast')?.textContent).toBe('');
    // Toast timer cancelled (-1); the grant's MM-R5 poke reaction schedules its end (+1).
    expect(clock.pending()).toBe(pending - 1 + 1);
    expect(reaction(root)).toBe('poke');
  });

  it('MM-R13 with debug a +marbles pill grants debugMarbles and enables PUSH', () => {
    const { root, session, balance } = mount({ marbles: 0 });
    const grant = q(root, 'marble-debug-marbles');
    expect(grant).not.toBeNull();
    grant?.click();
    expect(session.marbleModel().marbles).toBe(balance.marbleMachine.debugMarbles);
    expect(q(root, 'marble-marbles')?.textContent).toContain(String(balance.marbleMachine.debugMarbles));
    expect(q(root, 'marble-push')?.getAttribute('aria-disabled')).toBe('false');
  });
  it('MM-R13 without debug there is no grant pill', () => {
    const { root } = mount({ marbles: 0, debug: false });
    expect(q(root, 'marble-debug-marbles')).toBeNull();
  });
});

describe('MM-R7 / MM-R22 art step', () => {
  it('MM-R7 big coin pockets show a coin stack, small ones a single coin', () => {
    const { root } = mount({ marbles: 1 });
    // Slots 10 / 25 / Mystery / 25 / 10 (GDD 8.2). icon() emits no name marker, so assert on the SVG body:
    // the coin stack is three stacked ellipses, the single coin is a circle.
    expect(q(root, 'marble-pocket-1')?.classList.contains('is-big')).toBe(true);
    expect(q(root, 'marble-pocket-1')?.innerHTML).toContain('<ellipse');
    expect(q(root, 'marble-pocket-0')?.classList.contains('is-big')).toBe(false);
    expect(q(root, 'marble-pocket-0')?.innerHTML).toContain('<circle');
    expect(q(root, 'marble-pocket-0')?.innerHTML).not.toContain('<ellipse');
  });
  it('MM-R22 the plunger knob and spring sit in the spring bay, above the frame', () => {
    const { root } = mount({ marbles: 1 });
    const knob = q(root, 'marble-plunger-knob') as HTMLImageElement | null;
    const spring = q(root, 'marble-plunger-spring') as HTMLImageElement | null;
    expect(knob?.src).toMatch(/plunger-knob\.png$/);
    expect(spring?.src).toMatch(/plunger-spring\.png$/);
    const frame = root.querySelector('.mm-frame');
    expect(frame?.compareDocumentPosition(knob!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
