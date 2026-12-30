// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession, type RunSummary } from '../../../src/session';
import { getAudioEngine } from '../../../src/game/audio/engine';
import { createMarbleFlight } from '../../../src/game/dom/results/marbleFlight';
import { resultsScreen } from '../../../src/game/dom/screens/resultsScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { marbleAsset } from '../../../src/game/marble/marbleAssets';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';
import { readRepoText } from './readText';

const CFG = loadBalance().ui.results.marbleFlight;
const COUNT_MS = 560; // MOTION.countUpMs
const LAUNCH = COUNT_MS + CFG.startDelayMs;
const LAND = LAUNCH + CFG.flyMs;

interface Opts { earned?: number; total?: number; score?: number; reduced?: boolean; unlocked?: boolean; best?: boolean; gift?: number }

function setup(opts: Opts = {}) {
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 1, today: () => 20_000, now: () => 0 });
  const nextRun = (): void => { session.startRun(1, 'home'); session.quit(); };
  nextRun();
  const orig = session.summary.bind(session);
  // one patched object per real summary object, so the identity follows the session
  const cache = new WeakMap<RunSummary, RunSummary>();
  session.summary = () => {
    const s = orig();
    if (!s) return null;
    const earned = opts.earned ?? 3;
    const patched = cache.get(s) ?? { ...s, marblesEarned: earned, marblesTotal: opts.total ?? earned + 10, score: opts.score ?? 50,
      gift: opts.gift ? { day: 4, of: 7, kind: 'coins' as const, marbles: opts.gift, coins: 0 } : null, ...(opts.best && { newBest: true, firstRun: false, bestScore: opts.score ?? 50 }) };
    cache.set(s, patched);
    return patched;
  };
  const home = session.homeModel.bind(session);
  session.homeModel = () => ({ ...home(), marbleUnlocked: opts.unlocked ?? true });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const fns = { playAgain: vi.fn(), goHome: vi.fn(), goMarble: vi.fn(), goSettings: vi.fn(), goCharacters: vi.fn() };
  const clock = new FakeClock();
  const bridge: UiBridge = {
    session, balance, synth, t, ...fns,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(),
      deathCard: vi.fn(), hideAll: vi.fn() },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), goLoadout: vi.fn(),
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(), pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
  };
  const mount = () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    if (opts.reduced) root.classList.add('reduced-motion');
    const cleanup = resultsScreen(root, { bridge, clock }) || (() => {});
    const q = (id: string): HTMLElement | null => root.querySelector<HTMLElement>(`[data-qa="${id}"]`);
    const all = (id: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(`[data-qa="${id}"]`)];
    return { root, q, all, leave: () => { cleanup(); root.remove(); }, cleanup };
  };
  const ticks = (): number => synth.play.mock.calls.filter(c => c[0] === 'marbleStar').length;
  const pops = (): number => synth.play.mock.calls.filter(c => c[0] === 'marbleFly').length;
  return { session, synth, clock, mount, ticks, pops, nextRun, ...fns };
}

const marbles = (m: { all(id: string): HTMLElement[] }) => m.all('results-marble-fly');
const popped = (star: HTMLElement): boolean => star.classList.contains('is-pop');
const click = (b: Element | null): void => { b?.dispatchEvent(new MouseEvent('click', { bubbles: true })); };

// The picture "loads" unless a test says otherwise; elements get a layout at 2x stage scale.
let pictureWidth = 64;
const rects: Record<string, [number, number, number, number]> = {
  'results-gift-marbles': [100, 700, 60, 40], 'results-tile-mangoes': [400, 600, 200, 100], 'results-marble': [500, 40, 96, 96],
};

