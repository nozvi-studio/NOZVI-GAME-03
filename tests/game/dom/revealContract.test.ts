// @vitest-environment happy-dom
// The shared skin reveal as a contract: the order of the outside calls, what each skip does in each phase, what dispose leaves.
import { afterEach, describe, expect, it, vi } from 'vitest';
import balance from '../../../config/balance.json';
import { openReveal, openSkinReveal, type RevealCard, type RevealLive } from '../../../src/game/dom/reveal/skinReveal';
import type { MetaHeroPort, MetaHeroSlot } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { FakeClock } from './fakeClock';

const FX = balance.ui.marble;
const TUNE = balance.ui.skinReveal;
const SHAKE = FX.eggTapShakeMs, TAPS = FX.eggTaps;
const LAND = FX.landEggDelayMs + FX.landEggMs;
const NAMED = TUNE.namePauseMs + TUNE.buttonPauseMs;
const INTRO = TUNE.introPauseMs + TUNE.shakePauseMs;
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); document.body.replaceChildren(); });

type Kind = 'common' | 'rare' | 'coins' | 'shards' | 'lastPack' | 'bought';
const gain = (from: number) => ({ tier: 'rare', skinId: 'otter', from, to: from + 10, need: 80, unlocked: from === 70 }) as const;
const CARDS: Record<Exclude<Kind, 'bought'>, RevealCard> = {
  common: { kind: 'skin', skinId: 'ginger', rarity: 'common', colour: 'common' },
  rare: { kind: 'skin', skinId: 'ginger', rarity: 'rare', colour: 'rare' },
  coins: { kind: 'coins', amount: 25, reason: 'complete', colour: 'common' },
  shards: { kind: 'shards', gain: gain(40), colour: 'rare' }, // ECO-R23
  lastPack: { kind: 'shards', gain: gain(70), colour: 'rare' }, // ECO-R8
};

/** A portrait that can be measured (happy-dom decodes no image and has no canvas). */
function measurable(): void {
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(512);
  vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(512);
  const data = new Uint8ClampedArray(128 * 128 * 4).fill(255);
  const ctx = { drawImage: () => {}, getImageData: () => ({ data }) };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
}

function liveRig(log: string[]): RevealLive {
  measurable();
  const port = {
    setSlot: (s: MetaHeroSlot | null) => { log.push(s ? 'slot:rig' : 'slot:null'); return s !== null; },
    play: (a: string) => { log.push(`play:${a}`); },
    fidgets: () => ['fidget_1'], setContext: (c: string) => { log.push(`context:${c}`); }, isLive: () => true,
  };
  return { port: port as unknown as MetaHeroPort, restore: () => { log.push('restore'); } };
}

function open(kind: Kind, o: { reduced?: boolean; live?: boolean } = {}) {
  const host = document.createElement('div'); document.body.appendChild(host);
  const clock = new FakeClock();
  const log: string[] = [];
  const common = {
    host, reduced: o.reduced ?? false, clock, t, haloSpinMs: FX.haloSpinMs, boomMs: FX.boomMs, eggTapShakeMs: SHAKE, eggTaps: TAPS, fx: FX, tune: TUNE,
    live: o.live ? liveRig(log) : undefined,
    onCue: (c: string) => { log.push(c); }, onSound: (c: string) => { log.push(c); }, onClose: () => { log.push('close'); },
  };
  const h = kind === 'bought'
    ? openSkinReveal({ ...common, skinId: 'ginger', rarity: 'common', onShake: on => { log.push(`shake:${on}`); } })
    : openReveal({
      ...common, card: CARDS[kind], splitMs: FX.revealSplitMs, eggIdleBobMs: FX.eggIdleBobMs,
      onPop: () => { log.push('pop'); }, onCoins: (f, snap) => { log.push(`coins:${f.toFixed(1)}${snap ? '!' : ''}`); }, onEquip: () => { log.push('equip'); }, onPiece: (e, left) => { log.push(`${e}:${left}`); },
    });
  const q = (qa: string) => host.querySelector<HTMLElement>(`[data-qa="marble-reveal${qa}"]`);
  const overlay = () => q('')!;
  const egg = () => q('-egg-btn');
  const taps = (n = TAPS) => { for (let i = 0; i < n; i++) { egg()?.click(); clock.advance(SHAKE); } };
  return { host, clock, log, h, q, overlay, egg, taps };
}
type Reveal = ReturnType<typeof open>;

