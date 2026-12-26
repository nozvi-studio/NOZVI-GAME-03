// MM-R2 the top row: title, odds button, marbles and coins.
import type { UiBridge } from '../uiBridge';
import { mysticButtonIcon, mysticPageTitleSvg } from '../mysticIcons';
import { coinPill, el } from '../screens/screenParts';
import { image } from './marbleDom';

export interface TopBar {
  readonly el: HTMLElement;
  readonly info: HTMLButtonElement;
  readonly coins: ReturnType<typeof coinPill>;
  setMarbles(n: number): void;
}

export function createTopBar(t: UiBridge['t'], coinCount: number): TopBar {
  const top = el('header', 'mm-top');
  // NAV-R5 no Back: the dock is the way out, the spacer keeps the header grid
  const spacer = el('span', 'd4-nav-spacer', { 'aria-hidden': 'true' });
  const title = el('h1', 'mm-title d4-mystic-title-wrap');
  title.innerHTML = mysticPageTitleSvg(t('marble.title'));
  const titleSr = el('span', 'd4-sr-only', { 'data-qa': 'marble-title' });
  titleSr.textContent = t('marble.title');
  title.appendChild(titleSr);
  const marbles = el('div', 'd4-chip mm-marbles', { 'data-qa': 'marble-marbles' });
  const marbleCount = el('span', 'd4-num');
  marbles.append(image('marble', 'mm-marble-icon'), marbleCount);
  const coins = coinPill('marble-coins', coinCount);
  const info = el('button', 'd4-icon-btn', {
    type: 'button', 'data-qa': 'marble-info', 'aria-label': t('marble.odds.title'), 'aria-haspopup': 'dialog',
  });
  info.innerHTML = mysticButtonIcon('info');
  const currencies = el('div', 'mm-currencies');
  currencies.append(marbles, coins.el);
  top.append(spacer, title, info, currencies);
  return { el: top, info, coins, setMarbles: n => { marbleCount.textContent = String(n); } };
}
