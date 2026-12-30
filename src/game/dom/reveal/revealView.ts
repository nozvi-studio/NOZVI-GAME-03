// MM-R40 / MM-R62..R65 / META3-R44 the reveal's DOM: the modal overlay, the egg, the hero, the name column. It builds; the parts drive it.
import { marbleAsset } from '../../marble/marbleAssets';
import { skinPortraitUrl } from '../heroStage';
import { scrim } from '../overlays/overlayParts';
import { ctaButton, el } from '../screens/screenParts';
import { applyHud } from './revealLayout';
import { shardPiece } from '../shardPiece';
import type { RevealCard, RevealRun } from './revealTypes';

const PRIZE_PX = 150; // ECO-R23

export interface RevealView {
  readonly overlay: HTMLElement;
  readonly rare: boolean; // MM-R65 every tier above Common takes the gold path
  readonly spot: HTMLElement;
  readonly stage: HTMLElement;
  readonly egg: HTMLImageElement;
  readonly eggBtn: HTMLButtonElement;
  readonly hint: HTMLElement;
  readonly hero: HTMLElement;
  readonly name: HTMLElement;
  readonly equipBtn: HTMLButtonElement | null;
  readonly cont: HTMLButtonElement;
  readonly plus: HTMLElement | null;
}

export type EggAsset = 'eggWhole' | 'eggTop' | 'eggBottom';
export const eggPart = (cls: string, asset: EggAsset, qa: string): HTMLImageElement =>
  el('img', cls, { src: marbleAsset(asset), alt: '', draggable: 'false', 'data-qa': qa });

