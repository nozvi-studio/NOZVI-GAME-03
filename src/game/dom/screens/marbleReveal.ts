// MM-R40 / MM-R41 Mystery reveal: frosted modal, tap-to-open egg (MM-R55), BOOM and split (MM-R52), twinkling halo (MM-R56), then the skin or duplicate card. No Phaser.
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
  host: HTMLElement; card: RevealCard; reduced: boolean; clock: MotionClock; t: UiBridge['t']; splitMs: number; haloSpinMs: number;
  eggTapShakeMs: number; boomMs: number; eggIdleBobMs: number; haloTwinkleMs: number; eggTaps: number;
  onPop(): void; onEquip(): void; onClose(): void;
}
export interface RevealHandle { snapOpen(): void; dispose(): void }

const CRACK_FRAMES = ['eggCrack1', 'eggCrack2', 'eggCrack3'] as const; // MM-R55 one frame per tap (the last one repeats if eggTaps is larger)
const TWINKLE_ANGLES = [-62, 58, 148, 236] as const; // MM-R56 fixed spots on the halo ring (degrees), 4 sprites alternating twinkle-1 / twinkle-2
const TWINKLE_STAGGER = 0.37; // MM-R56 each sprite flickers out of step with the last (fraction of haloTwinkleMs)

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
  const stage = el('div', 'mm-reveal-egg-stage');
  const egg = part('mm-reveal-egg', 'eggWhole', 'marble-reveal-egg');
  const eggBtn = el('button', 'mm-reveal-egg-btn', { type: 'button', 'aria-label': t('marble.reveal.tapHint'), 'data-qa': 'marble-reveal-egg-btn' }); // MM-R55 the egg is the tap target (pointer, Enter, Space)
  eggBtn.appendChild(egg);
  stage.appendChild(eggBtn);
  const hint = el('p', 'mm-reveal-hint', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-hint' });
  hint.textContent = t('marble.reveal.tapHint');
  const sparkle = el('img', 'mm-reveal-sparkle', { src: marbleAsset('sparkle'), alt: '', draggable: 'false', 'aria-hidden': 'true' });
  sparkle.hidden = true;
  const box = el('div', `mm-reveal-card is-${card.rarity}`, { 'data-qa': 'marble-reveal-card' });
  box.hidden = true;
  let hero: HTMLElement | null = null;
  if (card.skinId) { // MM-R52 the skin is the hero where the egg was: a slowly spinning halo behind a large portrait, above the card
    const heroEl = el('div', 'mm-reveal-hero'); hero = heroEl;
    hero.hidden = true;
    const halo = el('img', `mm-reveal-halo${o.reduced ? '' : ' is-spin'}`, { src: marbleAsset('halo'), alt: '', draggable: 'false', 'aria-hidden': 'true', 'data-qa': 'marble-reveal-halo' });
    halo.style.setProperty('--mm-halo-ms', `${o.haloSpinMs}ms`);
    if (!o.reduced) heroEl.classList.add('is-twinkle');
    heroEl.style.setProperty('--mm-twinkle-ms', `${o.haloTwinkleMs}ms`);
    hero.appendChild(halo);
    hero.append(el('img', 'mm-reveal-portrait', { src: skinPortraitUrl(card.skinId), alt: '', 'data-qa': 'marble-reveal-portrait' }));
    if (!o.reduced) TWINKLE_ANGLES.forEach((angle, i) => { // MM-R56 flickering sprites at fixed angles on the halo (behind the skin, above the halo image)
      const star = el('img', 'mm-reveal-twinkle', { src: marbleAsset(i % 2 === 0 ? 'twinkle1' : 'twinkle2'), alt: '', draggable: 'false', 'aria-hidden': 'true' });
      star.style.setProperty('--mm-twinkle-angle', `${angle}deg`);
      star.style.setProperty('--mm-twinkle-ms', `${o.haloTwinkleMs}ms`);
      star.style.setProperty('--mm-twinkle-delay', `${Math.round(o.haloTwinkleMs * TWINKLE_STAGGER * i)}ms`);
      heroEl.insertBefore(star, halo);
    });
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
  if (!o.reduced) spot.appendChild(hint);
  overlay.append(spot, sparkle, box);
  o.host.appendChild(overlay);

  let shakeTimer: number | null = null;
  let boomTimer: number | null = null;
  let removeTimer: number | null = null;
  let closed = false;
  let taps = 0; // MM-R55 taps started so far (each plays one shake)
  let queued = 0; // taps made during a shake, played one after another
  let shaking = false;
  let booming = false;
  const clearTimers = (): void => {
    for (const id of [shakeTimer, boomTimer, removeTimer]) if (id !== null) o.clock.clearTimeout(id);
    shakeTimer = boomTimer = removeTimer = null;
  };
  const removeEgg = (): void => { stage.replaceChildren(); };
  const removeCues = (): void => { hint.remove(); spot.querySelector('.mm-reveal-boom')?.remove(); };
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
  // MM-R55 BOOM: a flash scales up and fades over boomMs, the halves fly apart, the fanfare plays.
  const boom = (): void => {
    booming = true;
    hint.remove();
    const flash = el('img', 'mm-reveal-boom', { src: marbleAsset('boom'), alt: '', draggable: 'false', 'aria-hidden': 'true', 'data-qa': 'marble-reveal-boom' });
    flash.style.setProperty('--mm-boom-ms', `${o.boomMs}ms`);
    spot.appendChild(flash);
    boomTimer = o.clock.setTimeout(() => { boomTimer = null; flash.remove(); }, o.boomMs);
    split();
    o.onPop();
  };
  // MM-R55 one tap = one shake + the next crack frame; taps during a shake queue up to eggTaps in total.
  const startShake = (): void => {
    shaking = true;
    taps += 1;
    eggBtn.classList.remove('is-idle');
    egg.src = marbleAsset(CRACK_FRAMES[Math.min(taps, CRACK_FRAMES.length) - 1] ?? 'eggCrack1');
    egg.style.setProperty('--mm-shake-ms', `${o.eggTapShakeMs}ms`);
    egg.classList.remove('is-shake');
    void egg.offsetWidth; // restart the animation for back-to-back taps
    egg.classList.add('is-shake');
    shakeTimer = o.clock.setTimeout(() => {
      shakeTimer = null; shaking = false;
      if (taps >= o.eggTaps) boom();
      else if (queued > 0) { queued -= 1; startShake(); }
    }, o.eggTapShakeMs);
  };
  const onTap = (): void => {
    if (closed || booming) return;
    if (!shaking) startShake();
    else if (taps + queued < o.eggTaps) queued += 1;
  };
  eggBtn.addEventListener('click', onTap);
  const showOpen = (): void => { clearTimers(); removeEgg(); removeCues(); showCard(); };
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
      if (box.hidden || buttons.length === 0) { (box.hidden && eggBtn.isConnected ? eggBtn : overlay).focus(); return; } // MM-R55 the egg button is the only stop before the BOOM
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(i + 1) % buttons.length]?.focus();
    }
  });
  if (o.reduced) { showOpen(); o.onPop(); }
  else { // MM-R55 the egg idles (bob + glow) and waits for taps; nothing auto-opens
    eggBtn.classList.add('is-idle');
    eggBtn.style.setProperty('--mm-bob-ms', `${o.eggIdleBobMs}ms`);
    eggBtn.focus();
  }
  const snapOpen = (): void => {
    if (closed) return;
    if (box.hidden && !shaking && !booming) return; // MM-R55 the idle egg waits for taps: nothing to catch up
    if (box.hidden) showOpen();
    else { clearTimers(); removeEgg(); removeCues(); }
  };
  return { snapOpen, dispose };
}
