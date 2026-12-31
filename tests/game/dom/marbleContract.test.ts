// @vitest-environment happy-dom
// MEC-010 contract of the Marble screen as a whole: the order of outside calls, what a dispose lets go of, and the dialog's focus.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { marbleScreen } from '../../../src/game/dom/screens/marbleScreen';
import { MODEL_CHANGED } from '../../../src/game/dom/screenEvents';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { simulateShot } from '../../../src/game/marble/marbleSim';
import { t } from '../../../src/game/text';
import { playerStore } from '../../support/playerStore';
import { createSession } from '../../../src/session';
import { loadBalance } from '../../support/balance';
import { grantMarbles } from '../../support/grantCoins';
import { FakeClock } from './fakeClock';
import { coinPocket } from '../../support/shots';

vi.mock('../../../src/game/marble/marbleSim', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../src/game/marble/marbleSim')>()),
  simulateShot: vi.fn(),
}));
const fakeShot = (slot: number, ok = true) => ({
  ok, tries: 1, landedSlot: ok ? slot : null,
  frames: Array.from({ length: 10 }, (_, i) => ({ x: 725 - i * 10, y: 355 + i * 90 })),
  hits: [{ frame: 2, kind: 'bumper' as const, id: 0 }],
});
/** MM-R20 no trajectory is found: the shot lands without a flight. */
const noFlight = (): void => { vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot, false) as ReturnType<typeof simulateShot>); };
beforeEach(() => { vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot) as ReturnType<typeof simulateShot>); });

const LAND_MS = 1200;
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  document.body.replaceChildren();
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  vi.restoreAllMocks();
});

function mount(opts: { marbles?: boolean; } = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const store = playerStore();
  const session = createSession({ balance, store, newSeed: () => 7, today: () => 20_000, now: () => 0 });
  if (opts.marbles !== false) grantMarbles(session, store);
  const log: string[] = [];
  const note = (name: string) => vi.fn((...a: unknown[]) => { log.push(a.length ? `${name} ${a.map(String).join(' ')}` : name); });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: note('sound'), buzz: vi.fn() };
  const setSlot = vi.fn(() => true);
  const bridge: UiBridge = {
    session, balance, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), showResume: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    metaHero: { setSlot, play: note('react'), isLive: () => true, load: note('load'), setContext: note('context') },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goHome: vi.fn(), goMarble: vi.fn(),
    openSettingsOverlay: vi.fn(), pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
    setNavBusy: note('busy'), refreshNav: note('nav'),
  };
  const real = session.shoot.bind(session);
  const shoot = vi.spyOn(session, 'shoot').mockImplementation(() => {
    log.push('shoot');
    const r = real();
    return r.ok ? { ...r, ...coinPocket(10) } as typeof r : r;
  });
  const clock = new FakeClock();
  const cleanup = marbleScreen(root, { bridge, clock }) || (() => {});
  cleanups.push(cleanup);
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const push = q('marble-push')!;
  return { root, session, clock, cleanup, balance, log, shoot, q, push, setSlot };
}
const ptr = (el: HTMLElement, type: string) =>
  el.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, bubbles: true, cancelable: true }));
