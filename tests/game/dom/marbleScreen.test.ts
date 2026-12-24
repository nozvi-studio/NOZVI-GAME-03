// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { marbleScreen } from '../../../src/game/dom/screens/marbleScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { grantCoins } from '../../support/grantCoins';
import { FakeClock } from './fakeClock';
import { simulateShot } from '../../../src/game/marble/marbleSim';
import { launchSeed } from '../../../src/game/marble/launchTable';
import { BUMPERS, PEG_POSITIONS, SPARK, COIN_BURST, LANE_CENTRELINE, LANE_TAIL_FROM, MARBLE_LAYOUT, MARBLE_RADIUS, PLUNGER, POCKET_RECTS, POCKET_REST_MARGIN, POCKET_TOP_Y, RAILS, STAR_LAYER } from '../../../src/game/marble/marbleLayout';
import { readFileSync } from 'node:fs';
import { hitContactPoint, planReplay, type ReplayGeometry, type ReplayTiming } from '../../../src/game/marble/replayModel';

vi.mock('../../../src/game/marble/marbleSim', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../src/game/marble/marbleSim')>()),
  simulateShot: vi.fn(),
}));
const fakeShot = (slot: number, ok = true) => ({
  ok, tries: 1, landedSlot: ok ? slot : null,
  frames: Array.from({ length: 10 }, (_, i) => ({ x: 725 - i * 10, y: 355 + i * 90 })), // last y = 1165, below the pocket top line
  hits: [{ frame: 2, kind: 'bumper' as const, id: 0 }, { frame: 3, kind: 'peg' as const, id: 4 }, { frame: 3, kind: 'peg' as const, id: 5 }],
});
const CSS_TEXT = readFileSync('src/game/dom/styles/marble.css', 'utf8').replace(/\r\n/g, '\n');
// CSS-content helper: the body of the first rule whose selector starts a line (comments are blanked, so a commented-out rule never matches).
const cssRule = (selector: RegExp): string => {
  const css = readFileSync('src/game/dom/styles/marble.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, m => ' '.repeat(m.length));
  const m = selector.exec(css);
  if (!m) return '';
  const open = css.indexOf('{', m.index);
  return css.slice(open + 1, css.indexOf('}', open));
};
beforeEach(() => { vi.mocked(simulateShot).mockImplementation((slot) => fakeShot(slot)); });
// MM-R22 the plan of fakeShot (the lane now runs at the launch speed, so the board start depends on the shot).
const planFor = (slot: number, m: ReturnType<typeof loadBalance>['ui']['marble']) => {
  const timing: ReplayTiming = { springMs: m.springMs, laneStartMs: m.laneStartMs, laneRunMs: m.laneRunMs, hitFlashMs: m.hitFlashMs, timestepMs: MARBLE_LAYOUT.simulation.timestepMs, settleMs: m.settleMs };
  const geo: ReplayGeometry = { lane: LANE_CENTRELINE, laneTailFrom: LANE_TAIL_FROM, pocketTopY: POCKET_TOP_Y, pressDip: PLUNGER.pressDip,
    pockets: POCKET_RECTS, pocketRestMargin: POCKET_REST_MARGIN, marbleRadius: MARBLE_RADIUS };
  return planReplay(fakeShot(slot), timing, geo);
};
const LAND_MS = 1200; // replay of fakeShot lasts about 1130 ms (incl. settle); the landing light (900 ms) is still on after it

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
});

const stores = new WeakMap<object, ReturnType<typeof memoryStore>>();
const grant = (session: Parameters<typeof grantCoins>[0]): void => grantCoins(session, stores.get(session)!);

function mount(opts: { marbles?: number; debug?: boolean } = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const store = memoryStore();
  const session = createSession({ balance, store, newSeed: () => 7, now: () => 0 });
  stores.set(session, store);
  if ((opts.marbles ?? 0) > 0) session.debugAddMarbles();
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const goHome = vi.fn();
  const setNavBusy = vi.fn();
  const setSlot = vi.fn(() => true); const play = vi.fn();
  const load = vi.fn(); const setContext = vi.fn();
  const bridge: UiBridge = {
    session, balance, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    metaHero: { setSlot, play, isLive: () => true, load, setContext },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goHome, goMarble: vi.fn(),
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(), pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
    setNavBusy,
  };
  const clock = new FakeClock();
  const cleanup = marbleScreen(root, { bridge, debug: opts.debug ?? true, clock }) || (() => {});
  cleanups.push(cleanup);
  return { root, session, synth, goHome, setSlot, play, clock, cleanup, balance, load, setContext, setNavBusy };
}
const q = (r: HTMLElement, qa: string) => r.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
// MM-R62 the landing beat, then the MM-R55 Mystery egg opens on taps (each tap, then its shake); the third BOOMs and the skin pops (no card, MM-R63); the hint is live after namePauseMs.
type Fx = { ui: { skinReveal: { boomPauseMs: number; namePauseMs: number; buttonPauseMs: number }; marble: { eggTapShakeMs: number; eggTaps: number; preBoomMs: number; landEggDelayMs: number; landEggMs: number; closeFadeMs: number; rarePreBoomMs: number; hitStopMs: number } } };
const tapEggOpen = (r: HTMLElement, clock: FakeClock, b: Fx, rare = false): void => {
  const m = b.ui.marble;
  clock.advance(m.landEggDelayMs + m.landEggMs);
  for (let i = 0; i < m.eggTaps; i++) { q(r, 'marble-reveal-egg-btn')?.click(); clock.advance(m.eggTapShakeMs); }
  clock.advance((rare ? m.rarePreBoomMs + m.hitStopMs : m.preBoomMs) + b.ui.skinReveal.boomPauseMs + b.ui.skinReveal.namePauseMs + b.ui.skinReveal.buttonPauseMs); // MM-R59 pre-BOOM + BOOM, MM-R60 silhouette: the skin pops, the fanfare plays, name / Equip / hint arrive
};
// MM-R63 tap anywhere closes after the fade.
const closeReveal = (r: HTMLElement, clock: FakeClock, b: Fx): void => { q(r, 'marble-reveal')?.click(); clock.advance(b.ui.marble.closeFadeMs); };
const pct = (v: string | undefined) => Number.parseFloat(v ?? 'NaN');
const reaction = (root: HTMLElement) => q(root, 'marble-mascot-slot')?.querySelector<HTMLElement>('[data-reaction]')?.dataset.reaction;

describe('SKA-R14 SKA-R2 won rig load and reveal context', () => {
  it('SKA-R14 SKA-R2 the won skin starts loading at shot commit; the reveal runs under context reveal and returns to menu', () => {
    const { root, session, clock, balance, load, setContext } = mount({ marbles: 1 });
    const real = session.shoot.bind(session);
    vi.spyOn(session, 'shoot').mockImplementationOnce(() => {
      const r = real();
      return r.ok ? { ...r, reward: { kind: 'skin', skinId: 'ginger', rarity: 'common' } } : r;
    });
    q(root, 'marble-push')?.click();
    expect(load.mock.calls).toEqual([['ginger']]);   // outcome-first: before the flight lands
    expect(setContext).not.toHaveBeenCalled();
    clock.advance(LAND_MS);
    expect(setContext.mock.calls).toEqual([['reveal']]);
    tapEggOpen(root, clock, balance);
    closeReveal(root, clock, balance);
    expect(setContext.mock.calls.at(-1)).toEqual(['menu']);
  });
  it('SKA-R14 a coin result loads no rig and never enters the reveal context', () => {
    const { root, session, clock, load, setContext } = mount({ marbles: 1 });
    const real = session.shoot.bind(session);
    vi.spyOn(session, 'shoot').mockImplementationOnce(() => {
      const r = real();
      return r.ok ? { ...r, reward: { kind: 'coins', amount: 10 } } : r;
    });
    q(root, 'marble-push')?.click();
    clock.advance(LAND_MS);
    expect(load).not.toHaveBeenCalled();
    expect(setContext).not.toHaveBeenCalled();
  });
});