describe('RES-MF Results "+marble" flight', () => {
  beforeEach(() => {
    pictureWidth = 64;
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockImplementation(() => pictureWidth);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const r = rects[this.dataset.qa ?? ''] ?? (this.classList.contains('d4-results') ? [0, 0, 780, 1600] : [0, 0, 0, 0]);
      return new DOMRect(r[0], r[1], r[2], r[3]);
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('d4-results') ? 390 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.dataset.qa === 'results-marble' ? 48 : 0;
    });
  });
  afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ''; });

  it('RES-MF spec numbers', () => {
    expect(CFG).toMatchObject({ maxMarbles: 5, startDelayMs: 150, flyMs: 550, staggerMs: 80, plusMs: 1400 });
  });

  it('RES-MF-R2 starts startDelayMs after the count-up, one marble every staggerMs', () => {
    const s = setup();
    const m = s.mount();
    s.clock.advance(LAUNCH - 1);
    expect(marbles(m)).toHaveLength(0);
    s.clock.advance(1);
    expect(marbles(m)).toHaveLength(1);
    s.clock.advance(CFG.staggerMs - 1);
    expect(marbles(m)).toHaveLength(1);
    s.clock.advance(1);
    expect(marbles(m)).toHaveLength(2);
    expect(marbles(m)[0]!.querySelector('img')!.getAttribute('src')).toBe(marbleAsset('marble'));
    m.leave();
  });

  it('RES-MF-R8 after a new best the marbles wait until its phrase has been heard', () => {
    const s = setup({ best: true });
    const m = s.mount(), heard = () => s.synth.play.mock.calls.map(c => c[0]).filter(c => c !== 'uiTap');
    s.clock.advance(LAUNCH + CFG.afterBestMs - 1);
    expect(heard()).toEqual(['newBest']);
    s.clock.advance(1);
    expect(heard()).toEqual(['newBest', 'marbleFly']);
    m.leave();
  });

  it('RES-MF-R2 score 0: starts startDelayMs after the score shows', () => {
    const s = setup({ score: 0 });
    const m = s.mount();
    s.clock.advance(CFG.startDelayMs - 1);
    expect(marbles(m)).toHaveLength(0);
    s.clock.advance(1);
    expect(marbles(m)).toHaveLength(1);
    m.leave();
  });

  it('RES-MF-R3 the path runs from the middle of the tile to the middle of the star, in layout px', () => {
    const s = setup();
    const m = s.mount();
    s.clock.advance(LAUNCH);
    const fly = marbles(m)[0]!;
    // tile centre (500,650) / 2, star centre (548,88) / 2
    expect(fly.style.left).toBe('250px');
    expect(fly.style.top).toBe('325px');
    expect(fly.style.getPropertyValue('--mf-dx')).toBe('24px');
    expect(fly.style.getPropertyValue('--mf-dy')).toBe('-281px');
    expect(fly.style.getPropertyValue('--mf-bx')).toBe(`${24 + CFG.arcPx}px`);
    expect(fly.style.getPropertyValue('--mf-ms')).toBe(`${CFG.flyMs}ms`);
    m.leave();
  });

  it('RES-MF-R3 the number of marbles is capped and each one leaves after flyMs', () => {
    const s = setup({ earned: 40 });
    const m = s.mount();
    let seen = 0;
    s.clock.advance(LAUNCH);
    const born = new Set<Element>(marbles(m));
    for (let i = 1; i < 20; i++) {
      s.clock.advance(CFG.staggerMs);
      marbles(m).forEach(n => born.add(n));
      seen = born.size;
    }
    expect(seen).toBe(CFG.maxMarbles);
    expect(marbles(m)).toHaveLength(0);
    m.leave();
  });

  it('ECO-R30 the marbles of the daily gift fly with those of the run as one flight', () => {
    const s = setup({ earned: 1, gift: 15, total: 16 });
    const m = s.mount();
    expect(m.q('results-marble-dot')!.hidden).toBe(true); // all of them came with this run
    s.clock.advance(LAUNCH + CFG.staggerMs * (CFG.maxMarbles - 1));
    expect(marbles(m)).toHaveLength(CFG.maxMarbles);
    expect(marbles(m)[0]!.style.left).toBe('250px'); // the MANGOES tile
    s.clock.advance(CFG.flyMs);
    expect(m.q('results-marble-plus')!.textContent).toBe('+16');
    expect(s.pops()).toBe(1);
    m.leave();
  });

  it('ECO-R30 a run without marbles of its own: those of the gift fly from its line', () => {
    const s = setup({ earned: 0, gift: 10 });
    const m = s.mount();
    s.clock.advance(LAUNCH);
    expect([marbles(m)[0]!.style.left, marbles(m)[0]!.style.top]).toEqual(['65px', '360px']);
    s.clock.advance(CFG.flyMs);
    expect(m.q('results-marble-plus')!.textContent).toBe('+10');
    m.leave();
  });

  it('RES-MF-R3 fewer marbles paid than the cap: only that many fly', () => {
    const s = setup({ earned: 2 });
    const m = s.mount();
    s.clock.advance(LAUNCH + CFG.staggerMs * 4);
    expect(marbles(m)).toHaveLength(2);
    s.clock.advance(CFG.flyMs - CFG.staggerMs * 4);
    expect(marbles(m)).toHaveLength(1);
    m.leave();
  });

  it('RES-MF-R4 the star pops on every landing and not before', () => {
    const s = setup({ earned: 3 });
    const m = s.mount();
    const star = m.q('results-marble')!;
    s.clock.advance(LAND - 1);
    expect(popped(star)).toBe(false);
    s.clock.advance(1);
    for (let i = 0; i < 3; i++) {
      expect(popped(star)).toBe(true);
      star.classList.remove('is-pop');
      s.clock.advance(CFG.staggerMs);
    }
    expect(popped(star)).toBe(false);
    m.leave();
  });

  it('RES-MF-R4 the dot appears with the first landing when there was no marble before this run', () => {
    const s = setup({ earned: 3, total: 3 });
    const m = s.mount();
    const dot = m.q('results-marble-dot')!;
    expect(dot.hidden).toBe(true);
    s.clock.advance(LAND - 1);
    expect(dot.hidden).toBe(true);
    s.clock.advance(1);
    expect(dot.hidden).toBe(false);
    m.leave();
  });

  it('RES-MF-R4 the dot is there from the start when the player had a marble before', () => {
    const s = setup({ earned: 3, total: 4 });
    const m = s.mount();
    expect(m.q('results-marble-dot')!.hidden).toBe(false);
    m.leave();
  });

  it('RES-MF-R5 "+N" is the number paid, under the star from the first landing, stays plusMs then fades away', () => {
    const s = setup({ earned: 40 });
    const m = s.mount();
    s.clock.advance(LAND - 1);
    expect(m.q('results-marble-plus')).toBeNull();
    s.clock.advance(1);
    const plus = m.q('results-marble-plus')!;
    expect(plus.textContent).toBe('+40');
    expect(plus.style.left).toBe('274px');
    expect(plus.style.top).toBe('68px'); // star centre 44 + half its height 24
    s.clock.advance(CFG.plusMs - 1);
    expect(plus.classList.contains('is-out')).toBe(false);
    s.clock.advance(1);
    expect(plus.classList.contains('is-out')).toBe(true);
    s.clock.advance(CFG.plusFadeMs);
    expect(m.q('results-marble-plus')).toBeNull();
    expect(m.all('results-marble-plus')).toHaveLength(0);
    expect(m.root.querySelector('.d4-mf-layer')).toBeNull();
    expect(s.clock.pending()).toBe(0);
    m.leave();
  });

  it('RES-MF-R8 one pop at the start, one sound per landing, each a little louder, the last at full level', () => {
    const s = setup({ earned: 5 });
    const m = s.mount();
    s.clock.advance(LAUNCH - 1);
    expect(s.pops()).toBe(0);
    s.clock.advance(1);
    expect(s.pops()).toBe(1);
    s.clock.advance(CFG.flyMs - 1);
    expect(s.ticks()).toBe(0);
    s.clock.advance(1);
    expect(s.ticks()).toBe(1);
    s.clock.advance(5000);
    expect([s.pops(), s.ticks()]).toEqual([1, 5]);
    const levels = s.synth.play.mock.calls.filter(c => c[0] === 'marbleStar').map(c => c[3]);
    expect(levels).toEqual([4, 3, 2, 1, 0].map(left => -left * CFG.landStepDb));
    m.leave();
  });
  it('RES-MF-R7 RES-MF-R8 Reduce Motion: one landing sound, no pop', () => {
    const s = setup({ earned: 5, reduced: true });
    const m = s.mount();
    s.clock.advance(5000);
    expect([s.pops(), s.ticks()]).toEqual([0, 1]);
    m.leave();
  });

  it('RES-MF-R1 nothing happens with 0 marbles', () => {
    const s = setup({ earned: 0 });
    const m = s.mount();
    s.clock.advance(5000);
    expect(m.root.querySelector('.d4-mf-layer')).toBeNull();
    expect(popped(m.q('results-marble')!)).toBe(false);
    expect(s.ticks()).toBe(0);
    m.leave();
  });

  it('RES-MF-R1 nothing happens without the star', () => {
    const s = setup({ unlocked: false });
    const m = s.mount();
    s.clock.advance(5000);
    expect(m.root.querySelector('.d4-mf-layer')).toBeNull();
    expect(s.ticks()).toBe(0);
    m.leave();
  });

  it('RES-MF-R1 once per run: a return to Results does not play it again, the next run does', () => {
    const s = setup({ earned: 3, total: 3 });
    expect(s.session.summary()).toBe(s.session.summary());
    const first = s.mount();
    s.clock.advance(5000);
    first.leave();
    const back = s.mount();
    expect(back.q('results-marble-dot')!.hidden).toBe(false);
    s.clock.advance(5000);
    expect(back.root.querySelector('.d4-mf-layer')).toBeNull();
    expect(popped(back.q('results-marble')!)).toBe(false);
    expect([s.pops(), s.ticks()]).toEqual([1, 3]);
    back.leave();
    s.nextRun();
    const next = s.mount();
    s.clock.advance(LAND);
    expect(next.q('results-marble-plus')).not.toBeNull();
    expect([s.pops(), s.ticks()]).toEqual([2, 4]);
    next.leave();
  });

  it('RES-MF-R1 leaving before the flight has begun does not use it up', () => {
    const s = setup();
    s.mount().leave();
    const back = s.mount();
    s.clock.advance(LAND);
    expect(back.q('results-marble-plus')).not.toBeNull();
    back.leave();
  });

  it('RES-MF-R6 every button works in mid-flight and the layer is hidden from readers', () => {
    const s = setup();
    const m = s.mount();
    s.clock.advance(LAND);
    expect(m.root.querySelector('.d4-mf-layer')!.getAttribute('aria-hidden')).toBe('true');
    for (const id of ['results-marble', 'results-characters', 'results-settings', 'results-home', 'results-again']) click(m.q(id));
    for (const fn of [s.goMarble, s.goCharacters, s.goSettings, s.goHome, s.playAgain]) expect(fn).toHaveBeenCalledTimes(1);
    m.leave();
  });

  it('RES-MF-R6 leaving in mid-flight removes everything; a second dispose does nothing', () => {
    const s = setup({ earned: 5 });
    const m = s.mount();
    s.clock.advance(LAND);
    expect(marbles(m).length).toBeGreaterThan(0);
    const star = m.q('results-marble')!;
    m.cleanup();
    expect(m.root.childElementCount).toBe(0);
    expect(popped(star)).toBe(false);
    expect(s.clock.pending()).toBe(0);
    expect(() => m.cleanup()).not.toThrow();
    s.clock.advance(5000);
    expect(s.ticks()).toBe(1);
    m.root.remove();
  });

  it('RES-MF-R6 the flight cleans up once: a second dispose touches no timer', () => {
    const s = setup();
    const screen = document.createElement('div');
    screen.innerHTML = '<div data-qa="results-tile-mangoes"></div><button data-qa="results-marble"></button>';
    const flight = createMarbleFlight({ screen, summary: s.session.summary(), cfg: CFG, clock: s.clock, onLaunch: () => {}, onLand: () => {} });
    flight.start(0);
    s.clock.advance(CFG.startDelayMs);
    const clear = vi.spyOn(s.clock, 'clearTimeout');
    flight.dispose();
    expect(clear).toHaveBeenCalled();
    expect(s.clock.pending()).toBe(0);
    expect(screen.querySelector('.d4-mf-layer')).toBeNull();
    clear.mockClear();
    flight.dispose();
    expect(clear).not.toHaveBeenCalled();
  });

  it('RES-MF-R7 Reduce Motion: no marble, no pop; "+N" fades in at the star and out again, dot with it', () => {
    const s = setup({ reduced: true, earned: 3, total: 3 });
    const m = s.mount();
    const dot = m.q('results-marble-dot')!;
    s.clock.advance(CFG.startDelayMs - 1);
    expect(m.q('results-marble-plus')).toBeNull();
    s.clock.advance(1);
    expect(marbles(m)).toHaveLength(0);
    expect(popped(m.q('results-marble')!)).toBe(false);
    expect(m.q('results-marble-plus')!.textContent).toBe('+3');
    expect(dot.hidden).toBe(false);
    expect(s.ticks()).toBe(1);
    s.clock.advance(CFG.plusMs + CFG.plusFadeMs);
    expect(m.q('results-marble-plus')).toBeNull();
    expect(popped(m.q('results-marble')!)).toBe(false);
    m.leave();
  });

  it('RES-MF a picture that never loads: no broken image, only the pop, "+N" and the sound', () => {
    pictureWidth = 0;
    const s = setup({ earned: 3, total: 3 });
    const m = s.mount();
    s.clock.advance(LAUNCH);
    expect(marbles(m)).toHaveLength(0);
    expect(m.root.querySelector('.d4-mf-layer img')).toBeNull();
    expect(popped(m.q('results-marble')!)).toBe(true);
    expect(m.q('results-marble-dot')!.hidden).toBe(false);
    expect(m.q('results-marble-plus')!.textContent).toBe('+3');
    expect(s.ticks()).toBe(1);
    m.leave();
  });

  it('RES-MF waits for a picture until the flight starts', () => {
    pictureWidth = 0;
    const s = setup();
    const m = s.mount();
    s.clock.advance(LAUNCH - 1);
    pictureWidth = 64;
    s.clock.advance(1);
    expect(marbles(m)).toHaveLength(1);
    m.leave();
  });

  it('RES-MF without layout it does not throw and still shows "+N"', () => {
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(() => new DOMRect());
    const s = setup();
    const m = s.mount();
    expect(() => s.clock.advance(LAUNCH)).not.toThrow();
    expect(marbles(m)).toHaveLength(0);
    expect(m.q('results-marble-plus')).not.toBeNull();
    m.leave();
  });

  it('RES-MF-R7 CSS: "+N" still fades under Reduce Motion, where components.css switches every animation off', async () => {
    const css = await readRepoText('src/game/dom/styles/mystic.css');
    expect(css).toMatch(/\.reduced-motion \.d4-mf-plus \{ animation: d4-mf-plus-in [^;]*!important; \}/);
    expect(css).toMatch(/\.reduced-motion \.d4-mf-plus\.is-out \{ animation: d4-mf-plus-out [^;]*!important; \}/);
  });

  it('RES-MF-R6 CSS: the layer takes no taps, lies above the screen and moves only transform and opacity', async () => {
    const css = await readRepoText('src/game/dom/styles/mystic.css');
    const rule = /\.d4-results\.d4-mystic > \.d4-mf-layer \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toContain('pointer-events: none');
    expect(rule).toContain('position: absolute');
    expect(rule).toMatch(/z-index: [2-9]/);
    const frames = [...css.matchAll(/@keyframes d4-mf-[\w-]+ \{((?:[^{}]*\{[^}]*\})+)\s*\}/g)];
    expect(frames.length).toBeGreaterThanOrEqual(5);
    for (const [, body] of frames) {
      const props = [...body!.matchAll(/([\w-]+):/g)].map(x => x[1]);
      for (const p of props) expect(['transform', 'opacity', 'animation-timing-function']).toContain(p);
    }
  });
});

describe('AUD-R20 the menu music waits for the last Results sound', () => {
  const gap = loadBalance().audio.resultsMusicDelayMs;
  const LAST = (CFG.maxMarbles - 1) * CFG.staggerMs;
  it.each([
    ['three marbles', { earned: 3 }, LAND + 2 * CFG.staggerMs],
    ['more marbles than fly', { earned: 40 }, LAND + LAST],
    ['a new best with marbles', { earned: 40, best: true }, LAND + LAST + CFG.afterBestMs],
    ['a new best without marbles', { earned: 0, best: true }, COUNT_MS + CFG.afterBestMs],
    ['nothing but the score', { earned: 0 }, COUNT_MS],
    ['Reduce Motion', { earned: 3, reduced: true }, CFG.startDelayMs],
  ] as const)('%s', (_name, opts, lastMs) => {
    const screen = vi.spyOn(getAudioEngine(), 'setScreen');
    const s = setup(opts), m = s.mount();
    try { expect(screen.mock.calls).toEqual([['menu', lastMs + gap]]); } finally { m.leave(); screen.mockRestore(); }
  });
});
