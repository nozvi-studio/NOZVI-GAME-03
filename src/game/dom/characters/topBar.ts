// MEC-011-R14 the top row of the Skins screen: the title, the coins and the "?" shards.
import type { MotionClock } from '../clock';
import { mysticPageTitleSvg } from '../mysticIcons';
import { shardPiece } from '../shardPiece';
import { coinPill, el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';

export interface TopBar {
  readonly el: HTMLElement;
  /** Counts up to the new value. */
  showCoins(n: number): void;
  /** ECO-R29 the stock of "?" shards; nothing at 0. */
  showWild(n: number): void;
  dispose(): void;
}

const WILD_PX = 22;

function wildPill(t: UiBridge['t']): { el: HTMLElement; show(n: number): void } {
  const pill = el('div', 'd4-chars-wild', { 'data-qa': 'chars-wild' });
  const label = el('span', 'd4-sr-only');
  label.textContent = t('characters.wild');
  const num = el('span', 'd4-num');
  pill.append(shardPiece({ tier: 'wild', skinId: null, sizePx: WILD_PX }), label, num);
  return {
    el: pill,
    show: n => {
      pill.hidden = n <= 0;
      num.textContent = String(n);
    },
  };
}

export function createTopBar(t: UiBridge['t'], coinCount: number, clock: MotionClock | undefined): TopBar {
  const top = el('header', 'd4-chars-top');
  // NAV-R7 no Back: the dock Skin tab is the way out, the spacer keeps the header grid
  const spacer = el('span', 'd4-nav-spacer', { 'aria-hidden': 'true' });
  const title = el('h1', 'd4-chars-title d4-mystic-title-wrap');
  const titleSr = el('span', 'd4-sr-only', { 'data-qa': 'chars-title' });
  titleSr.textContent = t('characters.title');
  title.innerHTML = mysticPageTitleSvg(t('characters.title'));
  title.appendChild(titleSr);
  const coinsWrap = el('div', 'd4-chars-coins-wrap');
  const coins = coinPill('chars-coins', coinCount);
  coinsWrap.appendChild(coins.el);
  const wild = wildPill(t);
  top.append(spacer, title, coinsWrap, wild.el);
  return { el: top, showCoins: n => coins.set(n, clock), showWild: wild.show, dispose: () => coins.cancel() };
}
