// MM-R80..R86 the total of a series: one label under the machine, its timers and the coins it sends to the counter.
import { marbleAsset } from '../../marble/marbleAssets';
import type { MotionClock } from '../clock';
import { icon } from '../icons';
import { NAV_ICON_URL } from '../navIcons';
import { centreIn } from '../reveal/revealLayout';
import type { Point } from '../reveal/revealTypes';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import type { MarbleCfg } from './marbleDom';
import type { SeriesTally } from './seriesModel';

export interface SeriesTotal {
  readonly el: HTMLElement;
  /** MM-R81 a marble or an egg is on screen: the running total counts what has landed. */
  update(tally: SeriesTally): void;
  /** MM-R82 the series is over: the final line. */
  finish(tally: SeriesTally): void;
  /** MM-R84 the "no marbles" notice has the space: a finished total goes, a running one waits. */
  setAside(aside: boolean): void;
  /** The label and its coins go at once. */
  clear(): void;
  /** Safe to call twice. */
  dispose(): void;
}

export interface SeriesTotalOpts {
  /** The flying coins live in it. */
  screen: HTMLElement;
  /** The coin counters they can fly to: the screen's own and, when the dock has taken over, the dock's. */
  counters(): HTMLElement[];
  clock: MotionClock;
  cfg: MarbleCfg;
  reduced(): boolean;
  t: UiBridge['t'];
}

interface Part { el: HTMLElement; text: HTMLElement }

function part(cls: string, qa: string, picture: HTMLElement | string): Part {
  const node = el('span', cls, { 'data-qa': qa });
  if (typeof picture === 'string') node.innerHTML = picture;
  else node.appendChild(picture);
  const text = el('span', 'd4-num');
  node.appendChild(text);
  return { el: node, text };
}

const picture = (src: string): HTMLImageElement => el('img', 'mm-total-picture', { src, alt: '', draggable: 'false' });

// MM-R82 pictures instead of words, so nothing has to be translated.
function createLabel(cfg: MarbleCfg) {
  const root = el('div', 'mm-total', { 'data-qa': 'marble-total', 'aria-hidden': 'true' });
  root.style.setProperty('--mm-sum-fade-ms', `${cfg.sumFadeMs}ms`);
  const box = el('div', 'mm-total-box');
  const sum = part('mm-total-sum', 'marble-total-value', icon('coin', { size: 18 }));
  const marbles = part('mm-total-item', 'marble-total-marbles', picture(marbleAsset('marble')));
  const skins = part('mm-total-item', 'marble-total-skins', picture(NAV_ICON_URL.skins));
  const items = el('div', 'mm-total-items');
  items.append(marbles.el, skins.el);
  box.append(sum.el, items);
  root.appendChild(box);
  root.hidden = true;
  return { root, box, sum, items, marbles, skins };
}

type Label = ReturnType<typeof createLabel>;

interface Shown { coins: number; marbles: number; skins: number; big: boolean; final: boolean }

function draw(label: Label, t: UiBridge['t'], s: Shown): void {
  label.sum.el.hidden = s.coins <= 0;
  label.sum.text.textContent = s.coins > 0 ? t('marble.reveal.plus', { n: s.coins }) : '';
  label.marbles.el.hidden = s.marbles <= 0;
  label.marbles.text.textContent = `×${s.marbles}`;
  label.skins.el.hidden = s.skins <= 0;
  label.skins.text.textContent = `×${s.skins}`;
  label.items.hidden = s.marbles <= 0 && s.skins <= 0;
  label.root.classList.toggle('is-big', s.big);
  label.root.classList.toggle('is-final', s.final);
  label.root.hidden = false;
}

/** One coin on an arc from the label to the counter; the two nested moves are the reveal's (marble.css). */
function coinEl(cfg: MarbleCfg, i: number, from: Point, to: Point): HTMLElement {
  const coin = el('span', 'mm-total-coin', { 'data-qa': 'marble-total-coin' });
  const face = el('span', 'mm-total-coin-face');
  face.innerHTML = icon('coin', { size: 26 });
  coin.appendChild(face);
  coin.style.left = `${from.x}px`;
  coin.style.top = `${from.y}px`;
  coin.style.setProperty('--mm-coin-dx', `${to.x - from.x}px`);
  coin.style.setProperty('--mm-coin-dy', `${to.y - from.y}px`);
  coin.style.setProperty('--mm-coin-ms', `${cfg.sumCoinFlyMs}ms`);
  coin.style.setProperty('--mm-coin-delay', `${i * cfg.sumCoinStaggerMs}ms`);
  return coin;
}

