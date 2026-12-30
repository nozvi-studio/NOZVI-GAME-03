// MM-R64 an egg that pays coins: the big coin turns into small ones that fly to the coin counter with "+N" above their path; the reveal
// then closes itself. A tap skips to the end.
import { el } from '../screens/screenParts';
import { createPrizeCounter, type PrizeCounter } from './prizeCounter';
import type { PrizeDeps, PrizeShow } from './prizeShow';
import { centreIn } from './revealLayout';
import type { Point, RevealRun } from './revealTypes';

const COIN_SPREAD = 0.6; // MM-R64 coins start in a row this many slot-widths wide, ...
const COIN_TOP_GAP = 40; // ... and this many px above the skin top: they never cross the face, even on short screens
const SKIN_HALF = 0.465; // the portrait is 93% of the slot: its half-height in slot-widths
const COUNTER_PX = 40;
const PLUS_GAP = 80; // MM-R64 the +N floats this many px above the skin top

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
  c.style.setProperty('--mm-coin-ms', `${o.fx.prizeCoinFlyMs}ms`);
  c.style.setProperty('--mm-coin-delay', `${i * o.fx.prizeCoinStaggerMs}ms`);
  return c;
}

/** A screen without a coin counter gets one for the time of the reveal; it says what comes, not what there is. */
function ownCounter(o: RevealRun, overlay: HTMLElement): PrizeCounter | null {
  if (o.coinTarget) return null;
  const coin = el('span', 'mm-coin');
  coin.style.width = `${COUNTER_PX}px`;
  return createPrizeCounter(overlay, coin, null, o.t('marble.reveal.plus', { n: 0 }));
}

export function createPrizeCoins({ o, view, state, timers, leave }: PrizeDeps, amount: number): PrizeShow {
  const { overlay, spot, hero, plus } = view;
  const counter = ownCounter(o, overlay);
  let active = false;
  let final = false;
  let coins: HTMLElement[] = [];
  const count = (fraction: number, snap: boolean): void => {
    counter?.set(o.t('marble.reveal.plus', { n: Math.round(amount * fraction) }));
    if (!snap) counter?.pop();
    o.onCoins?.(fraction, snap);
  };
  const raise = (): void => { // META3-R44 the counter is above the dim only for the coin arc
    o.host.classList.add('is-coin-reveal');
    counter?.show();
  };
  const melt = (): void => { hero.classList.add('is-melt'); };
  /** Final value, every flying coin removed; once per reveal. */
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
    count(1, true);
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
      count((i + 1) / n, false);
    }, i * o.fx.prizeCoinStaggerMs + o.fx.prizeCoinFlyMs);
  };
  const fly = (): void => { // the big coin turns into small ones
    const n = Math.max(1, o.fx.prizeCoinCount);
    raise();
    melt();
    plus?.classList.add('is-in');
    plus?.style.setProperty('--mm-plus-ms', `${o.fx.prizePlusMs}ms`);
    const from = centreIn(overlay, spot), to = (counter ? counter.target() : o.coinTarget?.()) ?? null, size = spotSize();
    placePlus();
    for (let i = 0; i < n; i++) launch(i, n, coinStart(i, n, from, size), to);
    timers.later(() => o.onCoinsArriving?.(), Math.max(0, o.fx.prizeCoinFlyMs - o.fx.coinsInLeadMs));
  };
  return {
    get active() { return active; },
    start() {
      active = true;
      timers.later(fly, o.fx.prizeHoldMs);
      timers.later(() => { finish(); leave(o.fx.prizeFadeMs); }, o.fx.prizeAutoCloseMs); // the reveal closes itself
    },
    settle() {
      finish();
      timers.later(() => leave(o.fx.prizeFadeMs), o.fx.prizeAutoCloseMs); // MM-R64 it still closes itself
    },
    skip() {
      timers.clear();
      finish();
      leave(o.fx.skipFadeMs);
    },
    relayout() { if (active) placePlus(); },
    dispose() { o.host.classList.remove('is-coin-reveal'); },
  };
}
