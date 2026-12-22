// META3-R41..R45 the shared skin reveal (Marble egg and Characters buy) on top of MM-R40 / MM-R62..R68: landing beat (MM-R62), tap-to-open egg (MM-R55) with build-up (MM-R58), white-hot pre-BOOM and BOOM (MM-R59), split (MM-R52), skin silhouette then colour burst (MM-R60), then NO card: big skin + name + tier chip + button + "Tap anywhere" (MM-R63), a duplicate melts into coins and auto-closes (MM-R64), a Rare skin is golden (MM-R65). No mascot (META3-R42). A bought skin starts as a shaking silhouette that builds up to the BOOM (META3-R46), then the live rig performs (META3-R48). VFX live in eggFx.ts (MM-R61). No Phaser.
import type { SkinId } from '../../art/skins';
import type { SkinRarity, WonRarity } from '../../../meta';
import { marbleAsset } from '../../marble/marbleAssets';
import type { MotionClock } from '../clock';
import { skinPortraitUrl } from '../heroStage';
import { scrim } from '../overlays/overlayParts';
import type { MetaHeroPort, UiBridge } from '../uiBridge';
import { createEggFx, type EggFx, type EggFxTuning } from './eggFx';
import { revealLayers } from './revealBackdrop';
import { PORTRAIT_INSET, PORTRAIT_SIZE, portraitBounds, revealHeadBox, type Frac } from './revealFit';
import { ctaButton, el } from './screenParts';

export type RevealTier = WonRarity | 'epic';
export type RevealCard =
  | { kind: 'skin'; skinId: SkinId; rarity: RevealTier }
  | { kind: 'duplicate'; skinId: SkinId | null; rarity: WonRarity; amount: number };
export type RevealCue = 'eggTap1' | 'eggTap2' | 'eggTap3' | 'eggBoom';
export interface RevealTiming { // the `ui.marble` keys the reveal sequences read (MM-R62..R65)
  landEggDelayMs: number; landEggMs: number; blurDelayMs: number; blurMs: number;
  closeFadeMs: number; rarePreBoomMs: number; hitStopMs: number;
  dupHoldMs: number; dupCoinCount: number; dupCoinStaggerMs: number; dupCoinFlyMs: number; dupPlusMs: number; dupAutoCloseMs: number; dupFadeMs: number; skipFadeMs: number;
}
export type RevealFx = EggFxTuning & RevealTiming;
/** META3-R46 / R48 / R52 the `ui.skinReveal` balance block. */
export interface SkinRevealTuning {
  buildUpMs: number; shakeStartHz: number; shakeEndHz: number; shakeStartPx: number; shakeEndPx: number; shakeStartDeg: number; shakeEndDeg: number;
  performDelayMs: number; voiceDelayMs: number;
  /** the pauses between the effects: dim -> silhouette -> shake -> BOOM -> colour -> name -> button + hint (then `performDelayMs`). */
  introPauseMs: number; shakePauseMs: number; boomPauseMs: number; namePauseMs: number; buttonPauseMs: number;
  /** META3-R48 the reveal dim (DOM and canvas), and the alpha above which a portrait pixel counts as the animal. */
  backdropColor: number; backdropAlpha: number; portraitAlphaThreshold: number;
  /** META3-R43 the RARE ribbon's top, in reveal layout px. */
  ribbonTopPx: number;
  /** META3-R43 the shared head box (`revealHeadBox`). */
  headCenterFrac: number; headWidthFrac: number; headHeightFrac: number; belowPx: number;
}
export type RevealSound = 'skinGet' | 'skinVoice';
/** META3-R48 the live rig behind the DOM: the meta hero port and the screen's own slot, put back when the reveal closes. */
export interface RevealLive { port: MetaHeroPort; restore(): void }
/** META3-R46 the build-up wobble `elapsed` ms in: frequency rises quadratically, amplitude linearly; the phase is the integral of the frequency. */
export function buildUpPose(elapsed: number, c: SkinRevealTuning): { x: number; deg: number; hz: number; px: number } {
  const t = Math.max(0, Math.min(elapsed, c.buildUpMs));
  const p = t / c.buildUpMs;
  const dHz = c.shakeEndHz - c.shakeStartHz;
  const cycles = (c.shakeStartHz * t + dHz * t * p * p / 3) / 1000;
  const px = c.shakeStartPx + (c.shakeEndPx - c.shakeStartPx) * p;
  const swing = Math.sin(2 * Math.PI * cycles);
  return { x: px * swing, deg: (c.shakeStartDeg + (c.shakeEndDeg - c.shakeStartDeg) * p) * swing, hz: c.shakeStartHz + dHz * p * p, px };
}
export interface Point { x: number; y: number }
export interface RevealOpts {
  host: HTMLElement; card: RevealCard; reduced: boolean; clock: MotionClock; t: UiBridge['t']; splitMs: number; haloSpinMs: number;
  eggTapShakeMs: number; boomMs: number; eggIdleBobMs: number; eggTaps: number;
  fx: RevealFx; onCue(cue: RevealCue): void;
  tune: SkinRevealTuning; onSound(cue: RevealSound, skinId: SkinId): void; live?: RevealLive;
  origin?(): Point | null; // MM-R62 the Mystery pocket centre in reveal pixels (null / absent: bottom centre)
  coinTarget?(): Point | null; // MM-R64 the coin counter centre in reveal pixels (null / absent: top right)
  hudBottom?(): number | null; // the bottom of the HUD row in reveal pixels: the reveal content starts 8 px under it
  onPop(): void; onCoins(fraction: number, snap: boolean): void; // MM-R64 the counter value for `fraction` of the coins; snap = final, no count-up
  onEquip(): void; onClose(): void;
}
/** META3-R41 / R46 a bought skin: already owned and equipped; the reveal starts with its silhouette. */
export interface SkinRevealOpts {
  host: HTMLElement; skinId: SkinId; rarity: SkinRarity; reduced: boolean; clock: MotionClock; t: UiBridge['t'];
  haloSpinMs: number; boomMs: number; eggTapShakeMs: number; eggTaps: number; fx: RevealFx;
  onCue(cue: RevealCue): void; onClose(): void;
  tune: SkinRevealTuning; onSound(cue: RevealSound, skinId: SkinId): void; live?: RevealLive;
  onShake?(on: boolean): void; // SKV-R15 the build-up sound: on with the shake, off however it ends
}
export interface RevealHandle { snapOpen(): void; dispose(): void }

