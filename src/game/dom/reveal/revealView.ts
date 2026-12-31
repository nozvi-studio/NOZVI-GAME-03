// MM-R40 / MM-R62..R65 / META3-R44 the reveal's DOM: the modal overlay, the egg, the hero, the name column. It builds; the parts drive it.
import type { SkinTier } from '../../../meta';
import { eggArt, marbleAsset, type EggPart } from '../../marble/marbleAssets';
import { skinPortraitUrl } from '../heroStage';
import { scrim } from '../overlays/overlayParts';
import { ctaButton, el } from '../screens/screenParts';
import { applyHud } from './revealLayout';
import { shardPiece } from '../shardPiece';
import { REVEAL_TONES } from './revealTones';
import type { RevealCard, RevealRun } from './revealTypes';

const PRIZE_PX = 150; // ECO-R23

export interface RevealView {
  readonly overlay: HTMLElement;
  readonly rich: boolean; // MM-R65 every tier above Common has the big show
  readonly spot: HTMLElement;
  readonly stage: HTMLElement;
  readonly egg: HTMLImageElement;
  readonly eggBtn: HTMLButtonElement;
  readonly hint: HTMLElement;
  readonly hero: HTMLElement;
  readonly name: HTMLElement;
  /** ONB-R6 the line under the name. */
  readonly caption: HTMLElement | null;
  readonly equipBtn: HTMLButtonElement | null;
  readonly cont: HTMLButtonElement;
  /** MM-R64 "+N" above the path of the coins. */
  readonly plus: HTMLElement | null;
  /** ECO-R23 the large piece or coin. */
  readonly prize: HTMLElement | null;
}

export const eggPart = (cls: string, tier: SkinTier, part: EggPart, qa: string): HTMLImageElement =>
  el('img', cls, { src: marbleAsset(eggArt(tier, part)), alt: '', draggable: 'false', 'data-qa': qa });

function createOverlay(o: RevealRun, rich: boolean): HTMLElement {
  const overlay = scrim('is-frost');
  overlay.classList.add('mm-reveal', `is-tier-${o.card.colour}`);
  overlay.classList.toggle('is-rich', rich);
  Object.assign(overlay.dataset, { qa: 'marble-reveal' });
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', o.t('marble.reveal.title'));
  overlay.tabIndex = -1;
  overlay.style.setProperty('--mm-blur-ms', `${o.fx.blurMs}ms`);
  overlay.style.setProperty('--mm-leave-ms', `${o.fx.closeFadeMs}ms`);
  // META3-R48 the DOM dim is the canvas dim (one balance colour + alpha): no luminance step when the live rig takes over.
  const dimRgb = [16, 8, 0].map(shift => (o.tune.backdropColor >> shift) & 255).join(', ');
  overlay.style.setProperty('--mm-rv-dim', `rgba(${dimRgb}, ${o.tune.backdropAlpha})`);
  // META3-R43 one ribbon offset for both entries, whatever the HUD measures
  overlay.style.setProperty('--mm-ribbon-top', `${o.tune.ribbonTopPx}px`);
  applyHud(overlay, o);
  return overlay;
}

/** MM-R55 the egg is the tap target (pointer, Enter, Space). */
function createEgg(o: RevealRun): { egg: HTMLImageElement; eggBtn: HTMLButtonElement } {
  const egg = eggPart('mm-reveal-egg', o.card.colour, 'whole', 'marble-reveal-egg');
  const eggBtn = el('button', 'mm-reveal-egg-btn', {
    type: 'button', 'aria-label': o.t('marble.reveal.tapHint'), 'data-qa': 'marble-reveal-egg-btn',
  });
  eggBtn.appendChild(egg);
  return { egg, eggBtn };
}