describe('NAV-R5 top row', () => {
  it('MM-R2 NAV-R5 still shows marbles and coins (the dock hides them via CSS) and has no Back button', () => {
    const { root } = mount({ marbles: 1 });
    expect(q(root, 'marble-marbles')?.textContent).toContain('50');
    expect(q(root, 'marble-coins')).not.toBeNull();
    expect(q(root, 'marble-back')).toBeNull();
  });
});

describe('NAV-R10 marble busy', () => {
  it('NAV-R10 the screen reports busy from PUSH until a coin result has landed (the dock hides, then returns)', () => {
    const { root, session, clock, setNavBusy } = mount({ marbles: 1 });
    const real = session.shoot.bind(session);
    vi.spyOn(session, 'shoot').mockImplementationOnce(() => {
      const r = real();
      return r.ok ? { ...r, reward: { kind: 'coins', amount: 10 } } : r;
    });
    expect(setNavBusy).toHaveBeenLastCalledWith(false);
    q(root, 'marble-push')?.click();
    expect(setNavBusy).toHaveBeenLastCalledWith(true);
    clock.advance(LAND_MS);
    expect(setNavBusy).toHaveBeenLastCalledWith(false);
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
    expect(q(root, 'marble-push')?.getAttribute('aria-disabled')).toBe('true'); expect(root.querySelector('.mm-push-image')?.getAttribute('src')).toContain('push-disabled.webp'); // MM-R4 no marbles = grey
    q(root, 'marble-push')?.click();
    expect(q(root, 'marble-toast')?.textContent).toBe('No marbles - play a run');
    expect(play).toHaveBeenCalledWith('denied');
    expect(session.marbleModel().marbles).toBe(0);
  });
  it('MM-R4 / MM-R13 a tap spends one marble, saves first, lights one pocket and shows the result', () => {
    const { root, session, balance, clock } = mount({ marbles: 1 });
    const before = session.marbleModel().marbles;
    q(root, 'marble-push')?.click();
    expect(session.marbleModel().marbles).toBe(before - balance.marbleMachine.shotCost);
    clock.advance(LAND_MS);
    expect(root.querySelectorAll('.mm-pocket.is-lit').length).toBe(1);
    expect(q(root, 'marble-result')?.textContent).toMatch(/coins|skin/i);
  });
  it('MM-R4 landing light clears after ui.marble.landingLightMs', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    clock.advance(LAND_MS);
    expect(root.querySelectorAll('.mm-pocket.is-lit').length).toBe(1);
    clock.advance(balance.ui.marble.landingLightMs + 1);
    expect(root.querySelectorAll('.mm-pocket.is-lit').length).toBe(0);
  });
});

