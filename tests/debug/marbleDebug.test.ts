// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEBUG_MARBLES, DEBUG_ROLLS } from '../../src/debug/config';
import { MODEL_CHANGED } from '../../src/game/dom/screenEvents';
import { simulateShot } from '../../src/game/marble/marbleSim';
import { memoryStore, SAVE_KEY } from '../../src/meta';
import { createSession } from '../../src/session';
import type { FakeClock } from '../game/dom/fakeClock';
import { loadBalance } from '../support/balance';
import { grantMarbles } from '../support/grantCoins';
import { mountMarble, q } from './harness';

vi.mock('../../src/game/marble/marbleSim', async importOriginal => ({
  ...(await importOriginal<typeof import('../../src/game/marble/marbleSim')>()),
  simulateShot: vi.fn(),
}));
const fakeShot = (slot: number) => ({
  ok: true, tries: 1, landedSlot: slot,
  frames: Array.from({ length: 10 }, (_, i) => ({ x: 725 - i * 10, y: 355 + i * 90 })),
  hits: [{ frame: 2, kind: 'bumper' as const, id: 0 }],
});
beforeEach(() => { vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot) as ReturnType<typeof simulateShot>); });

const cleanups: (() => void)[] = [];
afterEach(() => { for (const c of cleanups.splice(0)) c(); document.body.replaceChildren(); });

function mount(opts: { marbles?: number; tools?: boolean } = {}) {
  const m = mountMarble(opts);
  cleanups.push(m.dispose);
  if ((opts.marbles ?? DEBUG_MARBLES) > 0) {
    grantMarbles(m.session, m.store, opts.marbles ?? DEBUG_MARBLES);
    q(m.root, 'marble-info')?.click(); q(m.root, 'marble-odds-close')?.click(); // the screen re-reads the save on any dialog close
    m.root.querySelector('[data-qa="ui-marble"]')!.dispatchEvent(new CustomEvent(MODEL_CHANGED));
  }
  return m;
}
const ptr = (el: HTMLElement | null, type: string) =>
  el?.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, bubbles: true, cancelable: true }));
const tap = (root: HTMLElement): void => {
  const push = q(root, 'marble-push');
  ptr(push, 'pointerdown'); ptr(push, 'pointerup');
  push?.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
};
const land = (root: HTMLElement, clock: FakeClock): void => {
  for (let i = 0; i < 200 && !q(root, 'marble-result')?.textContent && !q(root, 'marble-reveal'); i++) clock.advance(16);
};
const plainSlot = (): number => { // the slot an unforced first shot of the seed-7 mount lands in
  const store = memoryStore();
  const s = createSession({ balance: loadBalance(), store, newSeed: () => 7, now: () => 0 });
  grantMarbles(s, store);
  const r = s.shoot();
  return r.ok ? r.slot : -1;
};
const openDebug =(root: HTMLElement): void => { q(root, 'marble-debug-open')?.click(); };