/** ECO-R23 the large picture of a prize that is no skin. */
function prizePicture(card: Exclude<RevealCard, { kind: 'skin' }>): HTMLElement {
  if (card.kind === 'coins') {
    const coin = el('span', 'mm-coin');
    coin.style.width = `${PRIZE_PX}px`;
    return coin;
  }
  return card.kind === 'wild' ? shardPiece({ tier: 'wild', skinId: null, sizePx: PRIZE_PX })
    : shardPiece({ tier: card.gain.tier, skinId: card.gain.skinId, sizePx: PRIZE_PX });
}

/** MM-R52 the skin is the hero where the egg was: a halo behind a large portrait. Without a skin: the picture of the prize. */
function createHero(o: RevealRun, rich: boolean): { hero: HTMLElement; prize: HTMLElement | null } {
  const { card } = o;
  const hero = el('div', 'mm-reveal-hero');
  hero.hidden = true;
  // MM-R63 a soft glow in the colour of the tier; MM-R65 a larger one with 16 rays
  const halo = el('div', `mm-reveal-halo${rich ? ' is-rich' : ''}`, { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-halo' });
  halo.style.setProperty('--mm-halo-ms', `${o.haloSpinMs}ms`);
  if (rich) halo.append(el('div', 'mm-reveal-halo-rays is-spinning')); // META3-R47
  hero.appendChild(halo);
  if (card.kind === 'skin') {
    hero.append(el('img', 'mm-reveal-portrait', { src: skinPortraitUrl(card.skinId), alt: '', 'data-qa': 'marble-reveal-portrait' }));
    return { hero, prize: null };
  }
  hero.classList.add('is-prize');
  const column = el('div', 'mm-reveal-prize', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-prize' });
  const prize = prizePicture(card);
  column.appendChild(prize);
  if (card.kind !== 'coins') { // the coins have theirs above their path
    const amount = el('div', 'mm-reveal-amount', { 'data-qa': 'marble-reveal-amount' });
    amount.textContent = o.t('marble.reveal.plus', { n: card.kind === 'wild' ? card.amount : card.gain.to - card.gain.from });
    column.appendChild(amount);
  }
  hero.appendChild(column);
  return { hero, prize };
}

/** What the line under the hero says: the skin, what the "?" are for, or why there are coins. For shards only a screen reader has it. */
function nameText({ card, t }: RevealRun): string {
  if (card.kind === 'skin') return t(`skin.${card.skinId}.name`);
  if (card.kind === 'shards') {
    const { skinId, from, to, need } = card.gain;
    return t('marble.result.shards', { name: t(`skin.${skinId}.name`), n: to - from, have: to, need });
  }
  if (card.kind === 'wild') return t('marble.reveal.wildFits');
  return card.reason === 'full' ? t('marble.reveal.wildFull') : t('marble.reveal.allOwned', { rarity: t(`rarity.${card.colour}`) });
}

/** MM-R63 large glowing text, no card and no rarity chip box. */
function createName(o: RevealRun): HTMLElement {
  const name = el('h2', 'mm-reveal-name', { 'data-qa': 'marble-reveal-name' });
  name.textContent = nameText(o);
  name.classList.add('is-pending');
  if (o.card.kind === 'shards') name.classList.add('d4-sr-only'); // the counter shows it
  else name.classList.toggle('is-line', o.card.kind !== 'skin');
  name.id = 'mm-reveal-name';
  return name;
}

/** MM-R63 a small pill under the name: equips without closing, secondary to the whole-screen tap. */
function createEquip(o: RevealRun): HTMLButtonElement | null {
  if (o.card.kind !== 'skin' || o.caption !== undefined) return null; // ONB-R6
  // META3-R50 the shared CTA; META3-R41 a bought skin is already equipped
  const btn = ctaButton('marble-reveal-equip', o.t(o.equipped ? 'marble.reveal.equipped' : 'marble.reveal.equip'), 'green', () => {});
  btn.classList.add('mm-reveal-equip', 'is-pending');
  if (o.equipped) btn.classList.add('is-done', 'is-close');
  return btn;
}

/** ONB-R6 one line under the name; it arrives with it. */
function createCaption(o: RevealRun): HTMLElement | null {
  if (o.caption === undefined) return null;
  const line = el('p', 'mm-reveal-caption', { 'data-qa': 'marble-reveal-caption' });
  line.textContent = o.caption;
  line.classList.add('is-pending');
  line.id = 'mm-reveal-caption';
  return line;
}

/** MM-R64 bold "+N" floating above the coin path. */
function createPlus(o: RevealRun): HTMLElement | null {
  const { card } = o;
  if (card.kind !== 'coins') return null;
  const plus = el('p', 'mm-reveal-plus', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-plus' });
  plus.textContent = o.t('marble.reveal.plus', { n: card.amount });
  plus.id = 'mm-reveal-plus';
  return plus;
}

/** MM-R76 "1 / 3" above the egg when several wait. */
function createCount({ place }: RevealRun): HTMLElement | null {
  if (!place || place.total < 2) return null;
  const count = el('p', 'mm-reveal-count', { 'data-qa': 'marble-reveal-count' });
  count.textContent = `${place.index} / ${place.total}`;
  count.id = 'mm-reveal-count';
  return count;
}

/** Builds the reveal and appends it to the host. */
export function createRevealView(o: RevealRun): RevealView {
  const { rich } = REVEAL_TONES[o.card.colour];
  const overlay = createOverlay(o, rich);
  // MM-R62 dim over the machine and the pocket labels for the whole reveal
  const dim = el('div', 'mm-rv-scrim', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-scrim' });
  // MM-R63 static backdrop blur + dim; only its opacity fades (the filter is never animated)
  const blur = el('div', 'mm-rv-blur', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-blur' });
  const stage = el('div', 'mm-reveal-egg-stage');
  const { egg, eggBtn } = createEgg(o);
  if (!o.noEgg) stage.appendChild(eggBtn);
  // MM-R62 "Tap the egg!" under the idle egg
  const hint = el('p', 'mm-reveal-hint', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-hint' });
  hint.textContent = o.t('marble.reveal.tapHint');
  // MM-R63 "Tap anywhere to continue": a real button for keyboard / screen reader users (touch: the whole screen taps)
  const cont = el('button', 'mm-reveal-continue', { type: 'button', 'data-qa': 'marble-reveal-continue' });
  cont.textContent = o.t('marble.reveal.continue');
  const { hero, prize } = createHero(o, rich);
  const name = createName(o);
  const equipBtn = createEquip(o);
  const caption = createCaption(o);
  // MM-R52 egg and skin share one grid cell: the skin pops where the egg was, removing the halves reflows nothing
  const spot = el('div', 'mm-reveal-spot');
  spot.append(stage);
  if (!o.noEgg) spot.append(hint);
  spot.appendChild(hero);
  const plus = createPlus(o);
  const below = el('div', 'mm-reveal-below'); // META3-R44 / R49 one centred column: name, button, hint
  below.append(name);
  if (caption) below.appendChild(caption);
  if (equipBtn) below.appendChild(equipBtn);
  below.appendChild(cont);
  overlay.append(dim, blur, spot, below);
  if (plus) overlay.appendChild(plus);
  const count = createCount(o);
  if (count) overlay.appendChild(count);
  overlay.classList.toggle('has-count', count !== null);
  // META3-R49 the outcome is announced with the dialog
  const describedBy = [count, name, caption, plus].filter(n => n !== null).map(n => n.id);
  overlay.setAttribute('aria-describedby', describedBy.join(' '));
  o.host.appendChild(overlay);
  return { overlay, rich, spot, stage, egg, eggBtn, hint, hero, name, caption, equipBtn, cont, plus, prize };
}

/** MM-R63 the dim scrim covers the landing and the egg; the backdrop blur comes in with the BOOM. */
export const blurIn = (view: RevealView): void => { view.overlay.classList.add('is-blur'); };