describe('MM-R42 sparks', () => {
  const sparksOf = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLImageElement>('[data-qa="marble-spark"]'));
  const srcNo = (s: HTMLImageElement) => Number(/spark-?(\d)/.exec(s.getAttribute('src') ?? '')?.[1] ?? 0);
  it('MM-R42 hits show sparks from a pool of ui.marble.sparkPool, frames 1..4 in order, then hide', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    expect(sparksOf(root)).toHaveLength(balance.ui.marble.sparkPool);
    expect(sparksOf(root).every(s => s.hidden)).toBe(true);
    const seen = new Set<number>();
    for (let i = 0; i < 200 && clock.now() < LAND_MS; i++) {
      clock.advance(8);
      for (const s of sparksOf(root)) if (!s.hidden) seen.add(srcNo(s));
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4]);
    clock.advance(LAND_MS);
    expect(sparksOf(root).every(s => s.hidden)).toBe(true);
  });
  it('MM-R42 the CSS hides a [hidden] spark despite .mm-machine img display:block', () => {
    expect(cssRule(/^\.mm-machine \.mm-spark\[hidden\]/m)).toMatch(/display:\s*none/);
  });
  const bodies = { pegs: PEG_POSITIONS, pegRadius: MARBLE_LAYOUT.pegs.radius, bumpers: BUMPERS };
  const centreOf = (img: HTMLImageElement) => {
    const m = /translate\(([-\d.]+)%, ([-\d.]+)%\)/.exec(img.style.transform)!;
    return { x: (Number(m[1]) / 100) * SPARK.size + SPARK.size / 2, y: (Number(m[2]) / 100) * SPARK.size + SPARK.size / 2 };
  };
  it('MM-R42 a spark is centred on its contact point and uses SPARK.frames images', () => {
    expect(SPARK.frames).toBe(4);
    const { root, clock } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    let seen: HTMLImageElement | undefined;
    for (let i = 0; i < 200 && !seen && clock.now() < LAND_MS; i++) { clock.advance(8); seen = sparksOf(root).find(s => !s.hidden); }
    expect(seen).toBeDefined();
    const shot = fakeShot(0);
    const c = centreOf(seen!);
    const ok = shot.hits.map(h => hitContactPoint(h, shot.frames, bodies)!).some(p => Math.abs(p.x - c.x) < 0.01 && Math.abs(p.y - c.y) < 0.01);
    expect(ok).toBe(true);
  });
  it('MM-R42 more simultaneous hits than the pool recycles the OLDEST slot, never grows the pool', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    const pool = balance.ui.marble.sparkPool;
    const many = { ...fakeShot(0), hits: Array.from({ length: pool + 1 }, (_, i) => ({ frame: 3, kind: 'peg' as const, id: i })) };
    vi.mocked(simulateShot).mockImplementation(() => many);
    q(root, 'marble-push')?.click();
    const first = sparksOf(root)[0]!;
    let peak = 0;
    for (let i = 0; i < 200 && clock.now() < LAND_MS; i++) {
      clock.advance(8);
      peak = Math.max(peak, sparksOf(root).filter(s => !s.hidden).length);
      if (i === 0) expect(first.style.transform).toBe('');
    }
    // pool+1 hits in one tick: slot 0 took the first hit, then was reused by the newest one (peg id pool)
    const newest = hitContactPoint(many.hits[pool]!, many.frames, bodies)!;
    expect(centreOf(first).x).toBeCloseTo(newest.x, 1);
    expect(centreOf(first).y).toBeCloseTo(newest.y, 1);
    expect(peak).toBe(pool);
    expect(sparksOf(root)).toHaveLength(balance.ui.marble.sparkPool);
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
    const { root, session, play, clock } = mount({ marbles: 1 });
    const shoot = vi.spyOn(session, 'shoot');
    q(root, 'marble-push')?.click();
    clock.advance(LAND_MS);
    const shot = shoot.mock.results[0]?.value;
    expect(shot?.ok).toBe(true);
    const left = session.marbleModel().marbles;
    const expected = shot.reward.kind !== 'coins' ? 'celebrate' : left < 1 ? 'denied' : 'poke';
    expect(reaction(root)).toBe(expected);
    expect(play).toHaveBeenLastCalledWith(expected);
  });
  it('MM-R5 spending the last marble on coins shakes the head, never a grey hurt face; a grant pokes', () => {
    const { root, session, play, clock, balance } = mount({ marbles: 0 });
    q(root, 'marble-debug-marbles')?.click();
    while (session.marbleModel().marbles > 1) session.shoot();
    const realShoot = session.shoot.bind(session);
    // The real last shot spends the marble; only its reward is forced to a coin slot.
    vi.spyOn(session, 'shoot').mockImplementationOnce(() => {
      const r = realShoot();
      return r.ok ? { ...r, reward: { kind: 'coins', amount: 10 } } : r;
    });
    q(root, 'marble-push')?.click();
    clock.advance(planFor(0, balance.ui.marble).durationMs + 32); // just after the landing (the replay is shorter now that the lane keeps the launch speed)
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
    const { root, clock, balance, session } = mount({ marbles: 1 });
    const m = balance.ui.marble;
    // A long light makes the first shot's timer fire after the second landing (the replay is longer than the stock 900 ms light).
    m.landingLightMs = 3000;
    const replayMs = planFor(0, m).durationMs + 16; // real replay length plus one frame step
    const shoot = vi.spyOn(session, 'shoot');
    const lit = () => [...root.querySelectorAll('.mm-pocket')].flatMap((p, i) => (p.classList.contains('is-lit') ? [i] : []));
    q(root, 'marble-push')?.click();
    clock.advance(replayMs);
    expect(lit()).toEqual([shoot.mock.results[0]?.value.slot]);
    const firstTimerEnd = clock.now() + m.landingLightMs;
    q(root, 'marble-push')?.click();
    clock.advance(replayMs);
    expect(clock.now()).toBeLessThan(firstTimerEnd);
    expect(lit()).toEqual([shoot.mock.results[1]?.value.slot]);
    clock.advance(firstTimerEnd - clock.now() + 50); // past the first shot's original timer
    expect(lit()).toEqual([shoot.mock.results[1]?.value.slot]);
    clock.advance(m.landingLightMs);
    expect(lit()).toEqual([]);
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
    clock.advance(LAND_MS);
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
    expect(knob?.src).toMatch(/plunger-knob\.webp$/);
    expect(spring?.src).toMatch(/plunger-spring\.webp$/);
    const frame = root.querySelector('.mm-frame');
    expect(frame?.compareDocumentPosition(knob!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
  it('MM-R51 two rails are placed from RAILS between the pegs and the frame, the right one mirrored', () => {
    const { root } = mount({ marbles: 1 });
    const rails = Array.from(root.querySelectorAll<HTMLImageElement>('.mm-rail'));
    expect(rails).toHaveLength(RAILS.length);
    rails.forEach((img, i) => {
      expect(img.src).toMatch(/rail\.webp$/);
      expect(parseFloat(img.style.left)).toBeCloseTo((RAILS[i]!.art.x / 1019) * 100, 3);
      expect(parseFloat(img.style.top)).toBeCloseTo((RAILS[i]!.art.y / 1544) * 100, 3);
      expect(parseFloat(img.style.width)).toBeCloseTo((RAILS[i]!.art.w / 1019) * 100, 3);
      expect(img.style.transform).toBe(RAILS[i]!.mirrored ? 'scaleX(-1)' : '');
    });
    const lastPeg = root.querySelectorAll('.mm-peg')[PEG_POSITIONS.length - 1]!;
    expect(lastPeg.compareDocumentPosition(rails[0]!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(root.querySelector('.mm-frame')!.compareDocumentPosition(rails[0]!)).toBe(Node.DOCUMENT_POSITION_PRECEDING);
  });
  it('MM-R51 a rail hit sparks on the rail and plays the peg tick', () => {
    const { root, clock, synth } = mount({ marbles: 1 });
    const railShot = { ...fakeShot(0), hits: [{ frame: 3, kind: 'rail' as const, id: 0 }] };
    vi.mocked(simulateShot).mockImplementation(() => railShot);
    q(root, 'marble-push')?.click();
    clock.advance(LAND_MS);
    expect(synth.play.mock.calls.map(c => c[0]).filter(n => n === 'marblePeg')).toHaveLength(1);
    expect(Array.from(root.querySelectorAll<HTMLImageElement>('[data-qa="marble-spark"]')).some(s => s.style.transform !== '')).toBe(true);
  });
  it('MM-R50 the star layer is the frame cut, placed at STAR_LAYER, after the lane marble in DOM order', () => {
    const { root } = mount({ marbles: 1 });
    const star = root.querySelector('.mm-star') as HTMLImageElement | null;
    expect(star?.src).toMatch(/star\.webp$/);
    const pct = (v: number, of: number): number => (v / of) * 100;
    expect(parseFloat(star!.style.left)).toBeCloseTo(pct(STAR_LAYER.x, 1019), 3);
    expect(parseFloat(star!.style.top)).toBeCloseTo(pct(STAR_LAYER.y, 1544), 3);
    expect(parseFloat(star!.style.width)).toBeCloseTo(pct(STAR_LAYER.w, 1019), 3);
    expect(parseFloat(star!.style.height)).toBeCloseTo(pct(STAR_LAYER.h, 1544), 3);
    expect(q(root, 'marble-ball')!.compareDocumentPosition(star!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
    expect(css).toMatch(/\.mm-star\s*\{[^}]*z-index:\s*6/);
  });
});

describe('MM-R3 art loading and result text', () => {
  it('MM-R3 the machine stays hidden while the art loads and shows after artWaitMs; PUSH works meanwhile', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    const machine = root.querySelector('.mm-machine')!;
    expect(machine.classList.contains('is-loading')).toBe(true);
    q(root, 'marble-push')?.click(); // PUSH stays clickable while loading (visibility only)
    clock.advance(balance.ui.marble.artWaitMs);
    expect(machine.classList.contains('is-loading')).toBe(false);
  });
  it('MM-R8 a Mystery result shows the skin display name, not its id (written when the reveal closes)', () => {
    const { root, session, clock, balance } = mount({ marbles: 1 });
    const real = session.shoot.bind(session);
    vi.spyOn(session, 'shoot').mockImplementationOnce(() => {
      const r = real();
      return r.ok ? { ...r, reward: { kind: 'skin', skinId: 'ginger', rarity: 'common' } } : r;
    });
    q(root, 'marble-push')?.click();
    clock.advance(LAND_MS);
    expect(q(root, 'marble-result')?.textContent).toBe(''); // MM-R40 the status region does not spoil the reveal
    tapEggOpen(root, clock, balance);
    closeReveal(root, clock, balance);
    expect(q(root, 'marble-result')?.textContent).toContain(t('skin.ginger.name'));
    expect(q(root, 'marble-result')?.textContent).not.toContain('ginger');
  });
});

describe('MM-R40 / MM-R44 stylesheet cascade', () => {
  it('MM-R63 the pending name and Equip pill keep their space but are invisible and unfocusable (no layout jump)', () => {
    expect(CSS_TEXT).toMatch(/\.mm-reveal-name\.is-pending, \.mm-reveal-equip\.is-pending \{ visibility: hidden; \}/);
    expect(CSS_TEXT).toMatch(/\.mm-reveal-hero\[hidden\] \{ display: grid; visibility: hidden; \}/);
  });
  it('MM-R40 the reveal covers the screen despite .d4-scrim position:relative (scoped like the odds sheet)', () => {
    const body = cssRule(/^\.d4-screen\.mm-screen > \.mm-reveal\s*\{/m);
    expect(body).toMatch(/position:\s*absolute/);
    expect(body).toMatch(/inset:\s*0/);
    expect(body).toMatch(/z-index:\s*40/);
  });
  it('MM-R44 PUSH disables browser panning so a drifting finger does not cancel a hold', () => {
    expect(cssRule(/^\.mm-push\s*\{/m)).toMatch(/touch-action:\s*none/);
  });
});

describe('MM-R21..R27 replay', () => {
  it('MM-R21 / MM-R13 the marble is spent at once; light, coins, result and reaction wait for the landing', () => {
    const { root, session, clock, play } = mount({ marbles: 1 });
    const coinsBefore = q(root, 'marble-coins')?.textContent;
    const before = session.marbleModel().marbles;
    play.mockClear();
    q(root, 'marble-push')?.click();
    expect(q(root, 'marble-marbles')?.textContent).toContain(String(before - 1));
    expect(root.querySelectorAll('.mm-pocket.is-lit')).toHaveLength(0);
    expect(q(root, 'marble-result')?.textContent).toBe('');
    expect(q(root, 'marble-coins')?.textContent).toBe(coinsBefore);
    expect(play).not.toHaveBeenCalled();
    clock.advance(LAND_MS);
    expect(root.querySelectorAll('.mm-pocket.is-lit')).toHaveLength(1);
    expect(q(root, 'marble-result')?.textContent).toMatch(/coins|skin/i);
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('MM-R25 a second tap while a marble is in flight does nothing', () => {
    const { root, session, clock } = mount({ marbles: 1 });
    const shoot = vi.spyOn(session, 'shoot');
    q(root, 'marble-push')?.click();
    clock.advance(300);
    q(root, 'marble-push')?.click();
    expect(shoot).toHaveBeenCalledTimes(1);
    expect(q(root, 'marble-push')?.dataset.flight).toBe('true');
    expect(q(root, 'marble-push')?.dataset.state).toBe('pressed');
    expect(root.querySelector('.mm-push-image')?.getAttribute('src')).toContain('push-pressed-ready.webp'); // MM-R4 in flight it keeps its colour
    expect(q(root, 'marble-push')?.getAttribute('aria-disabled')).toBe('true');
    clock.advance(LAND_MS);
    expect(q(root, 'marble-push')?.dataset.flight).toBeUndefined();
    expect(q(root, 'marble-push')?.dataset.state).toBe('idle');
    expect(q(root, 'marble-push')?.getAttribute('aria-disabled')).toBe('false');
  });

  it('MM-R20 the replay uses the rolled slot and seed', () => {
    const { root, session } = mount({ marbles: 1 });
    const shoot = vi.spyOn(session, 'shoot');
    q(root, 'marble-push')?.click();
    const shot = shoot.mock.results[0]?.value;
    expect(simulateShot).toHaveBeenCalledWith(shot.slot, launchSeed(shot.slot, shot.seed));
  });

  it('MM-R22 the plunger compresses on the press and releases; the marble goes under the frame on the board', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    const spring = q(root, 'marble-plunger-spring') as HTMLImageElement;
    q(root, 'marble-push')?.click();
    clock.advance(16);
    expect(spring.src).toMatch(/plunger-spring-compressed\.webp$/);
    clock.advance(balance.ui.marble.springMs);
    expect(spring.src).toMatch(/plunger-spring\.webp$/);
    const ball = q(root, 'marble-ball')!;
    expect(ball.style.transform).toMatch(/^translate\(/);
    // Already 16 + springMs in; land 40 ms into the board phase (frame 2, still on the board).
    clock.advance(planFor(0, balance.ui.marble).boardStartMs - 16 - balance.ui.marble.springMs + 40);
    expect(ball.classList.contains('is-below')).toBe(true);
    clock.advance(LAND_MS);
    expect(ball.classList.contains('is-below')).toBe(false); // landed below the pocket top line, above the frame
  });

  it('MM-R21 bumpers and pegs swap to their hit sprites while flashing', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    const m = balance.ui.marble;
    q(root, 'marble-push')?.click();
    clock.advance(planFor(0, m).boardStartMs + 2 * (1000 / 60) + 1);
    expect(root.querySelector<HTMLImageElement>('.mm-bumper')?.src).toMatch(/bumper-mango-hit\.webp$/);
    clock.advance(1000 / 60);
    expect(root.querySelectorAll<HTMLImageElement>('.mm-peg')[4]?.src).toMatch(/peg-lit\.webp$/);
    clock.advance(LAND_MS);
    expect(root.querySelector<HTMLImageElement>('.mm-bumper')?.src).toMatch(/bumper-mango\.webp$/);
    expect(root.querySelectorAll<HTMLImageElement>('.mm-peg')[4]?.src).toMatch(/peg\.webp$/);
  });

  it('MM-R27 sounds: launch once, bumper per hit, pegs rate-limited, win on landing', () => {
    const { root, clock, synth } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    clock.advance(LAND_MS);
    const names = synth.play.mock.calls.map(c => c[0]);
    expect(names.filter(n => n === 'marbleLaunch')).toHaveLength(1);
    expect(names.filter(n => n === 'marbleBumper')).toHaveLength(1);
    expect(names.filter(n => n === 'marblePeg')).toHaveLength(1); // two peg hits on the same frame -> one tick
    expect(names.at(-1)).toBe('marbleWin');
  });

  it('MM-R22 the plunger spring src is written only when it changes: twice over a full replay', () => {
    const { root, clock } = mount({ marbles: 1 });
    const spring = q(root, 'marble-plunger-spring') as HTMLImageElement;
    const desc = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(spring), 'src')!;
    const writes: string[] = [];
    Object.defineProperty(spring, 'src', {
      configurable: true, get: () => desc.get!.call(spring), set: (v: string) => { writes.push(v); desc.set!.call(spring, v); },
    });
    q(root, 'marble-push')?.click();
    clock.advance(LAND_MS);
    expect(writes).toHaveLength(2);
    expect(writes[0]).toMatch(/plunger-spring-compressed\.webp$/);
    expect(writes[1]).toMatch(/plunger-spring\.webp$/);
  });

  it('MM-R20 a throwing simulation falls back to an immediate landing with the marble hidden', () => {
    vi.mocked(simulateShot).mockImplementation(() => { throw new Error('boom'); });
    const { root } = mount({ marbles: 1 });
    expect(() => q(root, 'marble-push')?.click()).not.toThrow();
    expect(root.querySelectorAll('.mm-pocket.is-lit')).toHaveLength(1);
    expect(q(root, 'marble-result')?.textContent).toMatch(/coins|skin/i);
    expect(q(root, 'marble-ball')?.hidden).toBe(true);
  });

  it('MM-R20 when the simulation finds no trajectory the landing shows at once', () => {
    vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot, false));
    const { root } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    expect(root.querySelectorAll('.mm-pocket.is-lit')).toHaveLength(1);
    expect(q(root, 'marble-result')?.textContent).toMatch(/coins|skin/i);
  });

  it('MM-R26 a hidden tab pauses the loop; visible again finishes the shot at once', () => {
    const { root, clock, synth } = mount({ marbles: 1 });
    const setVisibility = (value: 'hidden' | 'visible') => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    const lit = () => root.querySelectorAll('.mm-pocket.is-lit').length;
    const wins = () => synth.play.mock.calls.filter(c => c[0] === 'marbleWin').length;
    q(root, 'marble-push')?.click();
    clock.advance(300);
    const pendingBefore = clock.pending();
    setVisibility('hidden');
    expect(clock.pending()).toBe(pendingBefore - 1); // the flight rAF is cancelled
    clock.advance(LAND_MS);
    expect(lit()).toBe(0);
    expect(wins()).toBe(0);
    setVisibility('visible');
    expect(lit()).toBe(1);
    expect(wins()).toBe(1);
    setVisibility('visible');
    expect(wins()).toBe(1);
    expect(lit()).toBe(1);
  });

  it('MM-R13 leaving mid-flight cancels the loop and keeps the saved result', () => {
    const { clock, cleanup, session, root } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    const after = session.marbleModel();
    clock.advance(300);
    cleanup();
    expect(clock.pending()).toBe(0);
    expect(session.marbleModel()).toEqual(after);
  });
});

// Lands one shot with a forced reward and returns the burst helpers.
function landWith(reward: unknown, opts: { reduced?: boolean; bump?: (s: ReturnType<typeof mount>['session']) => void; midFlight?: (c: ReturnType<typeof mount>) => void } = {}) {
  const ctx = mount({ marbles: 1 });
  if (opts.reduced) ctx.root.classList.add('reduced-motion');
  const real = ctx.session.shoot.bind(ctx.session);
  vi.spyOn(ctx.session, 'shoot').mockImplementationOnce(() => {
    const r = real();
    opts.bump?.(ctx.session);
    return r.ok ? { ...r, reward } as typeof r : r;
  });
  q(ctx.root, 'marble-push')?.click();
  if (opts.midFlight) { ctx.clock.advance(100); opts.midFlight(ctx); }
  const burst = () => q(ctx.root, 'marble-coin-burst') as HTMLImageElement | null;
  for (let i = 0; i < 200 && !burst() && !q(ctx.root, 'marble-result')?.textContent && !q(ctx.root, 'marble-reveal'); i++) ctx.clock.advance(16);
  return { ...ctx, burst };
}

describe('MM-R8 coin burst', () => {
  const coins = { kind: 'coins', amount: 10 };
  it('MM-R8 a coins landing plays frames 1, 2, 3 above the winning pocket, then fades and is removed', () => {
    const { root, clock, balance, burst } = landWith(coins);
    const m = balance.ui.marble;
    expect(burst()?.src).toMatch(/coin-burst-1\.webp$/);
    clock.advance(m.coinBurstFrameMs - 1);
    expect(burst()?.src).toMatch(/coin-burst-1\.webp$/);
    clock.advance(1);
    expect(burst()?.src).toMatch(/coin-burst-2\.webp$/);
    clock.advance(m.coinBurstFrameMs);
    expect(burst()?.src).toMatch(/coin-burst-3\.webp$/);
    expect(burst()?.classList.contains('is-fading')).toBe(false);
    clock.advance(m.coinBurstFrameMs);
    expect(burst()?.classList.contains('is-fading')).toBe(true);
    clock.advance(m.coinBurstFadeMs - 1);
    expect(burst()).not.toBeNull();
    clock.advance(1);
    expect(burst()).toBeNull();
    expect(root.querySelectorAll('[data-qa="marble-coin-burst"]')).toHaveLength(0);
  });
  it('MM-R8 the burst is as wide as COIN_BURST.scale pockets and centred on the pocket top edge', () => {
    const { root, burst } = landWith(coins);
    const slot = POCKET_RECTS.findIndex((_, i) => q(root, `marble-pocket-${i}`)?.classList.contains('is-lit'));
    const pocket = POCKET_RECTS[slot];
    expect(pct(burst()?.style.width)).toBeCloseTo((COIN_BURST.scale * pocket.w / 1019) * 100, 1);
    expect(pct(burst()?.style.left)).toBeCloseTo(((pocket.x + pocket.w / 2) / 1019) * 100, 1);
    expect(pct(burst()?.style.top)).toBeCloseTo((pocket.y / 1544) * 100, 1);
  });
  it('MM-R8 a skin landing shows no burst', () => {
    const { root, clock } = landWith({ kind: 'skin', skinId: 'ginger', rarity: 'common' });
    clock.advance(50);
    expect(q(root, 'marble-coin-burst')).toBeNull();
  });
  it('MM-R8 Reduced Motion shows frame 3 only, then fades', () => {
    const { burst, clock, balance } = landWith(coins, { reduced: true });
    expect(burst()?.src).toMatch(/coin-burst-3\.webp$/);
    clock.advance(balance.ui.marble.coinBurstFrameMs);
    expect(burst()?.src).toMatch(/coin-burst-3\.webp$/);
    expect(burst()?.classList.contains('is-fading')).toBe(true);
  });
  it('MM-R8 dispose mid-burst leaves no pending timers', () => {
    const { clock, cleanup, burst } = landWith(coins);
    clock.advance(50);
    expect(burst()).not.toBeNull();
    cleanup();
    expect(clock.pending()).toBe(0);
  });
  it('MM-R8 the next shot clears a burst that is still playing', () => {
    const { root, clock, session } = landWith(coins);
    clock.advance(40);
    session.debugAddMarbles();
    q(root, 'marble-push')?.click();
    expect(q(root, 'marble-coin-burst')).toBeNull();
  });
});

describe('MM-R4 PUSH squash, bounce and ripple', () => {
  const fire = (node: HTMLElement | null, type: string) => node?.dispatchEvent(new Event(type, { bubbles: true }));
  it('MM-R4 pointerdown squashes and pointerup swaps to a bounce that clears after pushBounceMs', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    const push = q(root, 'marble-push')!;
    fire(push, 'pointerdown');
    expect(push.classList.contains('is-squash')).toBe(true);
    fire(push, 'pointerup');
    expect(push.classList.contains('is-squash')).toBe(false);
    expect(push.classList.contains('is-bounce')).toBe(true);
    clock.advance(balance.ui.marble.pushBounceMs - 1);
    expect(push.classList.contains('is-bounce')).toBe(true);
    clock.advance(1);
    expect(push.classList.contains('is-bounce')).toBe(false);
  });
  it('MM-R4 pointercancel and pointerleave also release the squash', () => {
    const { root } = mount({ marbles: 1 });
    const push = q(root, 'marble-push')!;
    for (const ev of ['pointercancel', 'pointerleave']) {
      fire(push, 'pointerdown');
      fire(push, ev);
      expect(push.classList.contains('is-squash')).toBe(false);
      expect(push.classList.contains('is-bounce')).toBe(true);
    }
  });
  it('MM-R4 a disabled PUSH does not squash and an in-flight PUSH does not squash', () => {
    const off = mount({ marbles: 0 });
    fire(q(off.root, 'marble-push'), 'pointerdown');
    expect(q(off.root, 'marble-push')?.classList.contains('is-squash')).toBe(false);
    const on = mount({ marbles: 1 });
    q(on.root, 'marble-push')?.click();
    fire(q(on.root, 'marble-push'), 'pointerdown');
    expect(q(on.root, 'marble-push')?.classList.contains('is-squash')).toBe(false);
  });
  it('MM-R4 an accepted shot adds exactly one ripple that is removed after pushRippleMs', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    const ripples = () => root.querySelectorAll('[data-qa="marble-push-ripple"]');
    q(root, 'marble-push')?.click();
    expect(ripples()).toHaveLength(1);
    expect(ripples()[0].parentElement).toBe(q(root, 'marble-push'));
    clock.advance(balance.ui.marble.pushRippleMs - 1);
    expect(ripples()).toHaveLength(1);
    clock.advance(1);
    expect(ripples()).toHaveLength(0);
  });
  it('MM-R4 a disabled tap and an in-flight tap add no ripple', () => {
    const off = mount({ marbles: 0 });
    q(off.root, 'marble-push')?.click();
    expect(off.root.querySelectorAll('[data-qa="marble-push-ripple"]')).toHaveLength(0);
    const on = mount({ marbles: 1 });
    q(on.root, 'marble-push')?.click();
    on.clock.advance(100);
    q(on.root, 'marble-push')?.click();
    expect(on.root.querySelectorAll('[data-qa="marble-push-ripple"]')).toHaveLength(1);
  });
  it('MM-R4 Reduced Motion: no squash, no bounce, no ripple', () => {
    const { root } = mount({ marbles: 1 });
    root.classList.add('reduced-motion');
    const push = q(root, 'marble-push')!;
    fire(push, 'pointerdown');
    fire(push, 'pointerup');
    expect(push.classList.contains('is-squash') || push.classList.contains('is-bounce')).toBe(false);
    push.click();
    expect(root.querySelectorAll('[data-qa="marble-push-ripple"]')).toHaveLength(0);
  });
  it('MM-R4 dispose mid-bounce and mid-ripple leaves no pending timers', () => {
    const { root, clock, cleanup } = mount({ marbles: 1 });
    const push = q(root, 'marble-push')!;
    fire(push, 'pointerdown');
    fire(push, 'pointerup');
    push.click();
    clock.advance(50);
    cleanup();
    expect(clock.pending()).toBe(0);
  });
});

const ptr = (el: HTMLElement | null, type: string) =>
  el?.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, bubbles: true, cancelable: true }));
