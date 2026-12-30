// MM-R90 / MM-R91 the total of a big series as a banner in the middle of the screen: it closes by itself, a tap closes it sooner.
import { marbleAsset } from '../../marble/marbleAssets';
import { countUp } from '../animate';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import { createCoinFlight, type CoinFlightOpts } from './coinFlight';
import { coinArt } from './marbleDom';
import type { SeriesTally } from './seriesModel';
import { createSeriesPrizes } from './seriesPrizes';

export interface SeriesBanner {
  readonly isOpen: boolean;
  open(tally: SeriesTally): void;
  /** Gone at once, with its coins; `onClosed` is not called. */
  clear(): void;
}

export interface SeriesBannerOpts extends CoinFlightOpts {
  reduced(): boolean;
  t: UiBridge['t'];
  /** AUD-R16 the banner opens and starts to count. */
  onOpen(): void;
  /** AUD-R16 the total sounds: its run-up starts `bannerTotalLeadMs` before the number is complete, its chord falls on it. */
  onTotal(): void;
  /** It closed by itself or by a tap. */
  onClosed(): void;
}

interface Item { el: HTMLElement; text: HTMLElement }

function item(qa: string, src: string): Item {
  const node = el('span', 'mm-banner-item', { 'data-qa': qa });
  const text = el('span', 'd4-num');
  node.append(el('img', 'mm-banner-picture', { src, alt: '', draggable: 'false' }), text);
  return { el: node, text };
}

const showItem = (it: Item, n: number): void => {
  it.el.hidden = n <= 0;
  it.text.textContent = n > 0 ? `×${n}` : '';
};

function build(t: UiBridge['t']) {
  const root = el('div', 'mm-banner', { 'data-qa': 'marble-banner', 'aria-hidden': 'true' }); // the result line tells it (MM-R75)
  const box = el('div', 'mm-banner-box');
  const title = el('div', 'mm-banner-title');
  title.textContent = t('marble.total.title');
  const sum = el('div', 'mm-banner-sum');
  sum.appendChild(coinArt(42));
  const value = el('span', 'd4-num', { 'data-qa': 'marble-banner-value' });
  sum.appendChild(value);
  const marbles = item('marble-banner-marbles', marbleAsset('marble'));
  const eggs = item('marble-banner-eggs', marbleAsset('eggMystery'));
  const prizes = createSeriesPrizes('marble-banner', 'mm-banner-item', 'mm-banner-picture'); // ECO-R24
  const items = el('div', 'mm-banner-items');
  items.append(marbles.el, eggs.el, ...prizes.els);
  box.append(title, sum, items);
  const rays = el('img', 'mm-banner-rays', { src: marbleAsset('raysGold'), alt: '', draggable: 'false' });
  root.append(rays, box);
  root.hidden = true;
  return { root, sum, value, marbles, eggs, prizes };
}

export function createSeriesBanner(o: SeriesBannerOpts): SeriesBanner {
  const { screen, clock, cfg, reduced, t } = o;
  const view = build(t);
  const { root } = view;
  screen.appendChild(root);
  const coins = createCoinFlight(o);
  const timers = new Set<number>();
  let stopCount: (() => void) | null = null;
  let openedAt = 0;
  let leaving = false;
  const after = (ms: number, run: () => void): void => {
    const id = clock.setTimeout(() => { timers.delete(id); run(); }, ms);
    timers.add(id);
  };
  const stop = (): void => {
    for (const id of timers) clock.clearTimeout(id);
    timers.clear();
    stopCount?.();
    stopCount = null;
  };
  const clear = (): void => {
    stop();
    coins.clear();
    leaving = false;
    root.hidden = true;
    root.classList.remove('is-out');
    screen.classList.remove('is-banner');
  };
  const leave = (fadeMs: number): void => {
    stop();
    leaving = true;
    root.style.setProperty('--mm-banner-fade-ms', `${fadeMs}ms`);
    root.classList.add('is-out');
    after(fadeMs, () => { clear(); o.onClosed(); });
  };
  const plus = (n: number): string => t('marble.reveal.plus', { n });
  root.addEventListener('click', () => {
    if (leaving || clock.now() - openedAt < cfg.bannerGuardMs) return; // the last of many quick taps on PUSH must not close it
    leave(cfg.skipFadeMs);
  });
  return {
    get isOpen() { return !root.hidden; },
    open: s => {
      clear();
      openedAt = clock.now();
      view.sum.hidden = s.shown <= 0;
      showItem(view.marbles, s.count);
      showItem(view.eggs, s.eggs);
      view.prizes.show(s);
      root.hidden = false;
      screen.classList.add('is-banner');
      const still = reduced(), total = s.shown;
      view.value.textContent = plus(still ? total : 0);
      const counts = !still && total > 0;
      if (counts) {
        o.onOpen();
        after(cfg.bannerCountDelayMs, () => { stopCount = countUp(view.value, 0, total, cfg.bannerCountMs, clock, plus); });
        after(cfg.bannerCoinsAtMs, () => coins.launch(view.sum));
      }
      if (counts) after(cfg.bannerCountDelayMs + cfg.bannerCountMs - cfg.bannerTotalLeadMs, o.onTotal);
      else o.onTotal();
      after(cfg.sumBigStayMs, () => leave(cfg.sumFadeMs));
    },
    clear,
  };
}
