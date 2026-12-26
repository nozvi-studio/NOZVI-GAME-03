// MM-R83 a few coins fly from the total to the coin counter, which pulses. The counter holds them already (MM-R74): its number stays.
import type { MotionClock } from '../clock';
import { centreIn } from '../reveal/revealLayout';
import type { Point } from '../reveal/revealTypes';
import { el } from '../screens/screenParts';
import { coinArt, type MarbleCfg } from './marbleDom';

export interface CoinFlightOpts {
  /** The flying coins live in it. */
  screen: HTMLElement;
  /** The coin counters they can fly to: the screen's own and, when the dock has taken over, the dock's. */
  counters(): HTMLElement[];
  clock: MotionClock;
  cfg: MarbleCfg;
  /** AUD-R16 `coinsInLeadMs` before the first coin lands. */
  onArriving(): void;
}

export interface CoinFlight {
  launch(source: HTMLElement): void;
  clear(): void;
}

/** One coin on an arc from the total to the counter; the two nested moves are the reveal's (marble.css). */
function coinEl(cfg: MarbleCfg, i: number, from: Point, to: Point): HTMLElement {
  const coin = el('span', 'mm-total-coin', { 'data-qa': 'marble-total-coin' });
  const face = el('span', 'mm-total-coin-face');
  face.appendChild(coinArt(26));
  coin.appendChild(face);
  coin.style.left = `${from.x}px`;
  coin.style.top = `${from.y}px`;
  coin.style.setProperty('--mm-coin-dx', `${to.x - from.x}px`);
  coin.style.setProperty('--mm-coin-dy', `${to.y - from.y}px`);
  coin.style.setProperty('--mm-coin-ms', `${cfg.sumCoinFlyMs}ms`);
  coin.style.setProperty('--mm-coin-delay', `${i * cfg.sumCoinStaggerMs}ms`);
  return coin;
}

export function createCoinFlight({ screen, counters, clock, cfg, onArriving }: CoinFlightOpts): CoinFlight {
  const timers = new Set<number>();
  let layer: HTMLElement | null = null;
  // on both: the dock comes back while the coins fly and hides the screen's counter
  const pulse = (): void => {
    for (const counter of counters()) {
      counter.classList.remove('is-pulse');
      void counter.offsetWidth; // restarts the pulse animation
      counter.classList.add('is-pulse');
    }
  };
  // the one that is drawn now: a hidden one has no place
  const target = (): Point | null => counters().map(c => centreIn(screen, c)).find(p => p !== null) ?? null;
  const clear = (): void => {
    for (const id of timers) clock.clearTimeout(id);
    timers.clear();
    if (!layer) return; // the pulse of an egg's coins is not ours to stop
    layer.remove();
    layer = null;
    for (const counter of counters()) counter.classList.remove('is-pulse');
  };
  const later = (ms: number, run: () => void): void => {
    const id = clock.setTimeout(() => { timers.delete(id); run(); }, ms);
    timers.add(id);
  };
  const launch = (source: HTMLElement): void => {
    const from = centreIn(screen, source), to = target();
    if (!from || !to) return; // no layout: no coins to a wrong place
    const into = el('div', 'mm-total-coins', { 'aria-hidden': 'true' });
    layer = into;
    screen.appendChild(into);
    for (let i = 0; i < cfg.sumCoinCount; i++) {
      const coin = coinEl(cfg, i, from, to);
      into.appendChild(coin);
      later(i * cfg.sumCoinStaggerMs + cfg.sumCoinFlyMs, () => { coin.remove(); pulse(); });
    }
    later(Math.max(0, cfg.sumCoinFlyMs - cfg.coinsInLeadMs), onArriving);
  };
  return { launch, clear };
}