describe('MM-R45 Reduce Motion', () => {
  it('MM-R45 a reduced shot never simulates and lands at once with the pocket light', () => {
    const ctx = mount({ marbles: 1 });
    ctx.root.classList.add('reduced-motion');
    const real = ctx.session.shoot.bind(ctx.session);
    vi.spyOn(ctx.session, 'shoot').mockImplementation(() => {
      const r = real();
      return r.ok ? { ...r, reward: { kind: 'coins', amount: 10 } } : r;
    });
    vi.mocked(simulateShot).mockClear();
    q(ctx.root, 'marble-push')?.click();
    expect(simulateShot).not.toHaveBeenCalled();
    expect(ctx.root.querySelectorAll('.mm-pocket.is-lit').length).toBe(1);
    expect((q(ctx.root, 'marble-ball') as HTMLElement).hidden).toBe(true);
  });
  it('MM-R45 auto-fire under Reduce Motion uses the longer gap', () => {
    const ctx = mount({ marbles: 1 });
    ctx.root.classList.add('reduced-motion');
    const real = ctx.session.shoot.bind(ctx.session);
    vi.spyOn(ctx.session, 'shoot').mockImplementation(() => {
      const r = real();
      return r.ok ? { ...r, reward: { kind: 'coins', amount: 10 } } : r;
    });
    const m = ctx.balance.ui.marble;
    const start = ctx.session.marbleModel().marbles;
    ptr(q(ctx.root, 'marble-push'), 'pointerdown');
    ctx.clock.advance(m.holdMs);
    expect(ctx.session.marbleModel().marbles).toBe(start - 1);
    ctx.clock.advance(m.autoFireGapMs);
    expect(ctx.session.marbleModel().marbles).toBe(start - 1);
    ctx.clock.advance(m.autoFireGapReducedMs - m.autoFireGapMs);
    expect(ctx.session.marbleModel().marbles).toBe(start - 2);
  });
});

