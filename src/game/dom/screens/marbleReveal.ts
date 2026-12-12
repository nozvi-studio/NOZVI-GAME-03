// MM-R40 / MM-R41 Mystery reveal: frosted modal, egg wobble, crack and split (MM-R52), then the skin or duplicate card. No Phaser.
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
  host: HTMLElement; card: RevealCard; reduced: boolean; clock: MotionClock; t: UiBridge['t']; wobbleMs: number; splitMs: number; haloSpinMs: number;
  onPop(): void; onEquip(): void; onClose(): void;
}
export interface RevealHandle { snapOpen(): void; dispose(): void }

const CRACK_AT = 2 / 3; // MM-R52 the cracked frame shows for the last third of the wobble

export function openReveal(o: RevealOpts): RevealHandle {
  const { card, t } = o;
  const overlay = scrim('is-frost');
  overlay.classList.add('mm-reveal');
  Object.assign(overlay.dataset, { qa: 'marble-reveal' });
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', t('marble.reveal.title'));
  overlay.tabIndex = -1;
  const part = (cls: string, asset: 'eggWhole' | 'eggTop' | 'eggBottom', qa: string): HTMLImageElement =>
    el('img', cls, { src: marbleAsset(asset), alt: '', draggable: 'false', 'data-qa': qa });
  const stage = el('div', 'mm-reveal-egg-stage', { 'aria-hidden': 'true' });
  const egg = part('mm-reveal-egg', 'eggWhole', 'marble-reveal-egg');
  stage.appendChild(egg);
  const sparkle = el('img', 'mm-reveal-sparkle', { src: marbleAsset('sparkle'), alt: '', draggable: 'false', 'aria-hidden': 'true' });
  sparkle.hidden = true;
  const box = el('div', `mm-reveal-card is-${card.rarity}`, { 'data-qa': 'marble-reveal-card' });
  box.hidden = true;
  let hero: HTMLElement | null = null;
  if (card.skinId) { // MM-R52 the skin is the hero where the egg was: a slowly spinning halo behind a large portrait, above the card
    hero = el('div', 'mm-reveal-hero');
    hero.hidden = true;
    const halo = el('img', 'mm-reveal-halo', { src: marbleAsset('halo'), alt: '', draggable: 'false', 'aria-hidden': 'true', 'data-qa': 'marble-reveal-halo' });
    halo.style.setProperty('--mm-halo-ms', `${o.haloSpinMs}ms`);
    hero.append(halo, el('img', 'mm-reveal-portrait', { src: skinPortraitUrl(card.skinId), alt: '', 'data-qa': 'marble-reveal-portrait' }));
  }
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
    hero?.classList.add('is-owned');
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
  const spot = el('div', 'mm-reveal-spot'); // MM-R52 egg and skin share one grid cell: the skin pops where the egg was, removing the halves reflows nothing
  spot.append(stage);
  if (hero) spot.appendChild(hero);
  overlay.append(spot, sparkle, box);
  o.host.appendChild(overlay);

  let crackTimer: number | null = null;
  let popTimer: number | null = null;
  let removeTimer: number | null = null;
  let closed = false;
  const clearTimers = (): void => {
    for (const id of [crackTimer, popTimer, removeTimer]) if (id !== null) o.clock.clearTimeout(id);
    crackTimer = popTimer = removeTimer = null;
  };
  const removeEgg = (): void => { stage.replaceChildren(); };
  const showCard = (): void => {
    sparkle.hidden = false;
    if (hero) hero.hidden = false;
    box.hidden = false;
    buttons[0]?.focus();
  };
  // MM-R52 the egg splits: halves fly apart and fade, then are removed; the card with the halo shows.
  const split = (): void => {
    const top = part('mm-reveal-egg-half is-top', 'eggTop', 'marble-reveal-egg-top');
    const bottom = part('mm-reveal-egg-half is-bottom', 'eggBottom', 'marble-reveal-egg-bottom');
    for (const h of [top, bottom]) h.style.setProperty('--mm-split-ms', `${o.splitMs}ms`);
    stage.replaceChildren(top, bottom);
    showCard();
    removeTimer = o.clock.setTimeout(() => { removeTimer = null; removeEgg(); }, o.splitMs);
  };
  const showOpen = (): void => { clearTimers(); removeEgg(); showCard(); };
  const dispose = (): void => {
    clearTimers();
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
    egg.classList.add('is-wobble');
    egg.style.setProperty('--mm-wobble-ms', `${o.wobbleMs}ms`);
    overlay.focus();
    crackTimer = o.clock.setTimeout(() => { crackTimer = null; egg.src = marbleAsset('eggCracked'); }, Math.floor(o.wobbleMs * CRACK_AT));
    popTimer = o.clock.setTimeout(() => { popTimer = null; split(); o.onPop(); }, o.wobbleMs);
  }
  const snapOpen = (): void => {
    if (closed) return;
    if (box.hidden) showOpen();
    else { clearTimers(); removeEgg(); }
  };
  return { snapOpen, dispose };
}