const visibility = (value: 'hidden' | 'visible') => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value });
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('MM-R13 order of calls', () => {
  it('MM-R13 NAV-R10 a coin shot: saved at the press, dock hidden until the landing, sounds and reaction in order', () => {
    const { push, log, clock } = mount();
    expect(log).toEqual(['busy false', 'nav']);
    log.length = 0;
    push.click();
    expect(log).toEqual(['sound uiTap', 'shoot', 'busy false', 'nav', 'busy true', 'nav']);
    log.length = 0;
    clock.advance(LAND_MS);
    expect(log).toEqual(['sound marbleLaunch', 'sound marbleBumper', 'sound marbleWin', 'react poke', 'busy false', 'nav']);
    log.length = 0;
    clock.advance(loadBalance().ui.marble.landingLightMs);
    expect(log.filter(l => l !== 'react idle')).toEqual(['busy false', 'nav']); // the landing light goes out
  });
  it('MM-R13 MM-R20 MM-R75 a shot without flight lands inside the press, the dock still hidden', () => {
    noFlight();
    const { push, log, clock } = mount();
    log.length = 0;
    push.click();
    expect(log).toEqual(['sound uiTap', 'shoot', 'busy false', 'nav', 'sound marbleWin', 'react poke', 'busy true', 'nav']);
    log.length = 0;
    clock.advance(loadBalance().ui.marble.landingLightMs);
    expect(log.filter(l => l !== 'react idle')).toEqual(['busy false', 'nav']);
  });
  it('MM-R4 a denied press reads the dock, then shakes the head', () => {
    const { push, log } = mount({ marbles: false });
    log.length = 0;
    push.click();
    expect(log).toEqual(['sound nope', 'busy false', 'nav', 'react denied']); // AUD-R18
  });
});

describe('MM-R26 hidden tab', () => {
  it('MM-R26 a second visibility event while flying finishes the shot and leaves no frame loop behind', () => {
    const { push, clock, log, q } = mount();
    push.click();
    clock.advance(300);
    log.length = 0;
    visibility('visible');
    expect(log).toEqual(['sound marbleWin', 'react poke', 'busy false', 'nav']);
    expect(q('marble-ball')?.classList.contains('is-below')).toBe(false); // drawn at the final frame
    log.length = 0;
    clock.advance(LAND_MS);
    expect(log.filter(l => l.startsWith('sound'))).toEqual([]);
  });
});

describe('MM-R26 the picture after a forced finish', () => {
  it('MM-R26 the marble stands where a full replay leaves it', () => {
    const full = mount();
    full.push.click();
    full.clock.advance(LAND_MS);
    const rest = full.q('marble-ball')!.style.transform;
    const cut = mount();
    cut.push.click();
    cut.clock.advance(100);
    expect(cut.q('marble-ball')!.style.transform).not.toBe(rest);
    visibility('visible');
    expect(cut.q('marble-ball')!.style.transform).toBe(rest);
  });
  it('MM-R20 a shot without flight takes the marble of the shot before it off the board', () => {
    const { q, clock } = mount();
    const ball = q('marble-ball')!;
    ptr(q('marble-push')!, 'pointerdown');
    ptr(q('marble-push')!, 'pointerup');
    for (let i = 0; i < 300 && !ball.classList.contains('is-sinking'); i++) clock.advance(16);
    expect(ball.hidden).toBe(false); // MM-R87 it sinks into its pocket
    noFlight();
    ptr(q('marble-push')!, 'pointerdown');
    ptr(q('marble-push')!, 'pointerup');
    expect(ball.hidden).toBe(true);
  });
  it('MM-R42 no spark stays on the board', () => {
    const { push, clock, root } = mount();
    const shown = () => [...root.querySelectorAll<HTMLImageElement>('[data-qa="marble-spark"]')].filter(s => !s.hidden).length;
    push.click();
    for (let i = 0; i < 200 && shown() === 0; i++) clock.advance(8);
    expect(shown()).toBeGreaterThan(0);
    visibility('visible');
    expect(shown()).toBe(0);
  });
});

