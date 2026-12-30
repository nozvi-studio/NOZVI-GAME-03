// META3-R8 the one action button under the identity line: EQUIP, BUY (a skin, or a pack of shards: ECO-R27), NEED, "Back tomorrow" or
// the recessed EQUIPPED badge.
import type { CharactersView } from '../../flow/charactersView';
import { shakeDenied } from '../animate';
import type { MotionClock } from '../clock';
import { ctaButton, el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';

export interface ActionFooter {
  readonly el: HTMLElement;
  /** Builds the button anew for this view. */
  show(v: CharactersView): void;
  /** Focus back on the button, without a focus ring and without scrolling. */
  focus(): void;
  shake(clock: MotionClock | undefined): void;
}

function actionButton(t: UiBridge['t'], a: CharactersView['action'], onAction: () => void): HTMLButtonElement {
  const label = a.kind === 'equipped' ? t('characters.equipped')
    : a.kind === 'equip' ? t('characters.equip')
      : a.kind === 'buy' ? t('characters.buy', { n: a.price })
        : a.kind === 'today' ? t('characters.tomorrow')
          : t('characters.need', { n: a.missing });
  const tone = a.kind === 'buy' || a.kind === 'equip' ? 'green' : 'flat';
  const ic = a.kind === 'equipped' ? 'check' : a.kind === 'buy' || a.kind === 'need' ? 'coin' : undefined;
  const button = ctaButton('chars-action', label, tone, onAction, ic);
  if (a.kind === 'buy' || a.kind === 'need') {
    // same coin as the top bar pill (META3-R31 also on the locked NEED button)
    button.querySelector('svg')?.replaceWith(el('i', 'd4-chars-buy-coin', { 'aria-hidden': 'true' }));
  }
  if (a.kind === 'need' || a.kind === 'today') button.classList.add('is-need'); // META3-R31 dark-teal, not light grey
  if (a.kind === 'equipped') {
    button.classList.add('is-equipped-badge');
    button.setAttribute('aria-disabled', 'true');
  }
  return button;
}

export function createActionFooter(t: UiBridge['t'], onAction: () => void): ActionFooter {
  const footer = el('footer', 'd4-chars-footer');
  let button: HTMLButtonElement | null = null;
  return {
    el: footer,
    show: v => {
      footer.innerHTML = '';
      button = actionButton(t, v.action, onAction);
      footer.appendChild(button);
    },
    focus: () => button?.focus({ preventScroll: true, focusVisible: false } as FocusOptions),
    shake: clock => {
      if (button) shakeDenied(button, clock);
    },
  };
}
