// ECO-R30 the daily gift on Results: one line with what came, or a button to the egg that waits on Home. Pure: no Phaser.
import { giftLine } from '../../flow/giftView';
import { eggArt } from '../../marble/marbleAssets';
import type { RunSummary, Session } from '../../../session';
import { giftPay } from '../gift/giftPay';
import { image } from '../marble/marbleDom';
import { NAV_ICON_URL } from '../navIcons';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';

export interface GiftLineOpts {
  gift: RunSummary['gift'];
  session: Pick<Session, 'giftModel'>;
  t: UiBridge['t'];
  /** To Home, where the egg is opened. */
  onEgg(): void;
}

function label(text: string): HTMLElement {
  const node = el('span', 'd4-results-gift-text');
  node.textContent = text;
  return node;
}

/** null when the run brought no gift. */
export function createGiftLine({ gift, session, t, onEgg }: GiftLineOpts): HTMLElement | null {
  const line = giftLine(gift);
  if (line === null) return null;
  if (line.kind === 'egg') {
    const button = el('button', 'd4-results-gift is-egg', { type: 'button', 'data-qa': 'results-gift-egg' });
    const arrow = el('span', 'd4-results-gift-arrow', { 'aria-hidden': 'true' });
    arrow.textContent = '›';
    button.append(image(eggArt(session.giftModel().eggColour, 'whole'), 'd4-results-gift-img'), label(t('results.gift.egg')), arrow);
    button.addEventListener('click', onEgg);
    return button;
  }
  const row = el('div', 'd4-results-gift', { 'data-qa': 'results-gift' });
  row.append(
    el('img', 'd4-results-gift-img', { src: NAV_ICON_URL['gift-daily'], alt: '', draggable: 'false' }),
    label(t('results.gift.day', { n: line.day, of: line.of })),
    ...line.pays.map(pay => {
      const node = giftPay(pay, t('marble.reveal.plus', { n: pay.amount }), t);
      node.dataset.qa = `results-gift-${pay.kind}`; // RES-MF-R3 the marbles of a run without mangoes start here
      return node;
    }),
  );
  return row;
}