function createOverlay(o: RevealRun, rare: boolean): HTMLElement {
  const overlay = scrim('is-frost');
  overlay.classList.add('mm-reveal', rare ? 'is-rare' : 'is-common', `is-tier-${o.card.colour}`);
  if (o.reduced) overlay.classList.add('is-reduced');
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
function createEgg(o: RevealRun, rare: boolean): { egg: HTMLImageElement; eggBtn: HTMLButtonElement } {
  const egg = eggPart('mm-reveal-egg', 'eggWhole', 'marble-reveal-egg');
  const eggBtn = el('button', 'mm-reveal-egg-btn', {
    type: 'button', 'aria-label': o.t('marble.reveal.tapHint'), 'data-qa': 'marble-reveal-egg-btn',
  });
  eggBtn.appendChild(egg);
  if (rare) { // MM-R65 static gold material: a gold gradient and a specular highlight through the egg sprite mask (no new art)
    eggBtn.classList.add('is-gold');
    eggBtn.style.setProperty('--mm-egg-mask', `url(${marbleAsset('eggWhole')})`);
    const gold = el('div', 'mm-reveal-gold', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-gold' });
    eggBtn.append(gold, el('div', 'mm-reveal-gold-spec', { 'aria-hidden': 'true' }));
  }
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
function createHero(o: RevealRun, rare: boolean): HTMLElement {
  const { card } = o;
  const hero = el('div', 'mm-reveal-hero');
  hero.hidden = true;
  // MM-R63 soft single-hue blue glow; MM-R65 gold glow with 16 rays
  const halo = el('div', `mm-reveal-halo is-${rare ? 'gold' : 'blue'}`, { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-halo' });
  halo.style.setProperty('--mm-halo-ms', `${o.haloSpinMs}ms`);
  if (rare) halo.append(el('div', `mm-reveal-halo-rays${o.reduced ? '' : ' is-spinning'}`)); // META3-R47
  hero.appendChild(halo);
  if (card.kind === 'skin')
    hero.append(el('img', 'mm-reveal-portrait', { src: skinPortraitUrl(card.skinId), alt: '', 'data-qa': 'marble-reveal-portrait' }));
  else {
    hero.classList.add('is-prize');
    const prize = el('div', 'mm-reveal-prize', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-prize' });
    prize.appendChild(prizePicture(card));
    hero.appendChild(prize);
  }
  return hero;
}

/** What the line under the hero says: the skin, how far its shards are, the "?", or why there are coins. */
function nameText({ card, t }: RevealRun): string {
  if (card.kind === 'skin') return t(`skin.${card.skinId}.name`);
  if (card.kind === 'shards') return `${t(`skin.${card.gain.skinId}.name`)} ${card.gain.to} / ${card.gain.need}`;
  if (card.kind === 'wild') return t('marble.result.wild', { n: card.amount });
  return card.reason === 'full' ? t('marble.reveal.wildFull') : t('marble.reveal.allOwned', { rarity: t(`rarity.${card.colour}`) });
}

/** MM-R63 large glowing text, no card and no rarity chip box. */
function createName(o: RevealRun): HTMLElement {
  const name = el('h2', 'mm-reveal-name', { 'data-qa': 'marble-reveal-name' });
  name.textContent = nameText(o);
  name.classList.add('is-pending');
  name.id = 'mm-reveal-name';
  return name;
}

/** MM-R63 a small pill under the name: equips without closing, secondary to the whole-screen tap. */
function createEquip(o: RevealRun): HTMLButtonElement | null {
  if (o.card.kind !== 'skin') return null;
  // META3-R50 the shared CTA; META3-R41 a bought skin is already equipped
  const btn = ctaButton('marble-reveal-equip', o.t(o.bought ? 'marble.reveal.equipped' : 'marble.reveal.equip'), 'green', () => {});
  btn.classList.add('mm-reveal-equip', 'is-pending');
  if (o.bought) btn.classList.add('is-done', 'is-close');
  return btn;
}

/** MM-R64 bold "+N" floating above the coin path. */
function createPlus(o: RevealRun): HTMLElement | null {
  const { card } = o;
  if (card.kind === 'skin') return null;
  const amount = card.kind === 'shards' ? card.gain.to - card.gain.from : card.amount;
  const plus = el('p', 'mm-reveal-plus', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-plus' });
  plus.textContent = o.t('marble.reveal.plus', { n: amount });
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
  const rare = o.card.colour !== 'common';
  const overlay = createOverlay(o, rare);
  // MM-R62 dim over the machine and the pocket labels for the whole reveal
  const dim = el('div', 'mm-rv-scrim', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-scrim' });
  // MM-R63 static backdrop blur + dim; only its opacity fades (the filter is never animated)
  const blur = el('div', 'mm-rv-blur', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-blur' });
  const stage = el('div', 'mm-reveal-egg-stage');
  const { egg, eggBtn } = createEgg(o, rare);
  if (!o.bought) stage.appendChild(eggBtn);
  // MM-R62 "Tap the egg!" under the idle egg
  const hint = el('p', 'mm-reveal-hint', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-hint' });
  hint.textContent = o.t('marble.reveal.tapHint');
  // MM-R63 "Tap anywhere to continue": a real button for keyboard / screen reader users (touch: the whole screen taps)
  const cont = el('button', 'mm-reveal-continue', { type: 'button', 'data-qa': 'marble-reveal-continue' });
  cont.textContent = o.t('marble.reveal.continue');
  const hero = createHero(o, rare);
  const name = createName(o);
  const equipBtn = createEquip(o);
  // MM-R52 egg and skin share one grid cell: the skin pops where the egg was, removing the halves reflows nothing
  const spot = el('div', 'mm-reveal-spot');
  spot.append(stage);
  if (!o.bought) spot.append(hint);
  spot.appendChild(hero);
  const plus = createPlus(o);
  const below = el('div', 'mm-reveal-below'); // META3-R44 / R49 one centred column: name, button, hint
  below.append(name);
  if (equipBtn) below.appendChild(equipBtn);
  below.appendChild(cont);
  overlay.append(dim, blur, spot, below);
  if (plus) overlay.appendChild(plus);
  const count = createCount(o);
  if (count) overlay.appendChild(count);
  // META3-R49 the outcome is announced with the dialog
  const describedBy = [count, name, plus].filter(n => n !== null).map(n => n.id);
  overlay.setAttribute('aria-describedby', describedBy.join(' '));
  o.host.appendChild(overlay);
  return { overlay, rare, spot, stage, egg, eggBtn, hint, hero, name, equipBtn, cont, plus };
}

/** MM-R63 the dim scrim covers the landing and the egg; the backdrop blur comes in with the BOOM. */
export const blurIn = (view: RevealView): void => { view.overlay.classList.add('is-blur'); };
