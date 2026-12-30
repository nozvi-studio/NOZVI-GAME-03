// ECO-R14 what one day of the daily gift holds: the picture of coins or marbles with its number. Pure: no Phaser.
import type { GiftPay } from '../../flow/giftView';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';

const PICTURE: Record<GiftPay['kind'], string> = { coins: '/ui/currency/coin.webp', marbles: '/ui/currency/marble.webp' };

export const hiddenText = (text: string): HTMLElement => {
  const span = el('span', 'd4-sr-only');
  span.textContent = text;
  return span;
};

function spoken({ kind, amount }: GiftPay, t: UiBridge['t']): string {
  if (kind === 'coins') return t('marble.odds.coins', { n: amount });
  return amount === 1 ? t('nav.marblesAria.one') : t('nav.marblesAria', { n: amount });
}

/** `text` is what stands beside the picture; a screen reader hears the amount with its unit. */
export function giftPay(pay: GiftPay, text: string, t: UiBridge['t']): HTMLElement {
  const node = el('span', 'd4-gift-pay', { 'data-qa': `gift-${pay.kind}` });
  const number = el('b', 'd4-num', { 'aria-hidden': 'true' });
  number.textContent = text;
  node.append(el('img', 'd4-gift-pay-img', { src: PICTURE[pay.kind], alt: '', draggable: 'false' }), number, hiddenText(spoken(pay, t)));
  return node;
}
