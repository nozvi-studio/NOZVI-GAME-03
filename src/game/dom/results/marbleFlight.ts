// RES-MF-R1..R8 a few marbles fly from the MANGOES tile to the star on Results, the star pops, "+N" shows under it. Pure: no Phaser.
import type { RunSummary } from '../../../session';
import type { GameBalance } from '../../config/gameBalance';
import { flyingMarbles } from '../../flow/giftView';
import { isReducedMotion } from '../animate';
import type { MotionClock } from '../clock';
import { image } from '../marble/marbleDom';
import { centreIn } from '../reveal/revealLayout';
import type { Point } from '../reveal/revealTypes';
import { el } from '../screens/screenParts';

type FlightCfg = GameBalance['ui']['results']['marbleFlight'];

/** RES-MF-R1 runs whose flight has begun; the session hands out one summary object per run. */
const played = new WeakSet<RunSummary>();

export interface MarbleFlightDeps {
  /** The mounted Results screen: it holds the tile, the star and the dot. */
  screen: HTMLElement;
  summary: RunSummary | null;
  cfg: FlightCfg | undefined;
  clock: MotionClock;
  /** RES-MF-R8 the marbles leave the tile. */
  onLaunch(): void;
  /** RES-MF-R8 one marble reaches the star; `left`: how many still follow. */
  onLand(left: number): void;
}

export interface MarbleFlight {
  /** `countMs`: how long the score still counts up (0: the final score already shows). Returns when the last marble lands. */
  start(countMs: number): number;
  /** Safe to call twice. */
  dispose(): void;
}

const NONE: MarbleFlight = { start: countMs => countMs, dispose() {} };

export function createMarbleFlight({ screen, summary, cfg, clock, onLaunch, onLand }: MarbleFlightDeps): MarbleFlight {
  const part = (qa: string): HTMLElement | null => screen.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const count = summary ? flyingMarbles(summary) : 0; // ECO-R30 with the marbles of the daily gift
  // a run without marbles of its own: they leave the gift line
  const tile = (summary?.marblesEarned ? null : part('results-gift-marbles')) ?? part('results-tile-mangoes');
  const star = part('results-marble'), dot = part('results-marble-dot');
  if (!summary || !cfg || !tile || !star || !(count > 0) || played.has(summary)) return NONE; // RES-MF-R1

  const timers = new Set<number>();
  const later = (run: () => void, ms: number): void => {
    const id = clock.setTimeout(() => { timers.delete(id); run(); }, ms);
    timers.add(id);
  };
  const picture = image('marble', 'd4-mf-marble'); // made now, so the picture has until the launch to arrive
  if (dot && summary.marblesTotal - count <= 0) dot.hidden = true; // RES-MF-R4

  let layer: HTMLElement | null = null;
  let starAt: Point | null = null;
  let landed = false;

  const showPlus = (into: HTMLElement): void => { // RES-MF-R5
    const plus = el('span', 'd4-mf-plus', { 'data-qa': 'results-marble-plus' });
    plus.textContent = `+${count}`;
    if (starAt) {
      plus.style.left = `${starAt.x}px`;
      plus.style.top = `${starAt.y + star.offsetHeight / 2}px`;
    }
    plus.style.setProperty('--mf-fade-ms', `${cfg.plusFadeMs}ms`);
    into.appendChild(plus);
    later(() => plus.classList.add('is-out'), cfg.plusMs);
    later(() => { into.remove(); star.classList.remove('is-pop'); }, cfg.plusMs + cfg.plusFadeMs);
  };
  const pop = (): void => {
    star.style.setProperty('--mf-pop-ms', `${cfg.popMs}ms`);
    star.classList.remove('is-pop');
    void star.offsetWidth; // restarts the pop animation
    star.classList.add('is-pop');
  };
  // RES-MF-R4 the first landing also brings the dot and "+N"
  const land = (into: HTMLElement, withPop: boolean, left = 0): void => {
    onLand(left);
    if (withPop) pop();
    if (landed) return;
    landed = true;
    if (dot) dot.hidden = false;
    showPlus(into);
  };
  // RES-MF-R3 one element moves sideways (it bulges, then comes back), the one inside it upwards: together a curve
  const marble = (from: Point, to: Point): HTMLElement => {
    const x = el('span', 'd4-mf-x', { 'data-qa': 'results-marble-fly' });
    const y = el('span', 'd4-mf-y');
    y.appendChild(picture.cloneNode());
    x.appendChild(y);
    x.style.left = `${from.x}px`;
    x.style.top = `${from.y}px`;
    x.style.setProperty('--mf-dx', `${to.x - from.x}px`);
    x.style.setProperty('--mf-bx', `${Math.max(0, to.x - from.x) + cfg.arcPx}px`);
    x.style.setProperty('--mf-dy', `${to.y - from.y}px`);
    x.style.setProperty('--mf-ms', `${cfg.flyMs}ms`);
    return x;
  };
  const launch = (): void => {
    played.add(summary);
    const into = el('div', 'd4-mf-layer', { 'aria-hidden': 'true' });
    layer = into;
    screen.appendChild(into);
    // measured once, here; nothing reads the layout while the marbles fly
    const from = centreIn(screen, tile);
    starAt = centreIn(screen, star);
    if (isReducedMotion(screen)) { land(into, false); return; } // RES-MF-R7
    if (!from || !starAt || !(picture.complete && picture.naturalWidth > 0)) { land(into, true); return; } // no picture: never a broken one
    const to = starAt;
    const shown = Math.min(count, cfg.maxMarbles);
    const fly = (left: number): void => {
      const node = marble(from, to);
      into.appendChild(node);
      later(() => { node.remove(); land(into, true, left); }, cfg.flyMs);
    };
    onLaunch();
    fly(shown - 1);
    for (let i = 1; i < shown; i++) later(() => fly(shown - 1 - i), i * cfg.staggerMs);
  };

  return {
    start(countMs) { // RES-MF-R2
      const at = countMs + cfg.startDelayMs;
      later(launch, at);
      return at + (isReducedMotion(screen) ? 0 : cfg.flyMs + (Math.min(count, cfg.maxMarbles) - 1) * cfg.staggerMs);
    },
    dispose() {
      for (const id of timers) clock.clearTimeout(id);
      timers.clear();
      layer?.remove();
      layer = null;
      star.classList.remove('is-pop');
    },
  };
}