describe('MM-R44 auto-fire', () => {
  it('MM-R44 holding PUSH fires, then fires again after each landing while held', () => {
    const { root, session, clock, balance } = mount({ marbles: 1 });
    const m = balance.ui.marble;
    const start = session.marbleModel().marbles;
    ptr(q(root, 'marble-push'), 'pointerdown');
    clock.advance(m.holdMs);
    expect(session.marbleModel().marbles).toBe(start - 1);
    clock.advance(LAND_MS + m.autoFireGapMs);
    expect(session.marbleModel().marbles).toBe(start - 2);
    ptr(q(root, 'marble-push'), 'pointerup');
    clock.advance((LAND_MS + m.autoFireGapMs) * 2);
    expect(session.marbleModel().marbles).toBe(start - 2);
  });
  it('MM-R44 a quick tap fires exactly one shot (pointerup plus its click)', () => {
    const { root, session } = mount({ marbles: 1 });
    const start = session.marbleModel().marbles;
    const push = q(root, 'marble-push');
    ptr(push, 'pointerdown'); ptr(push, 'pointerup');
    push?.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    expect(session.marbleModel().marbles).toBe(start - 1);
  });
  const awaitLanding = (root: HTMLElement, clock: FakeClock): void => {
    for (let i = 0; i < 200 && !q(root, 'marble-result')?.textContent && !q(root, 'marble-reveal'); i++) clock.advance(16);
    expect(q(root, 'marble-result')?.textContent).toBeTruthy();
  };
  it('MM-R44 opening then closing the odds sheet while still held does not resume auto-fire', () => {
    const { root, session, clock, balance } = mount({ marbles: 1 });
    const m = balance.ui.marble;
    ptr(q(root, 'marble-push'), 'pointerdown');
    clock.advance(m.holdMs);
    const afterFirst = session.marbleModel().marbles;
    awaitLanding(root, clock);
    q(root, 'marble-info')?.click();
    q(root, 'marble-odds-close')?.click();
    clock.advance((LAND_MS + m.autoFireGapMs) * 3);
    expect(session.marbleModel().marbles).toBe(afterFirst);
  });
  it('MM-R44 hiding the tab stops auto-fire', () => {
    try {
      const { root, session, clock, balance } = mount({ marbles: 1 });
      const m = balance.ui.marble;
      ptr(q(root, 'marble-push'), 'pointerdown');
      clock.advance(m.holdMs);
      const afterFirst = session.marbleModel().marbles;
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' }); document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' }); document.dispatchEvent(new Event('visibilitychange'));
      clock.advance((LAND_MS + m.autoFireGapMs) * 3);
      expect(session.marbleModel().marbles).toBe(afterFirst);
    } finally { Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' }); }
  });
  it('MM-R44 window blur, pointercancel and lostpointercapture during a hold stop auto-fire', () => {
    for (const stop of ['blur', 'pointercancel', 'lostpointercapture'] as const) {
      const { root, session, clock, balance } = mount({ marbles: 1 });
      const m = balance.ui.marble;
      ptr(q(root, 'marble-push'), 'pointerdown');
      clock.advance(m.holdMs);
      const afterFirst = session.marbleModel().marbles;
      awaitLanding(root, clock);
      if (stop === 'blur') window.dispatchEvent(new Event('blur')); else ptr(q(root, 'marble-push'), stop);
      clock.advance((LAND_MS + m.autoFireGapMs) * 3);
      expect(session.marbleModel().marbles, stop).toBe(afterFirst);
    }
  });
  it('MM-R44 a hold at 0 marbles shows the deny toast once and schedules no repeat', () => {
    const { root, session, clock, balance } = mount();
    const m = balance.ui.marble;
    expect(session.marbleModel().marbles).toBe(0);
    ptr(q(root, 'marble-push'), 'pointerdown');
    clock.advance(m.holdMs);
    const toast = q(root, 'marble-toast')?.textContent;
    expect(toast).toBeTruthy();
    clock.advance(m.autoFireGapMs * 3);
    expect(session.marbleModel().marbles).toBe(0);
    expect(q(root, 'marble-toast')?.textContent).toBe(toast);
    ptr(q(root, 'marble-push'), 'pointerup');
    expect(q(root, 'marble-toast')?.textContent).toBe(toast);
  });
  it('MM-R44 auto-fire stops at 0 marbles without a deny toast', () => {
    const { root, session, clock, balance } = mount({ marbles: 1 });
    const m = balance.ui.marble;
    // leave exactly 2 marbles
    while (session.marbleModel().marbles > 2) session.shoot();
    expect(session.marbleModel().marbles).toBe(2);
    ptr(q(root, 'marble-push'), 'pointerdown');
    clock.advance(m.holdMs + (LAND_MS + m.autoFireGapMs) * 4);
    expect(session.marbleModel().marbles).toBe(0);
    expect(q(root, 'marble-toast')?.textContent).toBe('');
  });
  it('MM-R44 dispose during a hold leaves no timers', () => {
    const { root, clock, cleanup, balance } = mount({ marbles: 1 });
    ptr(q(root, 'marble-push'), 'pointerdown');
    clock.advance(balance.ui.marble.holdMs + 100);
    cleanup();
    expect(clock.pending()).toBe(0);
  });
});

