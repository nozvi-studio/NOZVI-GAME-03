// META3-R41..R45 the order of one reveal: egg or build-up, BOOM, colour, text, then leave. It wires the parts; each part owns its own
// things.
import { createBuildUp, type BuildUp } from './buildUp';
import { createDuplicateCoins, type DuplicateCoins } from './duplicateCoins';
import { createEggFx, type EggFx } from './eggFx';
import { createEggTaps, type EggTaps } from './eggTaps';
import { createLightFollow, type LightFollow } from './lightFollow';
import { addFlash, removeCues, removeEgg, splitEgg } from './revealBurst';
import { bindRevealKeys } from './revealKeys';
import { applyHud, placeSpot } from './revealLayout';
import { createRevealSounds, type RevealSounds } from './revealSounds';
import { createRevealText, type RevealText } from './revealText';
import { createRevealTimers, type RevealTimers } from './revealTimers';
import type { RevealHandle, RevealRun, RevealState } from './revealTypes';
import { blurIn, createRevealView, type RevealView } from './revealView';
import { createStagePerformance, type StagePerformance } from './stagePerformance';
import { watchResize, type ResizeWatch } from './resizeWatch';

interface Reveal {
  o: RevealRun; view: RevealView; state: RevealState; timers: RevealTimers; fx: EggFx | null;
  follow: LightFollow; sounds: RevealSounds; stage: StagePerformance; text: RevealText;
  coins: DuplicateCoins; egg: EggTaps; buildUp: BuildUp;
  watch: ResizeWatch | null;
}

// MM-R61 Reduce Motion creates none of the VFX
function createFx(o: RevealRun, view: RevealView): EggFx | null {
  if (o.reduced) return null;
  const { overlay, spot, rare } = view;
  const cfg = { ...o.fx, eggTaps: o.eggTaps, eggTapShakeMs: o.eggTapShakeMs, preBoomMs: rare ? o.fx.rarePreBoomMs : o.fx.preBoomMs };
  const ribbon = o.card.rarity === 'rare'; // the ribbon art reads RARE: no other tier gets it
  return createEggFx({ overlay, spot, clock: o.clock, cfg, rarity: rare ? 'rare' : 'common', owned: o.card.kind === 'duplicate', ribbon });
}

// MM-R60 / MM-R63 colour burst: the skin leaves its silhouette with a bounce, the sparkle ring, then name, button and hint (no card).
function colour(r: Reveal): void {
  const { o, view: { hero }, stage } = r;
  r.state.phase = 'shown';
  hero?.classList.remove('is-silhouette');
  hero?.classList.add('is-burst');
  r.fx?.burst();
  r.follow.calmLater();
  r.text.sequence(() => { if (o.live && o.card.kind === 'skin') r.timers.later(stage.perform, o.tune.performDelayMs); });
  r.sounds.reveal();
  if (o.card.kind === 'duplicate') r.coins.start();
  o.onPop();
}

// MM-R55 / MM-R59 BOOM: flash + the eggFx burst, the halves fly apart, the skin shows as a dark silhouette for boomPauseMs (MM-R60).
function boom(r: Reveal): void {
  const { o, view, timers } = r;
  const { overlay, eggBtn, hint, hero } = view;
  r.state.phase = 'booming';
  r.stage.markBoom();
  timers.later(() => blurIn(view), o.fx.blurDelayMs); // MM-R63 the backdrop blur starts blurDelayMs after the BOOM
  eggBtn.classList.remove('is-hot');
  hint.remove();
  addFlash(o, view, timers);
  r.fx?.boom();
  o.onCue('eggBoom');
  if (!o.bought) splitEgg(o, view, timers);
  if (hero) { hero.classList.add('is-silhouette'); hero.hidden = false; }
  overlay.focus(); // the egg button is gone: keep keyboard focus (and the Tab trap) inside the dialog
  timers.later(() => colour(r), o.tune.boomPauseMs);
}

/** META3-R46 the build-up is over, on time or by a tap. */
function boomFromBuildUp(r: Reveal): void {
  boom(r);
  r.follow.start();
}

// MM-R26 / MM-R63 jump to the final state: skin, name, Equip and hint on screen, no VFX left (the RARE ribbon stays), coins settled.
function showFinal(r: Reveal): void {
  const { o, view, timers, stage } = r;
  timers.clear();
  r.follow.stop();
  r.buildUp.stop();
  r.fx?.settle();
  removeEgg(view);
  removeCues(view);
  r.state.phase = 'shown';
  r.egg.stop();
  if (view.hero) view.hero.hidden = false;
  blurIn(view);
  view.name.classList.remove('is-pending');
  r.text.showEquip();
  r.follow.follow();
  r.sounds.reveal();
  if (o.live && o.card.kind === 'skin' && !stage.live) timers.later(stage.perform, o.tune.performDelayMs);
  if (o.card.kind === 'skin') r.text.showContinue();
  else {
    r.coins.finish();
    timers.later(() => leave(r, o.fx.dupFadeMs), o.fx.dupAutoCloseMs); // MM-R64 a duplicate still closes itself
  }
  r.follow.calmLater();
}