// MM-R83 the counter holds the coins already (MM-R74): they only fly and it pulses, its number stays.
function coinFlight({ screen, counters, clock, cfg }: SeriesTotalOpts) {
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
  const launch = (source: HTMLElement): void => {
    const from = centreIn(screen, source), to = target();
    if (!from || !to) return; // no layout: no coins to a wrong place
    const into = el('div', 'mm-total-coins', { 'aria-hidden': 'true' });
    layer = into;
    screen.appendChild(into);
    for (let i = 0; i < cfg.sumCoinCount; i++) {
      const coin = coinEl(cfg, i, from, to);
      into.appendChild(coin);
      const id = clock.setTimeout(() => {
        timers.delete(id);
        coin.remove();
        pulse();
      }, i * cfg.sumCoinStaggerMs + cfg.sumCoinFlyMs);
      timers.add(id);
    }
  };
  return { launch, clear };
}

// MM-R82 one step bigger with each landing from `sumBigFromMarbles`, up to `sumGrowMax`.
const grown = (cfg: MarbleCfg, marbles: number): number =>
  Math.min(cfg.sumGrowMax, 1 + cfg.sumGrowStep * Math.max(0, marbles - cfg.sumBigFromMarbles + 1));

export function createSeriesTotal(o: SeriesTotalOpts): SeriesTotal {
  const { clock, cfg, reduced, t } = o;
  const label = createLabel(cfg);
  const coins = coinFlight(o);
  const { root, box } = label;
  let timer: number | null = null;
  let finished = false;
  let waiting: SeriesTally | null = null; // the final line that the notice holds back
  let aside = false;
  const still = (): void => { box.classList.remove('is-bump-a', 'is-bump-b', 'is-pop'); };
  const size = (marbles: number): void => {
    root.style.setProperty('--mm-total-scale', String(reduced() ? 1 : grown(cfg, marbles)));
  };
  const clear = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    finished = false;
    waiting = null;
    coins.clear();
    still();
    root.hidden = true;
    root.classList.remove('is-out', 'is-big', 'is-final');
    root.style.removeProperty('--mm-total-scale');
  };
  // two animation names, so the bounce starts again without a layout read
  const bump = (): void => {
    const again = box.classList.contains('is-bump-a');
    still();
    box.classList.add(again ? 'is-bump-b' : 'is-bump-a');
  };
  // MM-R84 it stays for a moment after the last landing, then fades.
  const leaveAfter = (ms: number): void => {
    timer = clock.setTimeout(() => {
      root.classList.add('is-out');
      timer = clock.setTimeout(clear, cfg.sumFadeMs);
    }, ms);
  };
  // MM-R82 / MM-R85 the final line: the total, the marbles of a big series, the new skins.
  const present = (s: SeriesTally): void => {
    const big = s.count >= cfg.sumBigFromMarbles;
    draw(label, t, { coins: s.shown, marbles: big ? s.count : 0, skins: s.skins, big, final: true });
    size(s.count);
    still();
    if (big && !reduced()) {
      box.classList.add('is-pop');
      if (s.shown > 0) coins.launch(label.sum.el);
    }
    leaveAfter(big ? cfg.sumBigStayMs : cfg.sumStayMs);
  };
  return {
    el: root,
    update: s => {
      if (finished || s.landed < cfg.sumFromMarbles || s.shown <= 0) return;
      const big = s.landed >= cfg.sumBigFromMarbles;
      draw(label, t, { coins: s.shown, marbles: 0, skins: 0, big, final: false });
      size(s.landed);
      if (big && !reduced()) bump();
    },
    finish: s => {
      if (s.count < cfg.sumFromMarbles) return clear(); // MM-R80
      finished = true;
      // a copy: the series closes right after this
      if (aside) waiting = { count: s.count, landed: s.landed, shown: s.shown, skins: s.skins };
      else present(s);
    },
    setAside: on => {
      if (on === aside) return;
      aside = on;
      root.classList.toggle('is-aside', on);
      if (on) {
        if (finished && !waiting) clear();
      } else if (waiting) {
        present(waiting);
        waiting = null;
      }
    },
    clear,
    dispose: clear,
  };
}