describe('MEC-010 dispose', () => {
  it('MEC-010 removes every listener it put on the page, the window and the screen root', () => {
    const live = new Map<string, number>();
    const watch = (target: EventTarget, name: string): void => {
      const add = target.addEventListener.bind(target), remove = target.removeEventListener.bind(target);
      const set = new Map<string, Set<unknown>>();
      const count = (type: string) => { live.set(`${name} ${type}`, set.get(type)?.size ?? 0); };
      vi.spyOn(target, 'addEventListener').mockImplementation((type, fn, o) => {
        (set.get(type) ?? set.set(type, new Set()).get(type)!).add(fn); count(type); add(type, fn!, o);
      });
      vi.spyOn(target, 'removeEventListener').mockImplementation((type, fn, o) => { set.get(type)?.delete(fn); count(type); remove(type, fn!, o); });
    };
    watch(document, 'document');
    watch(window, 'window');
    const rootSpyTarget = HTMLDivElement.prototype;
    const added: string[] = [];
    const realAdd = rootSpyTarget.addEventListener;
    vi.spyOn(rootSpyTarget, 'addEventListener').mockImplementation(function (this: HTMLElement, type, fn, o) {
      if (type.startsWith('ui:')) added.push(type);
      realAdd.call(this, type, fn!, o);
    });
    const removed = vi.spyOn(rootSpyTarget, 'removeEventListener');
    const { cleanup } = mount();
    cleanup();
    expect([...live].filter(([, n]) => n > 0)).toEqual([]);
    expect([...live.keys()].sort()).toEqual(['document visibilitychange', 'window blur']);
    expect(removed.mock.calls.map(c => c[0]).filter(c => c.startsWith('ui:')).sort()).toEqual(added.sort());
    expect(added.length).toBe(1);
  });
  it('MEC-010 after the dispose no event and no press does anything, and a second dispose is silent', () => {
    const { cleanup, push, log, clock, root } = mount();
    cleanup();
    log.length = 0;
    cleanup();
    push.click();
    ptr(push, 'pointerdown'); // the button keeps no listener of the screen's
    ptr(push, 'pointerup');
    ptr(push, 'pointerdown'); // the button keeps no listener of the screen's
    ptr(push, 'pointerup');
    clock.advance(2000);
    root.dispatchEvent(new CustomEvent(MODEL_CHANGED));
    window.dispatchEvent(new Event('blur'));
    visibility('hidden');
    expect(log).toEqual([]);
    expect(clock.pending()).toBe(0);
  });
  it('MEC-010 leaving releases the mascot slot once and leaves no toast, art or auto-fire timer', () => {
    const denied = mount({ marbles: false });
    denied.push.click();
    denied.cleanup();
    expect(denied.clock.pending()).toBe(0);
    denied.cleanup();
    expect(denied.setSlot.mock.calls.filter(c => (c as unknown[])[0] === null)).toHaveLength(1);
    const held = mount();
    ptr(held.push, 'pointerdown');
    held.clock.advance(held.balance.ui.marble.holdMs);
    for (let i = 0; i < 200 && !held.root.querySelector('.mm-pocket.is-lit'); i++) held.clock.advance(16); // MM-R70 mid-stream
    expect(held.shoot.mock.calls.length).toBeGreaterThan(1);
    held.cleanup();
    expect(held.clock.pending()).toBe(0);
  });
});

describe('MM-R6 dialog slot', () => {
  it('MM-R6 takes the focus, keeps Tab inside, closes on a backdrop tap and gives the focus back to i', () => {
    const { q, root } = mount();
    q('marble-info')!.click();
    const close = q('marble-odds-close')!;
    expect(document.activeElement).toBe(close);
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    close.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    q('marble-odds-sheet')!.click(); // inside the card: stays open
    expect(q('marble-odds-sheet')).not.toBeNull();
    root.querySelector<HTMLElement>('.mm-odds')!.click();
    expect(q('marble-odds-sheet')).toBeNull();
    expect(document.activeElement).toBe(q('marble-info'));
  });
});

describe('DBG-R3 model change', () => {
  it('DBG-R3 between shots the counters, the mascot slot and a poke follow the save', () => {
    const { root, q, log, session, setSlot } = mount({ marbles: false });
    const store = vi.spyOn(session, 'marbleModel');
    const before = session.marbleModel();
    store.mockReturnValue({ ...before, coins: 321, marbles: 7, equipped: 'ginger' });
    log.length = 0;
    root.dispatchEvent(new CustomEvent(MODEL_CHANGED));
    expect(q('marble-marbles')?.textContent).toBe('7');
    expect(setSlot).toHaveBeenLastCalledWith(expect.objectContaining({ skin: 'ginger' }));
    expect(log).toEqual(['busy false', 'nav', 'react poke']);
    expect(q('marble-push')?.getAttribute('aria-disabled')).toBe('false');
  });
});
