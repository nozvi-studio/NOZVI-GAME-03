// META3-R8 the buttons under the identity line: EQUIP, BUY, NEED or the recessed EQUIPPED badge; for a locked Rare or Epic a pack of shards
// for coins and, beside it, the exchange of "?" shards (ECO-R12, R13, R27).
import type { CharactersView } from '../../flow/charactersView';
import { shakeDenied } from '../animate';
import type { MotionClock } from '../clock';
import { ctaButton, el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import { coinPicture, exchangeButton, packButton } from './packButtons';

export type FooterButton = 'action' | 'exchange';

export interface ActionFooter {
  readonly el: HTMLElement;
  /** Builds the buttons anew for this view; a focused one keeps the focus. */
  show(v: CharactersView): void;
  /** What the buttons say now; null before the first `show`. */
  shown(): CharactersView | null;
  /** Focus back on the action button, without a focus ring and without scrolling. */
  focus(): void;
  shake(which: FooterButton, clock: MotionClock | undefined): void;
}

export interface FooterTaps { onAction(): void; onExchange(): void }

function skinButton(t: UiBridge['t'], a: CharactersView['action'], onAction: () => void): HTMLButtonElement {
  const label = a.kind === 'equipped' ? t('characters.equipped')
    : a.kind === 'equip' ? t('characters.equip')
      : a.kind === 'buy' ? t('characters.buy', { n: a.price }) : t('characters.need', { n: a.missing });
  const tone = a.kind === 'buy' || a.kind === 'equip' ? 'green' : 'flat';
  const button = ctaButton('chars-action', label, tone, onAction, a.kind === 'equipped' ? 'check' : undefined);
  if (a.kind === 'buy' || a.kind === 'need') button.prepend(coinPicture()); // same coin as the top bar pill
  if (a.kind === 'need') button.classList.add('is-need'); // META3-R31 dark-teal, not light grey
  if (a.kind === 'equipped') {
    button.classList.add('is-equipped-badge');
    button.setAttribute('aria-disabled', 'true');
  }
  return button;
}

export function createActionFooter(t: UiBridge['t'], { onAction, onExchange }: FooterTaps): ActionFooter {
  const footer = el('footer', 'd4-chars-footer');
  let view: CharactersView | null = null;
  let buttons: Record<FooterButton, HTMLButtonElement | null> = { action: null, exchange: null };
  return {
    el: footer,
    show: v => {
      view = v;
      const focused = document.activeElement;
      const had = (['action', 'exchange'] as const).find(k => buttons[k] !== null && buttons[k] === focused);
      const { shards, action, exchange } = v;
      const main = shards ? packButton(t, action, shards, onAction) : skinButton(t, action, onAction);
      buttons = { action: main, exchange: shards && exchange && exchangeButton(t, exchange, shards, onExchange) };
      footer.replaceChildren(main, ...(buttons.exchange ? [buttons.exchange] : []));
      if (had) (buttons[had] ?? main).focus({ preventScroll: true });
    },
    shown: () => view,
    focus: () => buttons.action?.focus({ preventScroll: true, focusVisible: false } as FocusOptions),
    shake: (which, clock) => {
      const button = buttons[which];
      if (button) shakeDenied(button, clock);
    },
  };
}
