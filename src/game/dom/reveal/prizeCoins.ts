// MM-R64 / ECO-R23 what an egg gives instead of a skin: "+N" above its picture, coins fly to their counter; the reveal then closes
// itself. A tap skips to the end. Shards and "?" have no counter to fly to yet.
import { el } from '../screens/screenParts';
import { centreIn } from './revealLayout';
import type { RevealTimers } from './revealTimers';
import type { Point, RevealRun, RevealState } from './revealTypes';
import type { RevealView } from './revealView';

const COIN_SPREAD = 0.6; // MM-R64 coins start in a row this many slot-widths wide, ...
const COIN_TOP_GAP = 40; // ... and this many px above the skin top: they never cross the face, even on short screens
const SKIN_HALF = 0.465; // the portrait is 93% of the slot: its half-height in slot-widths
const PLUS_GAP = 80; // MM-R64 the +N floats this many px above the skin top

export interface PrizeCoins {
  /** The coin sequence is running (a tap skips it). */
  readonly active: boolean;
  start(): void;
  /** Final value, every flying coin removed; once per reveal. */
  finish(): void;
  /** A tap: timers cleared, counter snapped to the final value, short fade. */
  skip(): void;
  /** MM-R41 a resize moves the +N with the skin while the coins fly. */
  relayout(): void;
  /** META3-R44 the counter goes back under the dim. */
  dispose(): void;
}

export interface PrizeCoinsDeps {
  o: RevealRun;
  view: RevealView;
  state: RevealState;
  timers: RevealTimers;
  leave(ms: number): void;
}

/** MM-R64 the coins start in a row over the skin. */
function coinStart(i: number, n: number, from: Point | null, size: number): Point {
  if (!from) return { x: 0, y: 0 };
  return { x: from.x + (n > 1 ? i / (n - 1) - 0.5 : 0) * size * COIN_SPREAD, y: from.y - size * SKIN_HALF - COIN_TOP_GAP };
}

/** One flying coin: from `start` to the counter (`to`; unknown: the top right). */
function coinEl(o: RevealRun, i: number, start: Point, to: Point | null): HTMLElement {
  const c = el('div', 'mm-reveal-coin', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-coin' });
  c.append(el('i', 'mm-reveal-coin-dot'));
  c.style.left = `${start.x}px`;
  c.style.top = `${start.y}px`;
  c.style.setProperty('--mm-coin-dx', to ? `${to.x - start.x}px` : '30vw');
  c.style.setProperty('--mm-coin-dy', to ? `${to.y - start.y}px` : '-30vh');
  c.style.setProperty('--mm-coin-ms', `${o.fx.dupCoinFlyMs}ms`);
  c.style.setProperty('--mm-coin-delay', `${i * o.fx.dupCoinStaggerMs}ms`);
  return c;
}

export function createPrizeCoins({ o, view, state, timers, leave }: PrizeCoinsDeps): PrizeCoins {
  const { overlay, spot, hero, plus } = view;
  let active = false;
  let final = false;
  let coins: HTMLElement[] = [];
  const isCoins = o.card.kind === 'coins';
  const raise = (): void => { if (isCoins) o.host.classList.add('is-coin-reveal'); }; // META3-R44 the counter is above the dim only for the coin arc
  const melt = (): void => { if (isCoins) hero.classList.add('is-melt'); };
  const finish = (): void => {
    if (final) return;
    final = true;
    active = false;
    state.ready = true; // a tap now closes as usual
    raise();
    for (const c of coins) c.remove();
    coins = [];
    melt();
    plus?.classList.add('is-in');
    o.onCoins(1, true);
  };
  const spotSize = (): number => (spot.offsetWidth > 0 ? spot.offsetWidth : spot.getBoundingClientRect().width);
  const placePlus = (): void => {
    const from = centreIn(overlay, spot);
    if (plus && from) plus.style.top = `${from.y - spotSize() * SKIN_HALF - PLUS_GAP}px`;
  };
  // coin `i` of `n` flies, and the counter ticks up when it lands
  const launch = (i: number, n: number, start: Point, to: Point | null): void => {
    const c = coinEl(o, i, start, to);
    overlay.appendChild(c);
    coins.push(c);
    timers.later(() => {
      c.remove();
      coins = coins.filter(x => x !== c);
      o.onCoins((i + 1) / n, false);
    }, i * o.fx.dupCoinStaggerMs + o.fx.dupCoinFlyMs);
  };
  const fly = (): void => { // the big coin turns into small ones
    const n = Math.max(1, o.fx.dupCoinCount);
    raise();
    melt();
    plus?.classList.add('is-in');
    plus?.style.setProperty('--mm-plus-ms', `${o.fx.dupPlusMs}ms`);
    const from = centreIn(overlay, spot), to = o.coinTarget?.() ?? null, size = spotSize();
    placePlus();
    if (!isCoins) return;
    for (let i = 0; i < n; i++) launch(i, n, coinStart(i, n, from, size), to);
    timers.later(() => o.onCoinsArriving?.(), Math.max(0, o.fx.dupCoinFlyMs - o.fx.coinsInLeadMs));
  };
  return {
    get active() { return active; },
    start() {
      active = true;
      timers.later(fly, o.fx.dupHoldMs);
      timers.later(() => { finish(); leave(o.fx.dupFadeMs); }, o.fx.dupAutoCloseMs); // the reveal closes itself
    },
    finish,
    skip() {
      timers.clear();
      finish();
      leave(o.fx.skipFadeMs);
    },
    relayout() { if (plus && active) placePlus(); },
    dispose() { o.host.classList.remove('is-coin-reveal'); },
  };
}