describe('MM-R54 debug sheet', () => {
  it('MM-R54 is not rendered at all without debug', () => {
    const { root } = mount({ tools: false });
    expect(q(root, 'marble-debug-open')).toBeNull();
    expect(q(root, 'marble-debug-sheet')).toBeNull();
  });
  it('MM-R54 opens, blocks PUSH, excludes the odds sheet, and closes by button and Escape', () => {
    const { root, session } = mount();
    const before = session.marbleModel().marbles;
    openDebug(root);
    expect(q(root, 'marble-debug-sheet')).not.toBeNull();
    tap(root);
    expect(session.marbleModel().marbles).toBe(before);
    q(root, 'marble-info')?.click();
    expect(q(root, 'marble-odds-sheet')).toBeNull();
    q(root, 'marble-debug-close')?.click();
    expect(q(root, 'marble-debug-sheet')).toBeNull();
    openDebug(root);
    q(root, 'marble-debug-close')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(q(root, 'marble-debug-sheet')).toBeNull();
    openDebug(root); openDebug(root);
    expect(root.querySelectorAll('[data-qa="marble-debug-sheet"]').length).toBe(1);
  });
  it('MM-R54 opening the sheet stops a held auto-fire', () => {
    const { root, session, clock, balance } = mount();
    ptr(q(root, 'marble-push'), 'pointerdown');
    clock.advance(balance.ui.marble.holdMs);
    for (let i = 0; i < 200 && !root.querySelector('.mm-pocket.is-lit, .mm-pocket.is-waiting'); i++) clock.advance(16);
    openDebug(root);
    const afterFirst = session.marbleModel().marbles;
    clock.advance(5000);
    expect(session.marbleModel().marbles).toBe(afterFirst);
  });
  it('MM-R54 forcing a pocket lands the next PUSH there and pays that reward; the force is then spent', () => {
    const { root, session, clock, balance } = mount();
    const slots = balance.marbleMachine.slots;
    const target = slots.length - 1;
    openDebug(root);
    const btn = q(root, `marble-debug-force-slot-${target}`);
    btn?.click();
    expect(btn?.getAttribute('aria-pressed')).toBe('true');
    q(root, 'marble-debug-close')?.click();
    const coins = session.marbleModel().coins;
    tap(root);
    expect(simulateShot).toHaveBeenCalledWith(target, expect.anything());
    land(root, clock);
    expect(session.marbleModel().coins).toBe(coins + (slots[target]?.amount ?? -1));
    openDebug(root);
    expect(q(root, `marble-debug-force-slot-${target}`)?.getAttribute('aria-pressed')).toBe('false');
  });
  it('DBG-R3 a save change while a marble is in the air does not show the coins it has already won', () => {
    const { root, session, clock, balance } = mount();
    const target = balance.marbleMachine.slots.length - 1;
    openDebug(root);
    q(root, `marble-debug-force-slot-${target}`)?.click();
    q(root, 'marble-debug-close')?.click();
    const shown = q(root, 'marble-coins')?.textContent;
    tap(root);
    root.querySelector('[data-qa="ui-marble"]')!.dispatchEvent(new CustomEvent(MODEL_CHANGED));
    clock.advance(16);
    expect(q(root, 'marble-coins')?.textContent).toBe(shown);
    land(root, clock); clock.advance(5000);
    expect(q(root, 'marble-coins')?.textContent).toContain(String(session.marbleModel().coins));
    expect(q(root, 'marble-coins')?.textContent).not.toBe(shown);
  });
  it('MM-R54 tapping the active force again clears it', () => {
    const plain = plainSlot();
    const forced = plain === 0 ? 1 : 0; // a pocket that differs from the plain roll
    const { root, session } = mount();
    openDebug(root);
    const btn = q(root, `marble-debug-force-slot-${forced}`);
    btn?.click(); btn?.click();
    expect(btn?.getAttribute('aria-pressed')).toBe('false');
    q(root, 'marble-debug-close')?.click();
    tap(root);
    expect(session.marbleModel().marbles).toBeLessThan(DEBUG_MARBLES);
    expect(simulateShot).toHaveBeenCalledWith(plain, expect.anything());
    expect(simulateShot).not.toHaveBeenCalledWith(forced, expect.anything());
  });
  it('MM-R54 a force never outlives the marble screen: cleanup, then the next shot is the plain roll', () => {
    const plain = plainSlot();
    const forced = plain === 0 ? 1 : 0;
    const m = mount();
    const { root, session } = m;
    openDebug(root);
    q(root, `marble-debug-force-slot-${forced}`)?.click();
    q(root, 'marble-debug-close')?.click();
    m.host.close(m.token);
    const r = session.shoot();
    expect(r.ok && r.slot).toBe(plain);
  });
  it('MM-R54 Mystery: new skin opens the reveal', () => {
    const { root, session, clock } = mount();
    openDebug(root);
    q(root, 'marble-debug-force-skin')?.click();
    q(root, 'marble-debug-close')?.click();
    tap(root);
    land(root, clock);
    expect(q(root, 'marble-reveal')).not.toBeNull();
    expect(session.save().ownedSkins.length).toBeGreaterThan(1);
  });
  it('MM-R54 Roll x1000 renders one row per pocket plus the Mystery split and changes nothing in the save', () => {
    const { root, session, balance } = mount();
    const before = JSON.stringify(session.save());
    openDebug(root);
    q(root, 'marble-debug-roll')?.click();
    expect(DEBUG_ROLLS).toBe(1000);
    for (let i = 0; i < balance.marbleMachine.slots.length; i++) expect(q(root, `marble-debug-odds-row-${i}`)).not.toBeNull();
    expect(root.querySelectorAll('[data-qa^="marble-debug-odds-row-"]').length).toBe(balance.marbleMachine.slots.length);
    expect(q(root, 'marble-debug-mystery')?.textContent).toMatch(/skin/i);
    expect(q(root, 'marble-debug-pity')).not.toBeNull();
    expect(JSON.stringify(session.save())).toBe(before);
  });
  it('MM-R54 Reset skins keeps only the default skin and refreshes; Clear pity zeroes pity', () => {
    const { root, session, dial } = mount();
    dial.force = { kind: 'mystery', outcome: 'skin' }; session.shoot();
    expect(session.save().ownedSkins.length).toBeGreaterThan(1);
    expect(session.save().pity).toBeGreaterThanOrEqual(0);
    openDebug(root);
    q(root, 'marble-debug-reset-skins')?.click();
    expect(session.save().ownedSkins).toEqual(['snake']);
    dial.force = { kind: 'slot', slot: 0 }; session.shoot();
    expect(session.save().pity).toBeGreaterThan(0);
    q(root, 'marble-debug-clear-pity')?.click();
    expect(session.save().pity).toBe(0);
  });
  it('MM-R54 the sheet scrolls inside itself so it fits 360x640', () => {
    const css = readFileSync('src/debug/debug.css', 'utf8');
    expect(css).toMatch(/\.mm-debug \.d4-sheet[^{]*\{[^}]*max-height[^}]*overflow-y:\s*auto/);
  });
});