function dispose(r: Reveal): void {
  r.timers.clear();
  r.buildUp.stop();
  if (!r.state.closed) r.stage.release(false);
  r.follow.stop();
  r.watch?.stop();
  r.fx?.dispose();
  r.coins.dispose();
  r.view.overlay.remove();
}

// MM-R40 closing removes the dialog and hands control back to the screen exactly once.
function close(r: Reveal): void {
  if (r.state.closed) return;
  r.state.closed = true;
  dispose(r);
  r.o.onClose();
}

function leave(r: Reveal, ms: number): void {
  const { state, view: { overlay } } = r;
  if (state.closed || state.leaving) return;
  state.leaving = true;
  state.ready = false;
  r.timers.clear();
  r.sounds.flush();
  r.stage.release(true); // META3-R48 the portrait is back for the fade
  overlay.style.setProperty('--mm-leave-ms', `${ms}ms`);
  overlay.classList.add('is-leaving');
  if (r.o.more) overlay.classList.add('is-chained'); // MM-R76 only the content fades; the next egg takes over the dim
  r.timers.later(() => close(r), ms);
}

// MM-R63 tap anywhere closes (a duplicate: a tap skips to the end and closes).
function advance(r: Reveal): void {
  const { state } = r;
  if (state.closed || state.leaving) return;
  if (r.coins.active) r.coins.skip();
  else if (r.buildUp.active) { r.timers.clear(); r.buildUp.stop(); boomFromBuildUp(r); } // META3-R46 a tap skips the build-up to the BOOM
  else if (state.ready) leave(r, r.o.fx.closeFadeMs);
  else if (r.o.bought) showFinal(r); // META3-R41 a tap skips a bought skin's burst to the final state
}

function snapOpen(r: Reveal): void {
  const { state, egg } = r;
  if (state.closed || state.leaving) return;
  if (state.phase === 'landing') { // MM-R62 a hidden tab skips the beat: the egg idles, waiting for taps
    r.timers.clear();
    r.fx?.settle();
    egg.finishLanding();
    return;
  }
  if (state.phase === 'unopened' && !egg.shaking && !r.buildUp.active) return; // MM-R55 the idle egg waits for taps: nothing to catch up
  showFinal(r);
}

// MM-R41 a resize / rotation re-reads the HUD, the egg origin, the VFX metrics and the +N position.
function relayout(r: Reveal): void {
  const { o, view: { overlay, spot } } = r;
  if (r.state.closed) return;
  applyHud(overlay, o);
  placeSpot(overlay, spot, o);
  const at = o.origin?.() ?? null;
  if (r.state.phase === 'landing') r.egg.relayout(at);
  r.fx?.relayout(at);
  r.follow.follow();
  r.coins.relayout();
}

function createReveal(o: RevealRun): Reveal {
  const view = createRevealView(o);
  placeSpot(view.overlay, view.spot, o);
  const fx = createFx(o, view);
  const state: RevealState = { phase: 'unopened', ready: false, leaving: false, closed: false };
  const timers = createRevealTimers(o.clock);
  const follow = createLightFollow({ clock: o.clock, view, state, timers, fx });
  const leaveIn = (ms: number): void => leave(r, ms);
  const r: Reveal = {
    o, view, state, timers, fx, follow, watch: null,
    sounds: createRevealSounds(o, timers),
    stage: createStagePerformance(o, view),
    egg: createEggTaps({ o, view, state, timers, fx, follow, onBoom: () => boom(r) }),
    text: createRevealText({ o, view, state, timers, leave: leaveIn }),
    coins: createDuplicateCoins({ o, view, state, timers, leave: leaveIn }),
    buildUp: createBuildUp({ o, view, timers, onDone: () => boomFromBuildUp(r) }),
  };
  view.overlay.addEventListener('click', () => advance(r));
  bindRevealKeys({ view, state, coinsFlying: () => r.coins.active, advance: () => advance(r) });
  return r;
}

export function startReveal(o: RevealRun): RevealHandle {
  const r = createReveal(o);
  r.stage.cover();
  if (o.reduced) { // MM-R67 no beam, shake, particles or bounce: the skin, static halo, name, Equip and hint show at once
    showFinal(r);
    o.onPop();
  } else if (o.bought) r.buildUp.start(); // META3-R41 no egg, no landing, no taps
  else r.egg.land(); // MM-R62 the egg idles after the beat and waits for taps; nothing auto-opens
  r.watch = watchResize(r.view.overlay, () => r.state.closed, () => relayout(r));
  return { snapOpen: () => snapOpen(r), dispose: () => dispose(r) };
}