const preBoom = (kind: Kind): number => (kind === 'rare' || kind === 'shards' || kind === 'lastPack' ? FX.rarePreBoomMs + FX.hitStopMs : FX.preBoomMs);
/** Each phase of a flow, as the steps that lead into it. */
const EGG: Record<string, (r: Reveal, kind: Kind) => void> = {
  landing: () => {},
  idle: r => { r.clock.advance(LAND); },
  oneTap: r => { r.clock.advance(LAND); r.taps(1); },
  shaking: r => { r.clock.advance(LAND); r.egg()?.click(); },
  hot: r => { r.clock.advance(LAND); r.taps(); },
  silhouette: (r, k) => { r.clock.advance(LAND); r.taps(); r.clock.advance(preBoom(k)); },
  colour: (r, k) => { EGG.silhouette!(r, k); r.clock.advance(TUNE.boomPauseMs); },
  ready: (r, k) => { EGG.colour!(r, k); r.clock.advance(NAMED); },
  leaving: (r, k) => { EGG.ready!(r, k); r.overlay().click(); },
};
const BOUGHT: Record<string, (r: Reveal) => void> = {
  dim: () => {},
  silhouette: r => { r.clock.advance(TUNE.introPauseMs); },
  shaking: r => { r.clock.advance(INTRO + 300); },
  boom: r => { r.clock.advance(INTRO + TUNE.buildUpMs); },
  colour: r => { r.clock.advance(INTRO + TUNE.buildUpMs + TUNE.boomPauseMs); },
  ready: r => { BOUGHT.colour!(r); r.clock.advance(NAMED); },
  leaving: r => { BOUGHT.ready!(r); r.overlay().click(); },
};
const flow = (kind: Kind): Record<string, (r: Reveal, k: Kind) => void> => (kind === 'bought' ? BOUGHT : EGG);

const key = (r: Reveal, k: string, target: HTMLElement = r.overlay()): void => {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
};
const SKIPS: Record<string, (r: Reveal) => void> = {
  click: r => { r.overlay().click(); },
  escape: r => { key(r, 'Escape'); },
  enter: r => { key(r, 'Enter'); },
  space: r => { key(r, ' '); },
  snap: r => { r.h.snapOpen(); },
};

const focused = (): string => (document.activeElement as HTMLElement | null)?.dataset.qa?.replace('marble-reveal', 'r') ?? '-';
/** What the player can see of the reveal's progress. */
function seen(r: Reveal): string {
  const o = r.q('');
  if (!o) return `gone, timers ${r.clock.pending()}`;
  const has = (qa: string, cls: string) => r.q(qa)?.classList.contains(cls) ?? false;
  const marks = [
    r.egg() ? (r.egg()!.classList.contains('is-idle') ? 'egg:idle' : 'egg') : '',
    has('-egg-btn', 'is-hot') ? 'hot' : '',
    o.querySelector('.mm-reveal-hero.is-silhouette') ? 'silhouette' : '',
    has('-name', 'is-pending') ? '' : 'name',
    has('-continue', 'is-in') ? 'continue' : '',
    o.classList.contains('is-blur') ? 'blur' : '',
    o.classList.contains('is-leaving') ? 'leaving' : '',
  ].filter(Boolean).join(' ');
  return `${marks} | focus ${focused()} | timers ${r.clock.pending()}`;
}

const KINDS: readonly Kind[] = ['common', 'rare', 'coins', 'shards', 'lastPack', 'bought'];

describe('META3-R41 / MM-R40 the order of the outside calls', () => {
  const run = (kind: Kind, o: { reduced?: boolean; live?: boolean }): string => {
    const r = open(kind, o);
    if (!o.reduced && kind !== 'bought') { r.clock.advance(LAND); r.taps(); }
    r.clock.advance(5000 + TUNE.performDelayMs);
    r.q('-equip')?.click();
    r.q('')?.click();
    r.clock.advance(20000);
    return r.log.join(' ');
  };
  for (const kind of KINDS) {
    for (const reduced of [false, true]) {
      it(`${kind}${reduced ? ' with Reduce Motion' : ''}, with and without the live rig`, () => {
        expect({ plain: run(kind, { reduced }), live: run(kind, { reduced, live: true }) }).toMatchSnapshot();
      });
    }
  }
});

describe('MM-R26 / MM-R63 / META3-R46 every skip in every phase', () => {
  for (const kind of KINDS) {
    it(`${kind}: click, Escape, Enter, Space and the hidden tab`, () => {
      const out: string[] = [];
      for (const [phase, enter] of Object.entries(flow(kind))) {
        for (const [skip, act] of Object.entries(SKIPS)) {
          const r = open(kind);
          enter(r, kind);
          const before = r.log.length;
          act(r);
          const calls = r.log.slice(before).join(' ');
          const now = seen(r);
          act(r);
          const again = r.log.slice(before).join(' ').slice(calls.length).trim();
          r.clock.advance(20000);
          out.push(`${phase} ${skip}: [${calls}] ${now} ; twice [${again}] ; end ${seen(r)}`);
          r.h.dispose();
          document.body.replaceChildren();
        }
      }
      expect(out).toMatchSnapshot();
    });
  }
});

describe('MM-R63 focus and Tab in every phase', () => {
  for (const kind of KINDS) {
    it(`${kind}: where the focus is, and where Tab and Shift+Tab take it`, () => {
      const out: string[] = [];
      for (const [phase, enter] of Object.entries(flow(kind))) {
        const r = open(kind);
        enter(r, kind);
        const walk = [focused()];
        for (const shiftKey of [false, false, false, true, true]) {
          r.overlay().dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true }));
          walk.push(focused());
        }
        out.push(`${phase}: ${walk.join(' ')}`);
        r.h.dispose();
        document.body.replaceChildren();
      }
      expect(out).toMatchSnapshot();
    });
  }
});

