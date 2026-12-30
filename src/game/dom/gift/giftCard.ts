// ECO-R31 the card of the daily gift: seven days, the egg on the last one, and one thing to do. Pure: no Phaser.
import { giftCard, type GiftCard, type GiftDayState } from '../../flow/giftView';
import { eggArt } from '../../marble/marbleAssets';
import type { GiftModel } from '../../../session';
import { image } from '../marble/marbleDom';
import { scrim, sheet } from '../overlays/overlayParts';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import { giftPay, hiddenText } from './giftPay';

export interface GiftCardActions {
  /** Starts a run as PLAY does. */
  play(): void;
  openEgg(egg: HTMLElement): void;
  /** `tapped`: with a button, not by Escape or beside the card. */
  close(tapped: boolean): void;
}
export interface GiftCardParts { overlay: HTMLElement; first: HTMLElement }

const NOTE = { open: 'gift.note.open', play: 'gift.note.play', back: 'gift.note.back' } as const;

function cell(day: number, state: GiftDayState, t: UiBridge['t']): HTMLElement {
  const node = el('li', `d4-gift-day is-${state}`, { 'data-qa': `gift-day-${day}` });
  if (state === 'today') node.setAttribute('aria-current', 'date');
  const name = el('small');
  name.textContent = t('gift.day', { n: day });
  node.appendChild(name);
  if (state === 'done') node.append(el('i', 'd4-gift-tick', { 'aria-hidden': 'true' }), hiddenText(t('gift.done')));
  return node;
}

function eggCell({ egg }: GiftCard, t: UiBridge['t']): { node: HTMLElement; picture: HTMLElement } {
  const node = cell(egg.day, egg.state, t);
  node.classList.add('is-egg');
  const picture = image(eggArt(egg.colour, 'whole'), 'd4-gift-egg');
  picture.alt = t('gift.egg');
  node.appendChild(picture);
  if (egg.count > 1) {
    const count = el('b', 'd4-gift-eggs d4-num', { 'data-qa': 'gift-egg-count' });
    count.textContent = `×${egg.count}`;
    node.appendChild(count);
  }
  return { node, picture };
}

/** `back` is no button: there is nothing to do until tomorrow. */
function actionOf(v: GiftCard, t: UiBridge['t'], run: () => void): HTMLElement {
  if (v.action === 'back') {
    const quiet = el('p', 'd4-gift-back', { 'data-qa': 'gift-back' });
    quiet.textContent = t('gift.back');
    return quiet;
  }
  const button = el('button', `d4-btn d4-btn--cta d4-cta is-green d4-gift-action is-${v.action}`,
    { type: 'button', 'data-qa': `gift-${v.action}` });
  const label = el('span');
  label.textContent = t(`gift.${v.action}`);
  button.appendChild(label);
  button.addEventListener('click', run);
  return button;
}

/** Tab stays in the card, Escape closes it. */
function bindKeys(overlay: HTMLElement, stops: readonly HTMLElement[], close: () => void): void {
  overlay.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
    if (e.key !== 'Tab') return;
    e.preventDefault();
    const at = stops.indexOf(document.activeElement as HTMLElement), step = e.shiftKey ? stops.length - 1 : 1;
    stops[(Math.max(0, at) + step) % stops.length]?.focus();
  });
}

export function buildGiftCard(m: GiftModel, t: UiBridge['t'], actions: GiftCardActions): GiftCardParts {
  const v = giftCard(m);
  const overlay = scrim('is-frost');
  overlay.classList.add('d4-gift');
  const card = sheet('gift-card');
  card.classList.add('d4-gift-card');
  const title = el('h2', 'd4-gift-title', { id: 'gift-title' });
  title.textContent = m.on ? t('gift.title', { n: m.of }) : t('gift.egg');
  card.setAttribute('aria-labelledby', title.id);
  const close = el('button', 'd4-gift-close', { type: 'button', 'data-qa': 'gift-close', 'aria-label': t('marble.odds.close') });
  close.textContent = '✕';
  close.addEventListener('click', () => actions.close(true));
  const days = el('ol', 'd4-gift-days');
  for (const d of v.days) {
    const node = cell(d.day, d.state, t);
    node.append(...d.pays.map(pay => giftPay(pay, String(pay.amount), t)));
    days.appendChild(node);
  }
  const egg = eggCell(v, t);
  days.appendChild(egg.node);
  const action = actionOf(v, t, () => (v.action === 'open' ? actions.openEgg(egg.picture) : actions.play()));
  const note = el('p', 'd4-gift-note', { id: 'gift-note', 'data-qa': 'gift-note' });
  note.textContent = t(NOTE[v.action]);
  card.setAttribute('aria-describedby', note.id);
  card.append(title, days, action, note, close);
  overlay.appendChild(card);
  overlay.addEventListener('click', e => { if (e.target === overlay) actions.close(false); });
  bindKeys(overlay, action instanceof HTMLButtonElement ? [action, close] : [close], () => actions.close(false));
  return { overlay, first: action instanceof HTMLButtonElement ? action : close };
}