describe('MM-R40 / MM-R41 reveal on the screen', () => {
  const skinReward = { kind: 'skin', skinId: 'ginger', rarity: 'common' };
  const dupReward = { kind: 'duplicate', rarity: 'common', amount: 25 };
  const openCard = (ctx: ReturnType<typeof landWith>) => tapEggOpen(ctx.root, ctx.clock, ctx.balance);
  it('MM-R40 a skin landing opens the reveal, plays skinGet at the pop and blocks PUSH until closed', () => {
    const ctx = landWith(skinReward);
    expect(q(ctx.root, 'marble-reveal')).not.toBeNull();
    expect(q(ctx.root, 'marble-push')?.getAttribute('aria-disabled')).toBe('true');
    const before = ctx.session.marbleModel().marbles;
    q(ctx.root, 'marble-push')?.click();
    expect(ctx.session.marbleModel().marbles).toBe(before);
    openCard(ctx);
    expect(ctx.synth.play).toHaveBeenCalledWith('skinGet', expect.stringMatching(/^(common|rare|epic)$/)); // SKV-R4 the tier, not the skin id
    expect(ctx.play).not.toHaveBeenCalledWith('celebrate'); // META3-R42 no mascot in the reveal
    closeReveal(ctx.root, ctx.clock, ctx.balance);
    expect(q(ctx.root, 'marble-reveal')).toBeNull();
    expect(q(ctx.root, 'marble-push')?.getAttribute('aria-disabled')).toBe('false');
  });
  it('MM-R63 Equip equips the skin and moves the mascot slot to it, without closing the reveal', () => {
    // META3-R48 the reveal binds the rig only to a portrait it can measure; happy-dom has no image decoding or canvas
    const opaque = { drawImage: () => {}, getImageData: () => ({ data: new Uint8ClampedArray(128 * 128 * 4).fill(255) }) };
    const spies = [
      vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(512),
      vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(512),
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(opaque as unknown as CanvasRenderingContext2D),
    ];
    const ctx = landWith(skinReward);
    openCard(ctx);
    ctx.clock.advance(ctx.balance.ui.skinReveal.performDelayMs); // the live rig holds the slot
    for (const s of spies) s.mockRestore();
    vi.spyOn(ctx.session, 'equipSkin').mockReturnValue(true);
    q(ctx.root, 'marble-reveal-equip')?.click();
    expect(ctx.session.equipSkin).toHaveBeenCalledWith('ginger');
    expect(ctx.setSlot).toHaveBeenLastCalledWith(expect.objectContaining({ skin: 'ginger' }));
    expect(ctx.synth.play).toHaveBeenCalledWith('uiTap');
    ctx.clock.advance(ctx.balance.ui.marble.closeFadeMs * 2);
    expect(q(ctx.root, 'marble-reveal')).not.toBeNull(); // still open
    expect(q(ctx.root, 'marble-push')?.getAttribute('aria-disabled')).toBe('true');
    closeReveal(ctx.root, ctx.clock, ctx.balance);
    expect(q(ctx.root, 'marble-reveal')).toBeNull();
    expect(q(ctx.root, 'marble-push')?.getAttribute('aria-disabled')).toBe('false');
  });
  it('MM-R65 META3-R42 a Rare skin: the reveal is golden and no mascot celebrates', () => {
    const ctx = landWith({ kind: 'skin', skinId: 'ginger', rarity: 'rare' });
    expect(q(ctx.root, 'marble-reveal')?.classList.contains('is-rare')).toBe(true);
    tapEggOpen(ctx.root, ctx.clock, ctx.balance, true);
    ctx.clock.advance(2000);
    expect(ctx.play.mock.calls.filter(c => c[0] === 'celebrate')).toHaveLength(0);
  });
  it('MM-R64 a duplicate defers the coin chip and the burst until the coins have landed and the reveal closes (a tap skips and snaps)', () => {
    let after = 0;
    const ctx = landWith(dupReward, { bump: sess => { grant(sess); after = sess.marbleModel().coins; } });
    const chip = () => q(ctx.root, 'marble-coins')?.querySelector('.d4-num')?.textContent;
    const shown = chip();
    expect(after).toBeGreaterThan(Number(shown)); // the session really paid the coins
    ctx.clock.advance(ctx.balance.ui.marble.landEggDelayMs + ctx.balance.ui.marble.landEggMs);
    expect(chip()).toBe(shown);
    openCard(ctx); // the egg opens: the owned skin shows, the counter still holds
    expect(ctx.burst()).toBeNull();
    expect(chip()).toBe(shown);
    expect(ctx.synth.play).not.toHaveBeenCalledWith('skinGet', expect.any(String));
    closeReveal(ctx.root, ctx.clock, ctx.balance); // tap skips: snapped to the final value, closes after the skip fade
    ctx.clock.advance(ctx.balance.ui.marble.skipFadeMs);
    expect(chip()).toBe(String(after));
    expect(ctx.burst()).toBeNull(); // the coin flight replaced the pocket burst
    ctx.clock.advance(2000);
    expect(chip()).toBe(String(after));
  });
  it('MM-R64 the counter ticks up as the coins land (pulse class), then holds the final value after the auto-close', () => {
    let after = 0;
    const ctx = landWith(dupReward, { bump: sess => { grant(sess); after = sess.marbleModel().coins; } });
    const m = ctx.balance.ui.marble;
    const chip = () => q(ctx.root, 'marble-coins');
    const shown = Number(chip()?.querySelector('.d4-num')?.textContent);
    expect(ctx.root.classList.contains('is-revealing') || ctx.root.querySelector('.mm-screen.is-revealing, .is-revealing') !== null).toBe(true);
    ctx.clock.advance(m.landEggDelayMs + m.landEggMs);
    for (let i = 0; i < m.eggTaps; i++) { q(ctx.root, 'marble-reveal-egg-btn')?.click(); ctx.clock.advance(m.eggTapShakeMs); }
    ctx.clock.advance(m.preBoomMs + ctx.balance.ui.skinReveal.boomPauseMs + m.dupHoldMs + m.dupCoinFlyMs + 400); // the first coins have landed
    const mid = Number(chip()?.querySelector('.d4-num')?.textContent);
    expect(mid).toBeGreaterThan(shown);
    expect(mid).toBeLessThanOrEqual(after);
    expect(chip()?.classList.contains('is-pulse')).toBe(true);
    ctx.clock.advance(m.dupAutoCloseMs + m.dupFadeMs + 1000);
    expect(q(ctx.root, 'marble-reveal')).toBeNull();
    expect(chip()?.querySelector('.d4-num')?.textContent).toBe(String(after));
    expect(chip()?.classList.contains('is-pulse')).toBe(false);
    expect(ctx.root.querySelector('.is-revealing')).toBeNull();
  });
  it('MM-R40 the odds sheet cannot open during a reveal', () => {
    const ctx = landWith(skinReward);
    q(ctx.root, 'marble-info')?.click();
    expect(q(ctx.root, 'marble-odds-sheet')).toBeNull();
  });
  it('MM-R40 leaving with the reveal open removes it and leaves no timers', () => {
    const ctx = landWith(skinReward);
    ctx.cleanup();
    expect(ctx.clock.pending()).toBe(0);
    expect(document.querySelector('[data-qa="marble-reveal"]')).toBeNull();
  });
});

