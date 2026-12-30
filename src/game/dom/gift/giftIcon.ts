// ECO-R31 the calendar of the daily gift on Home, "n / 7" under it and a dot while something waits. Pure: no Phaser.
import { giftIcon } from '../../flow/giftView';
import { eggArt } from '../../marble/marbleAssets';
import type { GiftModel } from '../../../session';
import { image } from '../marble/marbleDom';
import { NAV_ICON_URL } from '../navIcons';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';

export interface GiftIconButton {
  readonly el: HTMLButtonElement;
  update(m: GiftModel): void;
}

export function createGiftIcon(t: UiBridge['t'], onTap: () => void): GiftIconButton {
  const button = el('button', 'd4-gift-icon', { type: 'button', 'data-qa': 'home-gift', 'aria-haspopup': 'dialog' });
  button.addEventListener('click', onTap);
  return {
    el: button,
    update(m) {
      const v = giftIcon(m);
      button.hidden = v === null;
      button.replaceChildren();
      if (v === null) return;
      button.classList.toggle('is-waiting', v.dot);
      button.appendChild(v.picture === 'egg' ? image(eggArt(m.eggColour, 'whole'), 'd4-gift-icon-img')
        : el('img', 'd4-gift-icon-img', { src: NAV_ICON_URL['gift-daily'], alt: '', draggable: 'false' }));
      if (v.dot) button.appendChild(el('i', 'd4-gift-dot', { 'data-qa': 'home-gift-dot' }));
      if (v.progress === null) {
        button.setAttribute('aria-label', t('results.gift.egg'));
        return;
      }
      const { n, of } = v.progress, count = el('span', 'd4-gift-count d4-num', { 'data-qa': 'home-gift-count' });
      count.textContent = `${n} / ${of}`;
      button.appendChild(count);
      const name = t('gift.aria', { n, of });
      const waits = m.eggs > 0 ? 'gift.note.open' : 'gift.note.play';
      button.setAttribute('aria-label', v.dot ? `${name}. ${t(waits)}` : name);
    },
  };
}