const CRACK_FRAMES = ['eggCrack1', 'eggCrack2', 'eggCrack3'] as const; // MM-R55 one frame per tap (the last one repeats if eggTaps is larger)
const CUES = ['eggTap1', 'eggTap2', 'eggTap3'] as const satisfies readonly RevealCue[]; // SKV-R13 one cue per tap, louder each time (the last one repeats if eggTaps is larger)
const FOLLOW_STOP_MS = 3000; // MM-R66 the per-frame light anchoring stops this long after the final state shows (META3-R47: the CSS spins go on)
const COIN_SPREAD = 0.6; // MM-R64 coins start in a row this many slot-widths wide, ...
const COIN_TOP_GAP = 40; // ... and this many px above the skin top: they never cross the face, even on short screens
const SKIN_HALF = 0.465; // the portrait is 93% of the slot: its half-height in slot-widths
const PLUS_GAP = 80; // MM-R64 the +N floats this many px above the skin top
const FALLBACK_ORIGIN = { dx: '0px', dy: '42vh' }; // MM-R62 no measured geometry (a test DOM): the egg arcs up from the lower middle

/** Entry for the full egg flow (Marble). */
export function openReveal(o: RevealOpts): RevealHandle { return mount(o, false); }

/** META3-R41 / R46 entry for a bought skin (Characters). */
export function openSkinReveal(o: SkinRevealOpts): RevealHandle {
  const rarity: RevealTier = o.rarity === 'default' ? 'common' : o.rarity;
  return mount({ ...o, card: { kind: 'skin', skinId: o.skinId, rarity }, splitMs: 0, eggIdleBobMs: 0, onPop: () => {}, onCoins: () => {}, onEquip: () => {} }, true);
}