describe('MM-R40 / META3-R48 dispose in every phase', () => {
  for (const kind of KINDS) {
    it(`${kind}: nothing is left, onClose is not called, a second dispose is silent`, () => {
      const disconnect = vi.fn();
      vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); disconnect = disconnect; });
      const added = vi.spyOn(window, 'addEventListener'), removed = vi.spyOn(window, 'removeEventListener');
      vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(77);
      const cancel = vi.spyOn(window, 'cancelAnimationFrame');
      const out: string[] = [];
      for (const [phase, enter] of Object.entries(flow(kind))) {
        const r = open(kind, { live: true });
        enter(r, kind);
        window.dispatchEvent(new Event('resize')); // a relayout frame is waiting
        const before = r.log.length;
        r.h.dispose();
        out.push(`${phase}: [${r.log.slice(before).join(' ')}]`);
        const after = r.log.length;
        r.h.dispose();
        r.clock.advance(20000);
        expect(r.log.slice(after), phase).toEqual([]);
        expect(r.clock.pending(), phase).toBe(0);
        expect(r.host.children, phase).toHaveLength(0);
        expect(r.host.className, phase).toBe('');
        expect(cancel, phase).toHaveBeenCalledWith(77);
        const resize = added.mock.calls.filter(c => c[0] === 'resize').map(c => c[1]);
        expect(removed.mock.calls.map(c => c[1]), phase).toEqual(expect.arrayContaining(resize));
        expect(disconnect, phase).toHaveBeenCalled();
        disconnect.mockClear(); cancel.mockClear();
        document.body.replaceChildren();
      }
      expect(out).toMatchSnapshot();
    });
  }
});

describe('MM-R41 a resize in the middle of a move', () => {
  const box = (l: number, top: number, w: number): DOMRect => ({ left: l, top, width: w, height: w, right: l + w, bottom: top + w, x: l, y: top, toJSON: () => ({}) }) as DOMRect;
  /** The spot's left edge moves; a relayout is one animation frame after the resize. */
  function geometry() {
    const at = { x: 100 };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('mm-reveal-spot') ? box(at.x, 200, 200) : box(0, 0, 360);
    });
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => frames.push(cb));
    const resize = (): number => {
      window.dispatchEvent(new Event('resize'));
      window.dispatchEvent(new Event('resize'));
      const n = frames.length;
      for (const f of frames.splice(0)) f(0);
      return n;
    };
    return { at, resize };
  }
  const host = () => { const h = document.createElement('div'); document.body.appendChild(h); return h; };
  const dupWith = (clock: FakeClock, h: HTMLElement, origin: () => { x: number; y: number }) => openReveal({
    host: h, card: CARDS.coins, reduced: false, clock, t, splitMs: FX.revealSplitMs, haloSpinMs: FX.haloSpinMs, eggTapShakeMs: SHAKE, boomMs: FX.boomMs,
    eggIdleBobMs: FX.eggIdleBobMs, eggTaps: TAPS, fx: FX, tune: TUNE, origin, onSound: () => {}, onCue: () => {}, onPop: () => {}, onCoins: () => {},
    onEquip: () => {}, onClose: () => {},
  });

  it('during the landing beat the arc is re-measured (once per frame); after it, left alone', () => {
    const { at, resize } = geometry();
    const h = host(), clock = new FakeClock();
    dupWith(clock, h, () => ({ x: 180, y: 600 }));
    const stage = h.querySelector<HTMLElement>('.mm-reveal-egg-stage')!;
    expect(stage.style.getPropertyValue('--mm-arc-dx')).toBe('-20px');
    at.x = 40;
    expect(resize()).toBe(1);
    expect(stage.style.getPropertyValue('--mm-arc-dx')).toBe('40px');
    clock.advance(LAND);
    at.x = 100; resize();
    expect(stage.style.getPropertyValue('--mm-arc-dx')).toBe('40px');
  });
  it('during the coin flight the +N follows the spot; after it, left alone', () => {
    const { at, resize } = geometry();
    const h = host(), clock = new FakeClock();
    dupWith(clock, h, () => ({ x: 180, y: 600 }));
    clock.advance(LAND);
    for (let i = 0; i < TAPS; i++) { h.querySelector<HTMLElement>('[data-qa="marble-reveal-egg-btn"]')!.click(); clock.advance(SHAKE); }
    clock.advance(FX.preBoomMs + TUNE.boomPauseMs + FX.prizeHoldMs);
    const plus = h.querySelector<HTMLElement>('[data-qa="marble-reveal-plus"]')!;
    const first = plus.style.top;
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('mm-reveal-spot') ? box(at.x, 300, 200) : box(0, 0, 360);
    });
    resize();
    expect(Number.parseFloat(plus.style.top) - Number.parseFloat(first)).toBeCloseTo(100, 6);
    h.querySelector<HTMLElement>('[data-qa="marble-reveal"]')!.click(); // the flight is over
    vi.mocked(HTMLElement.prototype.getBoundingClientRect).mockImplementation(() => box(0, 0, 360));
    const settled = plus.style.top;
    resize();
    expect(plus.style.top).toBe(settled);
  });
});
