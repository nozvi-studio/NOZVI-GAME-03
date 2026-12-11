// MM-R40 / MM-R41 Mystery reveal: frosted modal, capsule wobble and pop, then the skin or duplicate card. No Phaser.
import type { SkinId } from '../../art/skins';
import type { WonRarity } from '../../../meta';
import { marbleAsset } from '../../marble/marbleAssets';
import type { MotionClock } from '../clock';
import { skinPortraitUrl } from '../heroStage';
import { icon } from '../icons';
import { scrim } from '../overlays/overlayParts';
import type { UiBridge } from '../uiBridge';
import { el, rarityChipClass } from './screenParts';

export type RevealCard =
  | { kind: 'skin'; skinId: SkinId; rarity: WonRarity }
  | { kind: 'duplicate'; skinId: SkinId | null; rarity: WonRarity; amount: number };
export interface RevealOpts {
  host: HTMLElement; card: RevealCard; reduced: boolean; clock: MotionClock; t: UiBridge['t']; wobbleMs: number;
  onPop(): void; onEquip(): void; onClose(): void;
}
export interface RevealHandle { snapOpen(): void; dispose(): void }

export function openReveal(o: RevealOpts): RevealHandle {
  const { card, t } = o;
  const overlay = scrim('is-frost');
  overlay.classList.add('mm-reveal');
  Object.assign(overlay.dataset, { qa: 'marble-reveal' });
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', t('marble.reveal.title'));
  overlay.tabIndex = -1;
  const capsule = el('img', 'mm-reveal-capsule', { src: marbleAsset('capsuleClosed'), alt: '', draggable: 'false', 'data-qa': 'marble-reveal-capsule' });
  const sparkle = el('img', 'mm-reveal-sparkle', { src: marbleAsset('sparkle'), alt: '', draggable: 'false', 'aria-hidden': 'true' });
  sparkle.hidden = true;
  const box = el('div', `mm-reveal-card is-${card.rarity}`, { 'data-qa': 'marble-reveal-card' });
  box.hidden = true;
  if (card.skinId) box.appendChild(el('img', 'mm-reveal-portrait', { src: skinPortraitUrl(card.skinId), alt: '', 'data-qa': 'marble-reveal-portrait' }));
  const name = el('h2', 'mm-reveal-name', { 'data-qa': 'marble-reveal-name' });
  name.textContent = card.skinId ? t(`skin.${card.skinId}.name`) : t('marble.reveal.allOwned', { rarity: t(`rarity.${card.rarity}`) });
  const chip = el('span', rarityChipClass(card.rarity), { 'data-qa': 'marble-reveal-rarity' });
  chip.textContent = t(`rarity.${card.rarity}`);
  box.append(name, chip);
  const buttons: HTMLButtonElement[] = [];
  const button = (qa: string, label: string, cls: string, act: () => void): void => {
    const b = el('button', `d4-btn ${cls}`, { type: 'button', 'data-qa': qa });
    b.textContent = label;
    b.addEventListener('click', act);
    buttons.push(b);
  };
  if (card.kind === 'duplicate') {
    box.classList.add('is-owned');
    const stamp = el('span', 'mm-reveal-owned', { 'data-qa': 'marble-reveal-owned' });
    stamp.textContent = t('marble.reveal.owned');
    const converted = el('p', 'mm-reveal-converted');
    converted.innerHTML = icon('coin', { size: 20 });
    const label = el('span', '', { 'data-qa': 'marble-reveal-converted' });
    label.textContent = t('marble.reveal.converted', { n: card.amount });
    converted.appendChild(label);
    box.append(stamp, converted);
  } else {
    button('marble-reveal-equip', t('marble.reveal.equip'), 'd4-btn--green', () => { o.onEquip(); close(); });
  }
  button('marble-reveal-nice', t('marble.reveal.nice'), 'd4-btn--gold', () => close());
  const actions = el('div', 'mm-reveal-actions');
  actions.append(...buttons);
  box.appendChild(actions);
  overlay.append(capsule, sparkle, box);
  o.host.appendChild(overlay);

  let popTimer: number | null = null;
  let closed = false;
  const showOpen = (): void => {
    if (popTimer !== null) o.clock.clearTimeout(popTimer);
    popTimer = null;
    capsule.classList.remove('is-wobble');
    capsule.src = marbleAsset('capsuleOpen');
    sparkle.hidden = false;
    box.hidden = false;
    buttons[0]?.focus();
  };
  const dispose = (): void => {
    if (popTimer !== null) o.clock.clearTimeout(popTimer);
    popTimer = null;
    overlay.remove();
  };
  // MM-R40 closing removes the dialog and hands control back to the screen exactly once.
  const close = (): void => {
    if (closed) return;
    closed = true;
    dispose();
    o.onClose();
  };
  overlay.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); if (!box.hidden) close(); } // the pop and fanfare cannot be skipped by accident
    if (e.key === 'Tab') {
      e.preventDefault();
      if (box.hidden || buttons.length === 0) { overlay.focus(); return; }
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(i + 1) % buttons.length]?.focus();
    }
  });
  if (o.reduced) { showOpen(); o.onPop(); }
  else {
    capsule.classList.add('is-wobble');
    capsule.style.setProperty('--mm-wobble-ms', `${o.wobbleMs}ms`);
    overlay.focus();
    popTimer = o.clock.setTimeout(() => { popTimer = null; showOpen(); o.onPop(); }, o.wobbleMs);
  }
  return { snapOpen: () => { if (!closed && box.hidden) showOpen(); }, dispose };
}