describe('MEC-010-R13 the grant pill', () => {
  const reaction = (root: HTMLElement) => q(root, 'marble-mascot-slot')?.querySelector<HTMLElement>('[data-reaction]')?.dataset.reaction;

  it('MEC-010-R13 adds DEBUG_MARBLES, saves them and enables PUSH; without the tools there is no pill', () => {
    const { root, session, store } = mount({ marbles: 0 });
    q(root, 'marble-debug-marbles')?.click();
    expect(session.marbleModel().marbles).toBe(DEBUG_MARBLES);
    expect(JSON.parse(store.get(SAVE_KEY)!).data.marbles).toBe(DEBUG_MARBLES);
    expect(q(root, 'marble-marbles')?.textContent).toContain(String(DEBUG_MARBLES));
    expect(q(root, 'marble-push')?.getAttribute('aria-disabled')).toBe('false');
    expect(q(mount({ marbles: 0, tools: false }).root, 'marble-debug-marbles')).toBeNull();
  });
  it('MM-R4 clears the denied toast and cancels its timer when a grant enables PUSH', () => {
    const { root, clock } = mount({ marbles: 0 });
    q(root, 'marble-push')?.click();
    expect(q(root, 'marble-toast')?.textContent).toBe('No marbles - play a run');
    clock.advance(1000); // the denied mascot reaction settles, leaving only the toast timer
    const pending = clock.pending();
    q(root, 'marble-debug-marbles')?.click();
    expect(q(root, 'marble-push')?.getAttribute('aria-disabled')).toBe('false');
    expect(q(root, 'marble-toast')?.textContent).toBe('');
    expect(clock.pending()).toBe(pending - 1 + 1); // toast timer cancelled, the grant's poke schedules its end
    expect(reaction(root)).toBe('poke');
  });
  it('MM-R5 spending the last marble on coins shakes the head, never a grey hurt face; a grant pokes', () => {
    const { root, session, play, clock } = mount({ marbles: 1 });
    const realShoot = session.shoot.bind(session);
    // The real last shot spends the marble; only its reward is forced to a coin slot.
    vi.spyOn(session, 'shoot').mockImplementationOnce(() => {
      const r = realShoot();
      return r.ok ? { ...r, reward: { kind: 'coins', amount: 10 } } : r;
    });
    q(root, 'marble-push')?.click();
    land(root, clock);
    clock.advance(32);
    expect(session.marbleModel().marbles).toBe(0);
    expect(reaction(root)).toBe('denied');
    q(root, 'marble-push')?.click();
    expect(play).not.toHaveBeenCalledWith('hurt');
    q(root, 'marble-debug-marbles')?.click();
    expect(reaction(root)).toBe('poke');
    expect(play).toHaveBeenLastCalledWith('poke');
  });
});

describe('NAV-R10 the debug sheet hides the dock', () => {
  it('NAV-R10 busy while the sheet is open, free again once it closes', () => {
    const { root, setNavBusy } = mount();
    openDebug(root);
    expect(setNavBusy).toHaveBeenLastCalledWith(true);
    q(root, 'marble-debug-close')?.click();
    expect(setNavBusy).toHaveBeenLastCalledWith(false);
  });
});