describe('MM-R40 reveal on the screen: interaction safety', () => {
  const skinReward = { kind: 'skin', skinId: 'ginger', rarity: 'common' };
  const inertOf = (root: HTMLElement) => [root.querySelector<HTMLElement>('.mm-top')!, root.querySelector<HTMLElement>('.mm-machine-stage')!];
  const setVisibility = (value: 'hidden' | 'visible') => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  it('MM-R40 an odds sheet open during the flight is closed when a Mystery lands', () => {
    const ctx = landWith(skinReward, { midFlight: c => q(c.root, 'marble-info')?.click() });
    expect(q(ctx.root, 'marble-odds-sheet')).toBeNull();
    expect(q(ctx.root, 'marble-reveal')).not.toBeNull();
  });
  it('MM-R40 the top row and machine are inert while the reveal is open and restored on close', () => {
    const ctx = landWith(skinReward);
    const [top, stage] = inertOf(ctx.root);
    expect(top?.inert).toBe(true); expect(stage?.inert).toBe(true);
    tapEggOpen(ctx.root, ctx.clock, ctx.balance);
    closeReveal(ctx.root, ctx.clock, ctx.balance);
    expect(top?.inert).toBe(false); expect(stage?.inert).toBe(false);
  });
  it('MM-R40 leaving with the reveal open restores inert', () => {
    const ctx = landWith(skinReward);
    const [top, stage] = inertOf(ctx.root);
    ctx.cleanup();
    expect(top?.inert).toBe(false); expect(stage?.inert).toBe(false);
  });
  it('MM-R55 a hidden tab while the egg waits for taps: it keeps waiting, then the taps, BOOM and fanfare still happen', () => {
    const ctx = landWith(skinReward);
    setVisibility('hidden');
    setVisibility('visible');
    expect(q(ctx.root, 'marble-reveal-egg-btn')).not.toBeNull();
    ctx.clock.advance(5000);
    expect(ctx.synth.play).not.toHaveBeenCalledWith('skinGet', expect.any(String));
    tapEggOpen(ctx.root, ctx.clock, ctx.balance);
    expect(q(ctx.root, 'marble-reveal-egg-btn')).toBeNull();
    expect(ctx.synth.play).toHaveBeenCalledWith('skinGet', expect.any(String));
  });
  it('MM-R26 a Mystery that lands while the tab is hidden gets its normal tap-to-open and pop when visible again', () => {
    const ctx = mount({ marbles: 1 });
    const real = ctx.session.shoot.bind(ctx.session);
    vi.spyOn(ctx.session, 'shoot').mockImplementationOnce(() => { const r = real(); return r.ok ? { ...r, reward: skinReward } as typeof r : r; });
    q(ctx.root, 'marble-push')?.click();
    ctx.clock.advance(300);
    setVisibility('hidden');
    ctx.clock.advance(LAND_MS);
    setVisibility('visible');
    expect(q(ctx.root, 'marble-reveal')).not.toBeNull();
    expect(q(ctx.root, 'marble-reveal-egg-btn')).not.toBeNull();
    expect(ctx.synth.play).not.toHaveBeenCalledWith('skinGet', expect.any(String));
    ctx.clock.advance(5000);
    expect(q(ctx.root, 'marble-reveal-egg-btn')).not.toBeNull(); // MM-R55 it waits for the taps
    tapEggOpen(ctx.root, ctx.clock, ctx.balance);
    expect(q(ctx.root, 'marble-reveal-egg-btn')).toBeNull();
    expect(ctx.synth.play).toHaveBeenCalledWith('skinGet', expect.any(String));
  });
  it('MM-R45 Reduce Motion shows the card at once, with the fanfare', () => {
    const ctx = landWith(skinReward, { reduced: true });
    expect(q(ctx.root, 'marble-reveal-egg-btn')).toBeNull();
    expect(ctx.synth.play).toHaveBeenCalledWith('skinGet', expect.any(String));
  });
  it('META3-R42 the mascot never celebrates during a reveal', () => {
    const ctx = landWith(skinReward);
    tapEggOpen(ctx.root, ctx.clock, ctx.balance);
    ctx.clock.advance(1000);
    closeReveal(ctx.root, ctx.clock, ctx.balance);
    expect(ctx.play.mock.calls.filter(c => c[0] === 'celebrate')).toHaveLength(0);
  });
  it('MM-R44 a held PUSH that lands on Mystery does not repeat while open or after close', () => {
    const ctx = mount({ marbles: 1 });
    const m = ctx.balance.ui.marble;
    const real = ctx.session.shoot.bind(ctx.session);
    vi.spyOn(ctx.session, 'shoot').mockImplementationOnce(() => { const r = real(); return r.ok ? { ...r, reward: skinReward } as typeof r : r; });
    const push = q(ctx.root, 'marble-push');
    ptr(push, 'pointerdown');
    ctx.clock.advance(m.holdMs);
    for (let i = 0; i < 200 && !q(ctx.root, 'marble-result')?.textContent && !q(ctx.root, 'marble-reveal'); i++) ctx.clock.advance(16);
    const left = ctx.session.marbleModel().marbles;
    expect(q(ctx.root, 'marble-reveal')).not.toBeNull();
    ctx.clock.advance((LAND_MS + m.autoFireGapMs) * 3); // MM-R55 auto-fire stays stopped while the egg waits for taps
    expect(ctx.session.marbleModel().marbles).toBe(left);
    expect(q(ctx.root, 'marble-reveal-egg-btn')).not.toBeNull();
    tapEggOpen(ctx.root, ctx.clock, ctx.balance);
    ctx.clock.advance((LAND_MS + m.autoFireGapMs) * 3);
    expect(ctx.session.marbleModel().marbles).toBe(left);
    closeReveal(ctx.root, ctx.clock, ctx.balance);
    ctx.clock.advance((LAND_MS + m.autoFireGapMs) * 3);
    expect(ctx.session.marbleModel().marbles).toBe(left);
  });
});