function mount(o: RevealOpts & Pick<SkinRevealOpts, 'onShake'>, bought: boolean): RevealHandle {
  const { card, t } = o;
  const rare = card.rarity !== 'common';
  const overlay = scrim('is-frost');
  overlay.classList.add('mm-reveal', rare ? 'is-rare' : 'is-common', `is-tier-${card.rarity}`);
  if (o.reduced) overlay.classList.add('is-reduced');
  Object.assign(overlay.dataset, { qa: 'marble-reveal' });
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', t('marble.reveal.title'));
  overlay.tabIndex = -1;
  overlay.style.setProperty('--mm-blur-ms', `${o.fx.blurMs}ms`);
  overlay.style.setProperty('--mm-leave-ms', `${o.fx.closeFadeMs}ms`);
  // META3-R48 the DOM dim is the canvas dim (one balance colour + alpha): no luminance step when the live rig takes over.
  const dimRgb = [16, 8, 0].map(shift => (o.tune.backdropColor >> shift) & 255).join(', ');
  overlay.style.setProperty('--mm-rv-dim', `rgba(${dimRgb}, ${o.tune.backdropAlpha})`);
  overlay.style.setProperty('--mm-ribbon-top', `${o.tune.ribbonTopPx}px`); // META3-R43 one ribbon offset for both entries, whatever the HUD measures
  const applyGeometry = (): void => { // MM-R41 the HUD bottom, re-read on every resize
    const hud = o.hudBottom?.() ?? null;
    if (hud !== null) overlay.style.setProperty('--mm-hud', `${hud}px`);
  };
  applyGeometry();
  const part = (cls: string, asset: 'eggWhole' | 'eggTop' | 'eggBottom', qa: string): HTMLImageElement =>
    el('img', cls, { src: marbleAsset(asset), alt: '', draggable: 'false', 'data-qa': qa });
  const dim = el('div', 'mm-rv-scrim', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-scrim' }); // MM-R62 dim over the machine and the pocket labels for the whole reveal
  const blur = el('div', 'mm-rv-blur', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-blur' }); // MM-R63 static backdrop blur + dim; only its opacity fades (the filter is never animated)
  const stage = el('div', 'mm-reveal-egg-stage');
  const egg = part('mm-reveal-egg', 'eggWhole', 'marble-reveal-egg');
  const eggBtn = el('button', 'mm-reveal-egg-btn', { type: 'button', 'aria-label': t('marble.reveal.tapHint'), 'data-qa': 'marble-reveal-egg-btn' }); // MM-R55 the egg is the tap target (pointer, Enter, Space)
  eggBtn.appendChild(egg);
  if (rare) { // MM-R65 static gold material: a gold gradient and a specular highlight through the egg sprite mask (no new art, nothing animated but the shake)
    eggBtn.classList.add('is-gold');
    eggBtn.style.setProperty('--mm-egg-mask', `url(${marbleAsset('eggWhole')})`);
    eggBtn.append(el('div', 'mm-reveal-gold', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-gold' }), el('div', 'mm-reveal-gold-spec', { 'aria-hidden': 'true' }));
  }
  if (!bought) stage.appendChild(eggBtn);
  const hint = el('p', 'mm-reveal-hint', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-hint' }); // MM-R62 "Tap the egg!" 24 px under the egg once it idles
  hint.textContent = t('marble.reveal.tapHint');
  const cont = el('button', 'mm-reveal-continue', { type: 'button', 'data-qa': 'marble-reveal-continue' }); // MM-R63 "Tap anywhere to continue": a real button for keyboard / screen reader users (touch: the whole screen taps)
  cont.textContent = t('marble.reveal.continue');
  let hero: HTMLElement | null = null;
  let stamp: HTMLElement | null = null;
  if (card.skinId) { // MM-R52 the skin is the hero where the egg was: a halo behind a large portrait
    const heroEl = el('div', 'mm-reveal-hero'); hero = heroEl;
    hero.hidden = true;
    const halo = el('div', `mm-reveal-halo is-${rare ? 'gold' : 'blue'}`, { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-halo' }); // MM-R63 soft single-hue blue glow; MM-R65 gold glow with 16 rays
    halo.style.setProperty('--mm-halo-ms', `${o.haloSpinMs}ms`);
    if (rare) halo.append(el('div', `mm-reveal-halo-rays${o.reduced ? '' : ' is-spinning'}`)); // META3-R47
    hero.appendChild(halo);
    hero.append(el('img', 'mm-reveal-portrait', { src: skinPortraitUrl(card.skinId), alt: '', 'data-qa': 'marble-reveal-portrait' }));
    if (card.kind === 'duplicate') { // MM-R64 dimmed with an OWNED stamp in the lower third
      hero.classList.add('is-owned');
      stamp = el('span', 'mm-reveal-owned', { 'data-qa': 'marble-reveal-owned' });
      stamp.textContent = t('marble.reveal.owned');
      hero.appendChild(stamp);
    }
  }
  const name = el('h2', 'mm-reveal-name', { 'data-qa': 'marble-reveal-name' }); // MM-R63 large glowing text, no card and no rarity chip box
  if (card.kind === 'skin') name.textContent = t(`skin.${card.skinId}.name`);
  else if (!card.skinId) name.textContent = t('marble.reveal.allOwned', { rarity: t(`rarity.${card.rarity}`) });
  name.classList.add('is-pending');
  name.id = 'mm-reveal-name';
  const describedBy = ['mm-reveal-name']; // META3-R49 name only
  if (stamp) { stamp.id = 'mm-reveal-owned'; describedBy.push('mm-reveal-owned'); }
  let equipBtn: HTMLButtonElement | null = null;
  if (card.kind === 'skin') { // MM-R63 a small pill under the name: equips without closing, secondary to the whole-screen tap
    equipBtn = ctaButton('marble-reveal-equip', t(bought ? 'marble.reveal.equipped' : 'marble.reveal.equip'), 'green', () => {}); // META3-R50 the shared CTA; META3-R41 a bought skin is already equipped
    equipBtn.classList.add('mm-reveal-equip', 'is-pending');
    if (bought) equipBtn.classList.add('is-done', 'is-close');
  }
  const spot = el('div', 'mm-reveal-spot'); // MM-R52 egg and skin share one grid cell: the skin pops where the egg was, removing the halves reflows nothing
  spot.append(stage);
  if (!bought) spot.append(hint);
  if (hero) spot.appendChild(hero);
  let plus: HTMLElement | null = null;
  if (card.kind === 'duplicate' && card.amount > 0) {
    plus = el('p', 'mm-reveal-plus', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-plus' }); // MM-R64 bold "+N" floating above the coin path
    plus.textContent = t('marble.reveal.plus', { n: card.amount });
    plus.id = 'mm-reveal-plus'; describedBy.push('mm-reveal-plus');
  }
  const below = el('div', 'mm-reveal-below'); // META3-R44 / R49 one centred column: name, button, hint
  const ribboned = card.rarity === 'rare'; // the ribbon art reads RARE: no other tier gets it
  below.append(name);
  if (equipBtn) below.appendChild(equipBtn);
  below.appendChild(cont);
  overlay.append(dim, blur, spot, below);
  if (plus) overlay.appendChild(plus);
  overlay.setAttribute('aria-describedby', describedBy.join(' ')); // the outcome is announced with the dialog
  o.host.appendChild(overlay);
  // META3-R43 one head box for both entries and every rarity; without layout (a test DOM) the stylesheet places the slot.
  const placeSpot = (): void => {
    const w = overlay.offsetWidth, h = overlay.offsetHeight;
    if (!(w > 0) || !(h > 0)) return;
    const box = revealHeadBox(w, h, o.hudBottom?.() ?? 0, o.tune);
    Object.assign(spot.style, { position: 'absolute', gridRow: 'auto', margin: '0', left: `${box.left}px`, top: `${box.top}px`, width: `${box.size}px`, height: `${box.size}px` });
  };
  placeSpot();

  const fx: EggFx | null = o.reduced ? null : createEggFx({ overlay, spot, clock: o.clock, cfg: { ...o.fx, eggTaps: o.eggTaps, eggTapShakeMs: o.eggTapShakeMs, preBoomMs: rare ? o.fx.rarePreBoomMs : o.fx.preBoomMs }, rarity: rare ? 'rare' : 'common', owned: card.kind === 'duplicate', ribbon: ribboned }); // MM-R61 Reduce Motion creates none of the VFX
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number): void => {
    const id = o.clock.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
  };
  let closed = false;
  let leaving = false;
  let earlyTap = false; // a tap made during the landing beat counts when the egg idles
  let landing = false; // MM-R62 the landing beat: the egg arcs in, taps are not accepted yet
  let taps = 0; // MM-R55 taps started so far (each plays one shake)
  let queued = 0; // taps made during a shake, played one after another
  let shaking = false;
  let hot = false; // MM-R59 the white-hot pre-BOOM
  let booming = false; // MM-R60 BOOM done, silhouette showing, colour burst pending
  let shown = false; // the skin (or the owned skin) is on screen: the BOOM is over
  let ready = false; // MM-R63 "Tap anywhere" is live
  let dupActive = false; // MM-R64 a duplicate's coin sequence is running (a tap skips it)
  let dupFinal = false;
  let coins: HTMLElement[] = [];
  let building = false; // META3-R46 a bought skin's silhouette is shaking
  let shakeRaf: number | null = null;
  let shakeSound = false; // SKV-R15
  let got = false; // META3-R52 the sound cues fire once per reveal
  let gotAt = 0; // SKV-R4 the voice is timed from the sting, also after a skip
  let voiced = false;
  let slotTaken = false; // META3-R48 the meta hero slot is not the screen's own
  let liveOn = false; // META3-R48 the rig, its dim, halo and rays are on the canvas
  let boomAt = 0; // the ray fans' phase, carried over to the canvas
  const newSkin = card.kind === 'skin' ? card.skinId : null;
  const clearTimers = (): void => { for (const id of timers) o.clock.clearTimeout(id); timers.clear(); };
  const removeEgg = (): void => { stage.replaceChildren(); stage.classList.remove('is-arc'); };
  const removeCues = (): void => { hint.remove(); spot.querySelector('.mm-reveal-boom')?.remove(); hero?.classList.remove('is-silhouette'); };
  const centre = (n: HTMLElement): Point | null => {
    const r = n.getBoundingClientRect(), b = overlay.getBoundingClientRect();
    const k = overlay.offsetWidth > 0 ? b.width / overlay.offsetWidth : 1; // on-screen px -> layout px (the UI host scales the stage)
    return r.width > 0 ? { x: (r.left - b.left + r.width / 2) / k, y: (r.top - b.top + r.height / 2) / k } : null;
  };
  // META3-R43 the light is anchored to the egg's live rect every frame (arc included), to the head box after the BOOM; rects are read once per frame.
  let followRaf: number | null = null;
  const follow = (): void => {
    if (!fx) return;
    const lit = booming || shown ? hero?.querySelector<HTMLElement>('.mm-reveal-portrait') ?? spot : eggBtn.isConnected ? eggBtn : spot;
    const p = centre(lit);
    if (p) fx.anchor(p);
  };
  const stopFollow = (): void => { if (followRaf !== null) o.clock.cancelRaf(followRaf); followRaf = null; };
  const startFollow = (): void => {
    if (!fx) return;
    follow();
    followRaf = o.clock.raf(startFollow);
  };
  const raiseCoins = (): void => { o.host.classList.add('is-coin-reveal'); }; // META3-R44 the counter is above the dim only for the coin arc
  const blurIn = (): void => { overlay.classList.add('is-blur'); };
  const focusTop = (): void => { (equipBtn && !equipBtn.classList.contains('is-pending') ? equipBtn : overlay).focus(); };
  const showName = (): void => {
    name.classList.remove('is-pending');
    name.style.setProperty('--mm-slam-ms', `${o.fx.nameSlamMs}ms`);
    name.classList.add(rare ? 'is-fade' : 'is-slam'); // MM-R65 the Rare name fades in by opacity (no scale slam)
  };
  const showEquip = (): void => { equipBtn?.classList.remove('is-pending'); focusTop(); };
  const showCont = (): void => { cont.classList.add('is-in'); if (!o.reduced) cont.classList.add('is-blink'); ready = true; }; // META3-R51
  // META3-R52 the get-a-skin sting at the reveal moment, the skin's own voice shortly after.
  const sounds = (): void => {
    if (!newSkin) return;
    if (!got) { got = true; gotAt = o.clock.now(); o.onSound('skinGet', newSkin); }
    if (!voiced) later(() => { if (!voiced) { voiced = true; o.onSound('skinVoice', newSkin); } }, Math.max(0, gotAt + o.tune.voiceDelayMs - o.clock.now()));
  };
  // META3-R48 bind the meta rig to the portrait's opaque rect and let it perform; a rig that is not ready, or a portrait that cannot be measured, keeps the DOM halo and portrait (never a smaller animal).
  let art: Frac | null = null;
  const perform = (): void => {
    const live = o.live, head = hero;
    if (!live || !head || !newSkin || o.reduced || liveOn) return;
    const img = head.querySelector<HTMLImageElement>('.mm-reveal-portrait');
    art ??= img ? portraitBounds(img, o.tune.portraitAlphaThreshold) : null; // measured once per reveal
    const b = art;
    if (!b) return;
    live.port.setContext?.('menu'); // SKA-R7 fidgets play in the menu context only (the Marble reveal sets 'reveal')
    slotTaken = true;
    // The rig is fitted to the animal as the portrait shows it (same size, same centre); the dim, halo and rays go on the canvas centred on it.
    const readRect = (): { left: number; top: number; width: number; height: number } => {
      const r = head.getBoundingClientRect();
      return {
        left: r.left + r.width * (PORTRAIT_INSET + PORTRAIT_SIZE * b.x), top: r.top + r.height * (PORTRAIT_INSET + PORTRAIT_SIZE * b.y),
        width: r.width * PORTRAIT_SIZE * b.width, height: r.height * PORTRAIT_SIZE * b.height,
      };
    };
    const lightRect = (): { left: number; top: number; width: number; height: number } => {
      const r = head.getBoundingClientRect(), a = readRect();
      return { left: a.left + (a.width - r.width) / 2, top: a.top + (a.height - r.height) / 2, width: r.width, height: r.height };
    };
    const backdrop = { dimColor: o.tune.backdropColor, dimAlpha: o.tune.backdropAlpha, readRect: lightRect, layers: revealLayers(rare, o.fx.raysMs, o.haloSpinMs, o.clock.now() - boomAt) };
    if (!live.port.setSlot({ skin: newSkin, readRect, fit: 'box', backdrop })) { live.port.setSlot(null); return; }
    liveOn = true;
    overlay.classList.add('is-live');
    live.port.play(live.port.fidgets?.()[0] ?? 'idle');
  };
  // META3-R48 bring the DOM dim and halo back and hand the slot to the screen (`restore` false: the screen itself is being torn down).
  const releaseLive = (restore: boolean): void => {
    if (liveOn) overlay.classList.add('is-released'); // no entrance animation replays during the fade-out
    liveOn = false;
    overlay.classList.remove('is-live');
    o.host.classList.remove('is-reveal-cover');
    if (!o.live) return;
    if (restore) o.live.restore();
    else if (slotTaken) o.live.port.setSlot(null);
    slotTaken = false;
  };
  const stopShake = (): void => {
    if (shakeRaf !== null) o.clock.cancelRaf(shakeRaf);
    shakeRaf = null;
    building = false;
    if (shakeSound) { shakeSound = false; o.onShake?.(false); }
    if (hero) hero.style.transform = '';
  };
  // MM-R63 after the skin pops: a pause, the name, a pause, the button + hint, another pause, then the performance (META3-R48).
  const calmLater = (): void => { later(() => { follow(); stopFollow(); }, FOLLOW_STOP_MS); };
  const sequenceText = (): void => {
    calmLater();
    later(() => {
      if (card.kind === 'skin' || !card.skinId) showName();
      if (card.kind === 'skin') later(() => {
        showEquip();
        showCont();
        if (o.live && newSkin) later(perform, o.tune.performDelayMs);
      }, o.tune.buttonPauseMs);
    }, o.tune.namePauseMs);
  };
  const leave = (ms: number): void => {
    if (closed || leaving) return;
    leaving = true; ready = false;
    clearTimers();
    if (got && !voiced && newSkin) { voiced = true; o.onSound('skinVoice', newSkin); } // SKV-R5 leaving early does not lose the first call
    releaseLive(true); // META3-R48 the portrait is back for the fade
    overlay.style.setProperty('--mm-leave-ms', `${ms}ms`);
    overlay.classList.add('is-leaving');
    later(close, ms);
  };
  // MM-R64 final coin value, every flying coin removed.
  const finishDup = (): void => {
    if (dupFinal) return;
    dupFinal = true; dupActive = false; ready = true; // a tap now closes as usual
    raiseCoins();
    for (const c of coins) c.remove();
    coins = [];
    hero?.classList.add('is-melt');
    plus?.classList.add('is-in');
    o.onCoins(1, true);
  };
  const spotSize = (): number => (spot.offsetWidth > 0 ? spot.offsetWidth : spot.getBoundingClientRect().width);
  const placePlus = (): void => { const from = centre(spot); if (plus && from) plus.style.top = `${from.y - spotSize() * SKIN_HALF - PLUS_GAP}px`; };
  const startDup = (): void => {
    dupActive = true;
    const n = Math.max(1, o.fx.dupCoinCount);
    later(() => { // the owned skin turns into coins
      raiseCoins();
      hero?.classList.add('is-melt');
      plus?.classList.add('is-in');
      plus?.style.setProperty('--mm-plus-ms', `${o.fx.dupPlusMs}ms`);
      const from = centre(spot), to = o.coinTarget?.() ?? null, size = spotSize();
      placePlus();
      for (let i = 0; i < n; i++) {
        const sx = from ? from.x + (n > 1 ? i / (n - 1) - 0.5 : 0) * size * COIN_SPREAD : 0, sy = from ? from.y - size * SKIN_HALF - COIN_TOP_GAP : 0;
        const c = el('div', 'mm-reveal-coin', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-coin' });
        c.append(el('i', 'mm-reveal-coin-dot'));
        c.style.left = `${sx}px`; c.style.top = `${sy}px`;
        c.style.setProperty('--mm-coin-dx', to ? `${to.x - sx}px` : '30vw');
        c.style.setProperty('--mm-coin-dy', to ? `${to.y - sy}px` : '-30vh');
        c.style.setProperty('--mm-coin-ms', `${o.fx.dupCoinFlyMs}ms`);
        c.style.setProperty('--mm-coin-delay', `${i * o.fx.dupCoinStaggerMs}ms`);
        overlay.appendChild(c);
        coins.push(c);
        later(() => { c.remove(); coins = coins.filter(x => x !== c); o.onCoins((i + 1) / n, false); }, i * o.fx.dupCoinStaggerMs + o.fx.dupCoinFlyMs); // the counter ticks up per landing
      }
    }, o.fx.dupHoldMs);
    later(() => { finishDup(); leave(o.fx.dupFadeMs); }, o.fx.dupAutoCloseMs); // the reveal closes itself
  };
  // MM-R64 a tap skips the coin flight: timers cleared, counter snapped to the final value, short fade.
  const skipDup = (): void => { clearTimers(); finishDup(); leave(o.fx.skipFadeMs); };
  // MM-R52 the egg splits: halves fly apart and fade, then are removed.
  const split = (): void => {
    const top = part('mm-reveal-egg-half is-top', 'eggTop', 'marble-reveal-egg-top');
    const bottom = part('mm-reveal-egg-half is-bottom', 'eggBottom', 'marble-reveal-egg-bottom');
    const fade = Math.min(o.splitMs, o.tune.boomPauseMs); // MM-R60 the halves are gone before the silhouette ends
    for (const h of [top, bottom]) h.style.setProperty('--mm-split-ms', `${fade}ms`);
    stage.replaceChildren(top, bottom);
    later(removeEgg, fade);
  };
  // MM-R60 / MM-R63 colour burst: the skin leaves its silhouette with a bounce, the sparkle ring, then name, chip, button and hint (no card).
  const colour = (): void => {
    booming = false; shown = true;
    hero?.classList.remove('is-silhouette');
    hero?.classList.add('is-burst');
    fx?.burst();
    sequenceText();
    sounds();
    if (card.kind === 'duplicate') startDup();
    o.onPop();
  };
  // MM-R55 / MM-R59 BOOM: flash sprite + the eggFx burst, the halves fly apart, the skin shows as a dark silhouette for boomPauseMs (MM-R60); the blur + dim fade in 120 ms later (MM-R63).
  const boom = (): void => {
    hot = false; booming = true; boomAt = o.clock.now();
    later(blurIn, o.fx.blurDelayMs); // MM-R63 the dim scrim covers the landing and the egg; the backdrop blur starts blurDelayMs after the BOOM
    eggBtn.classList.remove('is-hot');
    hint.remove();
    const flash = el('img', 'mm-reveal-boom', { src: marbleAsset('boom'), alt: '', draggable: 'false', 'aria-hidden': 'true', 'data-qa': 'marble-reveal-boom' });
    flash.style.setProperty('--mm-boom-ms', `${o.boomMs}ms`);
    spot.appendChild(flash);
    later(() => flash.remove(), o.boomMs);
    fx?.boom();
    o.onCue('eggBoom');
    if (!bought) split();
    if (hero) { hero.classList.add('is-silhouette'); hero.hidden = false; }
    overlay.focus(); // the egg button is gone: keep keyboard focus (and the Tab trap) inside the dialog
    later(colour, o.tune.boomPauseMs);
  };
  // MM-R59 after the third shake the egg glows white-hot and shakes hard for preBoomMs, then BOOM (MM-R65 Rare: a longer white-hot overlay and an ~80 ms hit-stop first).
  const preBoom = (): void => {
    hot = true;
    eggBtn.classList.add('is-hot');
    fx?.preBoom();
    later(boom, (rare ? o.fx.rarePreBoomMs : o.fx.preBoomMs) + (rare ? o.fx.hitStopMs : 0));
  };
  // MM-R55 one tap = one shake + the next crack frame; MM-R58 plus chips, ray leak, dim step and a rising cue; taps during a shake queue up to eggTaps in total.
  const startShake = (): void => {
    shaking = true;
    taps += 1;
    hint.remove(); // the hint has done its job at the first tap
    eggBtn.classList.remove('is-idle');
    egg.src = marbleAsset(CRACK_FRAMES[Math.min(taps, CRACK_FRAMES.length) - 1] ?? 'eggCrack1');
    egg.style.setProperty('--mm-shake-ms', `${o.eggTapShakeMs}ms`);
    egg.style.setProperty('--mm-tap-i', String(Math.min(taps, o.eggTaps)));
    egg.classList.remove('is-shake');
    void egg.offsetWidth; // restart the animation for back-to-back taps
    egg.classList.add('is-shake');
    fx?.tap(taps);
    o.onCue(CUES[Math.min(taps, CUES.length) - 1] ?? 'eggTap1');
    later(() => {
      shaking = false;
      if (taps >= o.eggTaps) preBoom();
      else if (queued > 0) { queued -= 1; startShake(); }
    }, o.eggTapShakeMs);
  };
  const onTap = (): void => {
    if (closed || leaving || hot || booming || shown) return;
    if (landing) { earlyTap = true; return; }
    if (!shaking) startShake();
    else if (taps + queued < o.eggTaps) queued += 1;
  };
  eggBtn.addEventListener('click', onTap);
  // MM-R63 tap anywhere closes (a duplicate: a tap skips to the end and closes); the Equip pill does not bubble.
  const advance = (): void => {
    if (closed || leaving) return;
    if (dupActive) skipDup();
    else if (building) { clearTimers(); stopShake(); boom(); startFollow(); } // META3-R46 a tap skips the build-up to the BOOM
    else if (ready) leave(o.fx.closeFadeMs);
    else if (bought) showFinal(); // META3-R41 a tap skips a bought skin's burst to the final state
  };
  overlay.addEventListener('click', advance);
  equipBtn?.addEventListener('click', e => {
    e.stopPropagation(); // MM-R63 Equip equips without closing
    if (bought) { leave(o.fx.closeFadeMs); return; } // META3-R41 the equipped button closes
    if (!equipBtn || equipBtn.dataset.done === '1') return;
    equipBtn.dataset.done = '1';
    equipBtn.classList.add('is-done');
    const label = equipBtn.querySelector('span');
    if (label) label.textContent = t('marble.reveal.equipped');
    o.onEquip();
  });
  // MM-R26 / MM-R63 jump to the final state: skin, name, Equip and hint on screen, no VFX left (the RARE ribbon stays), a duplicate's coins settled.
  const showFinal = (): void => {
    clearTimers(); stopFollow(); stopShake(); fx?.settle(); removeEgg(); removeCues();
    shown = true; booming = false; hot = false; shaking = false; landing = false;
    if (hero) hero.hidden = false;
    blurIn();
    name.classList.remove('is-pending'); showEquip();
    follow();
    sounds();
    if (o.live && newSkin && !liveOn) later(perform, o.tune.performDelayMs);
    if (card.kind === 'skin') showCont();
    else { finishDup(); later(() => leave(o.fx.dupFadeMs), o.fx.dupAutoCloseMs); } // MM-R64 a duplicate still closes itself
    calmLater();
  };
  const finishLanding = (): void => {
    landing = false;
    eggBtn.classList.add('is-idle');
    eggBtn.style.setProperty('--mm-bob-ms', `${o.eggIdleBobMs}ms`);
    hint.classList.add('is-in');
    if (earlyTap) { earlyTap = false; onTap(); }
  };
  const dispose = (): void => {
    clearTimers();
    stopShake();
    if (!closed) releaseLive(false);
    stopFollow();
    stopWatching();
    fx?.dispose();
    o.host.classList.remove('is-coin-reveal');
    overlay.remove();
  };
  // MM-R40 closing removes the dialog and hands control back to the screen exactly once.
  function close(): void {
    if (closed) return;
    closed = true;
    dispose();
    o.onClose();
  }
  overlay.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); if (ready || dupActive) advance(); } // the pop and fanfare cannot be skipped by accident
    else if ((e.key === 'Enter' || e.key === ' ') && e.target === overlay) { e.preventDefault(); advance(); }
    if (e.key === 'Tab') {
      e.preventDefault();
      const stops: HTMLElement[] = [];
      if (equipBtn && !equipBtn.classList.contains('is-pending')) stops.push(equipBtn);
      if (cont.classList.contains('is-in')) stops.push(cont);
      if (stops.length > 0) { // MM-R63 Equip <-> "Tap anywhere to continue"
        const at = stops.indexOf(document.activeElement as HTMLElement);
        stops[(at + (e.shiftKey ? stops.length - 1 : 1) + (at < 0 && e.shiftKey ? 1 : 0)) % stops.length]?.focus();
      } else (!shown && eggBtn.isConnected ? eggBtn : overlay).focus(); // MM-R55 the egg button is the only stop before the BOOM
    }
  });
  // META3-R46 a bought skin: the dim at once, a pause, the silhouette alone, a pause, shaking faster and harder, then the BOOM.
  const buildUp = (): void => {
    building = true;
    overlay.classList.add('is-bought'); // the dim and blur are there on the first frame, the silhouette fades in
    blurIn();
    overlay.focus();
    const shake = (): void => {
      const from = o.clock.now();
      shakeSound = true; o.onShake?.(true);
      const frame = (): void => {
        const p = buildUpPose(o.clock.now() - from, o.tune);
        if (hero) hero.style.transform = `translateX(${p.x.toFixed(2)}px) rotate(${p.deg.toFixed(2)}deg)`;
        shakeRaf = o.clock.raf(frame);
      };
      frame();
      later(() => { stopShake(); boom(); startFollow(); }, o.tune.buildUpMs);
    };
    later(() => {
      if (hero) { hero.classList.add('is-silhouette'); hero.hidden = false; }
      later(shake, o.tune.shakePauseMs);
    }, o.tune.introPauseMs);
  };
  if (bought && o.live) { // META3-R46 / R48 the stage rig and the screen's colour portrait never show behind the silhouette
    slotTaken = true;
    o.live.port.setSlot(null);
  }
  o.host.classList.add('is-reveal-cover'); // META3-R48 the screen behind is hidden for every phase of every reveal
  if (o.reduced) { // MM-R67 no beam, shake, particles or bounce: the skin, static halo, name, Equip and hint show at once
    showFinal();
    o.onPop();
  } else if (bought) { // META3-R41 no egg, no landing, no taps
    buildUp();
  } else { // MM-R62 landing beat, then the egg idles and waits for taps; nothing auto-opens
    landing = true;
    const spotAt = centre(spot), at = o.origin?.() ?? null;
    stage.classList.add('is-arc');
    stage.style.setProperty('--mm-arc-dx', spotAt && at ? `${at.x - spotAt.x}px` : FALLBACK_ORIGIN.dx);
    stage.style.setProperty('--mm-arc-dy', spotAt && at ? `${at.y - spotAt.y}px` : FALLBACK_ORIGIN.dy);
    stage.style.setProperty('--mm-arc-delay', `${o.fx.landEggDelayMs}ms`);
    stage.style.setProperty('--mm-arc-ms', `${o.fx.landEggMs}ms`);
    fx?.landing(at);
    startFollow();
    later(finishLanding, o.fx.landEggDelayMs + o.fx.landEggMs);
    eggBtn.focus();
  }
  // MM-R41 a resize / rotation re-reads the HUD, the egg origin, the VFX metrics and the +N position (rAF-throttled).
  const relayout = (): void => {
    if (closed) return;
    applyGeometry();
    placeSpot();
    const at = o.origin?.() ?? null;
    if (landing) {
      const spotAt = centre(spot);
      if (spotAt && at) { stage.style.setProperty('--mm-arc-dx', `${at.x - spotAt.x}px`); stage.style.setProperty('--mm-arc-dy', `${at.y - spotAt.y}px`); }
    }
    fx?.relayout(at);
    follow();
    if (plus && dupActive) placePlus();
  };
  let frame = 0;
  const onResize = (): void => {
    if (frame || closed) return;
    frame = window.requestAnimationFrame(() => { frame = 0; relayout(); });
  };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null;
  ro?.observe(overlay);
  window.addEventListener('resize', onResize);
  function stopWatching(): void {
    ro?.disconnect();
    window.removeEventListener('resize', onResize);
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  }
  const snapOpen = (): void => {
    if (closed || leaving) return;
    if (landing) { clearTimers(); fx?.settle(); landing = false; finishLanding(); return; } // MM-R62 a hidden tab skips the beat: the egg idles, waiting for taps
    if (!shown && !shaking && !hot && !booming && !building) return; // MM-R55 the idle egg waits for taps: nothing to catch up
    showFinal();
  };
  return { snapOpen, dispose };
}
