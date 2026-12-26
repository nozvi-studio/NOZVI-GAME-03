// MEC-011-R14 the top row of the Skins screen: the title and the coins.
import type { MotionClock } from '../clock';
import { mysticPageTitleSvg } from '../mysticIcons';
import { coinPill, el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';

export interface TopBar {
  readonly el: HTMLElement;
  /** Counts up to the new value. */
  showCoins(n: number): void;
  dispose(): void;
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
  top.append(spacer, title, coinsWrap);
  return { el: top, showCoins: n => coins.set(n, clock), dispose: () => coins.cancel() };
}