describe('MM-R40 / MM-R64 review fixes on the screen', () => {
  it('MM-R40 after a duplicate (screen-reader-only result line) a later coins result line is visible again', () => {
    const ctx = landWith({ kind: 'duplicate', rarity: 'common', amount: 25 });
    tapEggOpen(ctx.root, ctx.clock, ctx.balance);
    closeReveal(ctx.root, ctx.clock, ctx.balance);
    ctx.clock.advance(ctx.balance.ui.marble.skipFadeMs + 100);
    expect(q(ctx.root, 'marble-result')?.classList.contains('d4-sr-only')).toBe(true);
    ctx.session.debugAddMarbles();
    vi.spyOn(ctx.session, 'shoot').mockImplementationOnce(() => ({ ok: true, reward: { kind: 'coins', amount: 10 } } as never));
    q(ctx.root, 'marble-push')?.click();
    expect(q(ctx.root, 'marble-result')?.classList.contains('d4-sr-only')).toBe(false);
  });
});

// I18N-R9 layout sweep 2026-12-20: labels longer than "PUSH" + 2 letters shrink so the pill stays on the button face.
describe('I18N-R9 PUSH label fit', () => {
  it('I18N-R9 marks long PUSH labels compact (de SCHIEBEN, pt EMPURRAR), keeps short ones', async () => {
    const { pushLabelIsLong } = await import('../../../src/game/dom/screens/marbleScreen');
    expect(['PUSH', 'ĐẨY', 'DORONG', 'SCHIEBEN', 'EMPURRAR', 'POUSSER'].map(pushLabelIsLong)).toEqual([false, false, false, true, true, true]);
  });
  it('I18N-R9 the compact PUSH label rule exists in the marble CSS', () => {
    expect(readFileSync('src/game/dom/styles/marble.css', 'utf8')).toMatch(/\.mm-push-label\.is-long\s*\{[^}]*font-size/);
  });
});
