// MM-R1..R8 static marble screen: cabinet art, single shots, odds and equipped mascot. No Phaser.
import { isSkinId, setActiveSkin, type SkinId } from '../../art/skins';
import type { SessionShot } from '../../../session';
import { duplicateShowcase, fmtPercent, marbleTransform, oddsSheetRows, pushState, shotReaction, toPct, type MascotReaction } from '../../flow/marbleView';
import { marbleAsset } from '../../marble/marbleAssets';
import {
  BUMPERS, CANVAS_SIZE, COIN_BURST, LANE_CENTRELINE, LANE_TAIL_FROM, MARBLE_LAYOUT, MARBLE_RADIUS, PEG_POSITIONS, PLUNGER, POCKET_RECTS, RAILS,
  POCKET_REST_MARGIN, POCKET_TOP_Y, PUSH_CRADLE, RAIL_CONTACT_MARGIN_PX, SPARK, STAR_LAYER, WINDOW_OUTLINE,
} from '../../marble/marbleLayout';
import { simulateShot, type PrizeSlot, type ShotResult } from '../../marble/marbleSim';
import { launchSeed } from '../../marble/launchTable';
import { hitContactPoint, hitsBetween, planReplay, replayAt, type ReplayFrame, type ReplayGeometry, type ReplayPlan, type ReplayTiming } from '../../marble/replayModel';
import { systemClock } from '../clock';
import { attachPushGesture } from './pushGesture';
import { openReveal, type RevealCard, type RevealHandle } from './skinReveal';
import { buildDebugSheet, type ForceBox } from './marbleDebug';
import { createHeroStage } from '../heroStage';
import { icon } from '../icons';
import { mountMysticBackdrop } from '../mysticBackdrop';
import { mysticButtonIcon, mysticPageTitleSvg } from '../mysticIcons';
import { scrim, sheet } from '../overlays/overlayParts';
import type { StageRect } from '../stageSync';
import type { ScreenRender } from '../uiBridge';
import { coinPill, el } from './screenParts';

const { width: W, height: H } = CANVAS_SIZE;

const place = (node: HTMLElement, x: number, y: number, w: number, h: number): HTMLElement => {
  Object.assign(node.style, { left: toPct(x, W), top: toPct(y, H), width: toPct(w, W), height: toPct(h, H) });
  return node;
};

const image = (asset: Parameters<typeof marbleAsset>[0], cls: string): HTMLImageElement =>
  el('img', cls, { src: marbleAsset(asset), alt: '', draggable: 'false' });

type OkShot = Extract<SessionShot, { ok: true }>;
interface Flight { sim: ShotResult; plan: ReplayPlan; shot: OkShot; start: number; prev: number; raf: number | null; lastPeg: number }

// MM-R2..R8 / MM-R13 the shot is saved at the tap; MM-R20..R27 replay it before the reward shows. Auto-fire belongs to S4.
/** I18N-R9 PUSH labels longer than 6 letters (de SCHIEBEN, pt EMPURRAR, fr POUSSER) get the compact pill so it stays on the button face. */
const PUSH_LABEL_MAX = 6;
export const pushLabelIsLong = (label: string): boolean => [...label].length > PUSH_LABEL_MAX;

export const marbleScreen: ScreenRender = (root, ctx) => {
  const { bridge } = ctx;
  const { session, synth, t, balance } = bridge;
  if (!balance) throw new Error('Marble screen requires balance');
  const cfg = balance.ui.marble;
  const clock = ctx.clock ?? systemClock;
  let model = session.marbleModel();
  let disposed = false;
  let landingTimer: number | null = null;
  let settling = false; // NAV-R10 true from a landing until its landing light ends: a Reduce Motion / no-simulation shot lands at once and has no flight
  let toastTimer: number | null = null;
  let oddsBackdrop: HTMLElement | null = null;
  let flight: Flight | null = null;
  let lastReduced = false; // MM-R45 whether the last accepted shot was fired under Reduce Motion
  let reveal: RevealHandle | null = null;
  let resultText = ''; // MM-R40 the landing's result line, written to the status region at once for coins and on reveal close for a Mystery
  let burstTimer: number | null = null;
  let burstEl: HTMLImageElement | null = null;
  let bounceTimer: number | null = null;
  let repeatTimer: number | null = null;
  const stopAuto = (): void => { if (repeatTimer !== null) clock.clearTimeout(repeatTimer); repeatTimer = null; };
  // MM-R44 / MM-R25 next held shot only after the previous landing, never while a modal is open.
  const scheduleRepeat = (gapMs: number): void => {
    stopAuto();
    if (disposed || !gesture.held || oddsBackdrop) return;
    if (session.marbleModel().marbles < balance.marbleMachine.shotCost) { gesture.cancel(); return; }
    repeatTimer = clock.setTimeout(() => { repeatTimer = null; if (gesture.held) fire(); }, gapMs);
  };
  const rippleTimers = new Set<number>();

  const screen = el('div', 'd4-screen mm-screen d4-backdrop-pattern');
  screen.style.setProperty('--mm-min-tap', `${cfg.minTapPx}px`);
  screen.style.setProperty('--mm-push-bounce-ms', `${cfg.pushBounceMs}ms`);
  screen.style.setProperty('--mm-canvas-width', String(W));
  screen.style.setProperty('--mm-canvas-height', String(H));
  const top = el('header', 'mm-top');
  const spacer = el('span', 'd4-nav-spacer', { 'aria-hidden': 'true' }); // NAV-R5 no Back: the dock is the way out, the spacer keeps the header grid
  const title = el('h1', 'mm-title d4-mystic-title-wrap');
  title.innerHTML = mysticPageTitleSvg(t('marble.title'));
  const titleSr = el('span', 'd4-sr-only', { 'data-qa': 'marble-title' });
  titleSr.textContent = t('marble.title');
  title.appendChild(titleSr);
  const marbles = el('div', 'd4-chip mm-marbles', { 'data-qa': 'marble-marbles' });
  const marbleCount = el('span', 'd4-num');
  marbles.append(image('marble', 'mm-marble-icon'), marbleCount);
  const coins = coinPill('marble-coins', model.coins);
  const info = el('button', 'd4-icon-btn', {
    type: 'button', 'data-qa': 'marble-info', 'aria-label': t('marble.odds.title'), 'aria-haspopup': 'dialog',
  });
  info.innerHTML = mysticButtonIcon('info');
  const currencies = el('div', 'mm-currencies');
  currencies.append(marbles, coins.el);
  top.append(spacer, title, info, currencies);
  // MM-R13 debug-only marble grant until MEC-009 pays marbles (S5).
  const forceBox: ForceBox = { force: null }; // MM-R54 the pending forced shot (also held by the session)
  let modalOpener: HTMLElement = info; // the button that gets focus back when the odds / debug sheet closes
  if (ctx.debug) {
    const grant = el('button', 'd4-btn d4-btn--gold d4-debug-pill', {
      type: 'button', 'data-qa': 'marble-debug-marbles', 'aria-label': t('marble.debug.addMarbles'),
    });
    grant.textContent = t('characters.debugCoins', { n: balance.marbleMachine.debugMarbles });
    grant.addEventListener('click', () => {
      session.debugAddMarbles();
      synth.play('uiTap');
      model = session.marbleModel();
      updatePush();
      react('poke');
    });
    currencies.appendChild(grant);
    const debugOpen = el('button', 'd4-btn d4-btn--sky d4-debug-pill', {
      type: 'button', 'data-qa': 'marble-debug-open', 'aria-label': t('marble.debug.open'), 'aria-haspopup': 'dialog',
    });
    debugOpen.textContent = t('marble.debug.title');
    currencies.appendChild(debugOpen);
    debugOpen.addEventListener('click', () => {
      if (disposed || oddsBackdrop || reveal) return;
      gesture.cancel(); stopAuto();
      synth.play('uiTap');
      const mysterySlots = model.odds.flatMap((row, i) => (row.kind === 'mystery' ? [i] : []));
      const built = buildDebugSheet({
        session, forceBox, mysterySlots, slotCount: model.odds.length,
        play: () => synth.play('uiTap'), close: closeOdds, refresh: refreshAfterReset,
      });
      modalOpener = debugOpen;
      oddsBackdrop = built.overlay;
      screen.appendChild(built.overlay);
      updatePush(); // NAV-R10 the dock hides while the sheet is open
      built.first.focus();
    });
  }

  // MM-R3 each sibling is a cabinet-space layer, ordered from backdrop to controls.
  const stage = el('div', 'mm-machine-stage');
  const machine = el('div', 'mm-machine');
  stage.appendChild(machine);
  const backdrop = image('backdrop', 'mm-layer mm-backdrop');
  backdrop.style.clipPath = `polygon(${WINDOW_OUTLINE.map(([x, y]) => `${toPct(x, W)} ${toPct(y, H)}`).join(',')})`;
  machine.appendChild(backdrop);
  machine.classList.add('is-loading');
  const pegRadius = MARBLE_LAYOUT.pegs.radius;
  const pegImgs: HTMLImageElement[] = PEG_POSITIONS.map(([x, y]) => {
    const peg = image('peg', 'mm-layer mm-peg');
    machine.appendChild(place(peg, x - pegRadius, y - pegRadius, pegRadius * 2, pegRadius * 2));
    return peg;
  });
  // MM-R51 curved metal rails between the pegs and the frame; the right one is the left one mirrored.
  for (const rail of RAILS) {
    const img = image('rail', 'mm-layer mm-rail');
    img.dataset.qa = 'marble-rail';
    place(img, rail.art.x, rail.art.y, rail.art.w, rail.art.h);
    if (rail.mirrored) img.style.transform = 'scaleX(-1)';
    machine.appendChild(img);
  }
  const bumperAssets = (kind: 'mango' | 'coconut') =>
    kind === 'mango' ? ['bumperMango', 'bumperMangoHit'] as const : ['bumperCoconut', 'bumperCoconutHit'] as const;
  const bumperImgs: HTMLImageElement[] = BUMPERS.map(({ center: [x, y], radius, kind }) => {
    const bumper = image(bumperAssets(kind)[0], 'mm-layer mm-bumper');
    machine.appendChild(place(bumper, x - radius, y - radius, radius * 2, radius * 2));
    return bumper;
  });
  const pockets = POCKET_RECTS.map(({ x, y, w, h }, i) => {
    const pocket = el('div', 'mm-layer mm-pocket', { 'data-qa': `marble-pocket-${i}`, 'aria-hidden': 'true' });
    if (model.odds[i]?.kind === 'mystery') pocket.appendChild(image('capsule', 'mm-pocket-icon'));
    else {
      const isBig = model.odds[i]?.amount === Math.max(...model.odds.map(row => row.amount));
      pocket.innerHTML = icon(isBig ? 'coinStack' : 'coin');
      pocket.classList.toggle('is-big', isBig);
    }
    machine.appendChild(place(pocket, x, y, w, h));
    return pocket;
  });
  const frameImg = image('frame', 'mm-layer mm-frame');
  machine.append(image('frameShadow', 'mm-layer mm-frame-shadow'), frameImg);
  // MM-R3 / MM-R22 plunger spring and knob above the frame, in the spring bay right of the 5th pocket.
  const spring = image('plungerSpring', 'mm-layer mm-plunger');
  spring.dataset.qa = 'marble-plunger-spring';
  const knob = image('plungerKnob', 'mm-layer mm-plunger');
  knob.dataset.qa = 'marble-plunger-knob';
  // Writes only when an image source really changes (assigning the same src re-runs image loading).
  const setSrc = (img: HTMLImageElement, asset: Parameters<typeof marbleAsset>[0]): void => {
    const src = marbleAsset(asset);
    if (img.getAttribute('src') !== src) img.src = src;
  };
  let plungerCompressed: boolean | null = null;
  const placePlunger = (compressed: boolean): void => {
    plungerCompressed = compressed;
    const s = compressed ? PLUNGER.springCompressed : PLUNGER.spring;
    setSrc(spring, compressed ? 'plungerSpringCompressed' : 'plungerSpring');
    place(spring, s.x, s.y, s.w, s.h);
    place(knob, PLUNGER.knob.x, PLUNGER.knob.y + (compressed ? PLUNGER.pressDip : 0), PLUNGER.knob.w, PLUNGER.knob.h);
  };
  placePlunger(false);
  machine.append(spring, knob);
  // MM-R21 the marble is one element moved by transform only (hidden until the first shot).
  const ball = image('marble', 'mm-layer mm-ball');
  ball.dataset.qa = 'marble-ball';
  place(ball, 0, 0, 2 * MARBLE_RADIUS, 2 * MARBLE_RADIUS);
  ball.hidden = true;
  machine.appendChild(ball);
  // MM-R50 the star cut from the frame sits above the lane marble, so the marble passes behind it.
  const star = image('star', 'mm-layer mm-star');
  place(star, STAR_LAYER.x, STAR_LAYER.y, STAR_LAYER.w, STAR_LAYER.h);
  machine.appendChild(star);

  const push = el('button', 'mm-layer mm-push', { type: 'button', 'data-qa': 'marble-push', 'aria-label': t('marble.push') });
  const pushImage = image('push', 'mm-push-image');
  const pushLabel = el('span', 'mm-push-label', { 'aria-hidden': 'true' });
  pushLabel.textContent = t('marble.push');
  pushLabel.classList.toggle('is-long', pushLabelIsLong(pushLabel.textContent));
  push.append(pushImage, pushLabel);
  const [pushX, pushY] = PUSH_CRADLE.center;
  const [pushW, pushH] = PUSH_CRADLE.size;
  const cradleLeft = pushX - pushW / 2;
  machine.appendChild(place(push, cradleLeft, pushY - pushH / 2, pushW, pushH));

  const slot = el('div', 'mm-layer mm-mascot', { 'data-qa': 'marble-mascot-slot' });
  const skin: SkinId = isSkinId(model.equipped) ? model.equipped : 'snake';
  const hero = createHeroStage(slot, { skin, mode: 'portrait', interactive: false, clock });
  // MM-R5 the live rig (or the portrait fallback) plays the existing clips (denied = head shake).
  const react = (kind: MascotReaction): void => {
    hero.react(kind);
    bridge.metaHero?.play(kind);
  };

  const result = el('p', 'mm-result', { 'data-qa': 'marble-result', role: 'status' });
  const toast = el('div', 'mm-toast', { 'data-qa': 'marble-toast', role: 'status' });
  const feedback = el('div', 'mm-feedback');
  feedback.append(result, toast);
  stage.appendChild(feedback);
  // MM-R5 (owner 2026-12-11) a big mascot at the bottom-right of the band under the cabinet, over the backdrop sparkle.
  stage.appendChild(slot);
  screen.append(top, stage);
  const disposeBackdrop = mountMysticBackdrop(screen);
  root.appendChild(screen);
  // NAV-R5 no mascot on the Shop dock tab: a zero rect tells MetaBgScene not to draw the live rig (visibility:hidden alone keeps the slot's rect).
  const NO_RECT: StageRect = { left: 0, top: 0, width: 0, height: 0 };
  // META3-R42 no mascot during a reveal either (it replaces the MM-R63 / MM-R65 reveal mascot).
  const slotRect = (): StageRect => (screen.closest('.d4-nav-screen') || screen.classList.contains('is-revealing') ? NO_RECT : slot.getBoundingClientRect());
  // MM-R5 the live Rigby2D rig is drawn on the canvas under the DOM, so its slot sits in the band below
  // the cabinet (never under it); the portrait is the fallback when the rig is not live.
  bridge.metaHero?.setSlot({ skin, readRect: slotRect });

  // MM-R3 keep the machine hidden until the big frame and backdrop are decoded, so it does not pop in; a timer bounds the wait.
  let artTimer: number | null = null;
  const showMachine = (): void => {
    if (artTimer !== null) clock.clearTimeout(artTimer);
    artTimer = null;
    machine.classList.remove('is-loading');
  };
  const artReady = (): void => {
    if ([backdrop, frameImg].every(img => img.complete && img.naturalWidth > 0)) showMachine();
  };
  for (const img of [backdrop, frameImg]) for (const ev of ['load', 'error']) img.addEventListener(ev, artReady);
  artTimer = clock.setTimeout(showMachine, cfg.artWaitMs);
  artReady();

  const updatePush = (pressed = false): void => {
    // MM-R25 while a marble is in flight PUSH reads as pressed and disabled (no idle pulse).
    const busy = flight !== null || reveal !== null || settling;
    bridge.setNavBusy?.(busy || oddsBackdrop !== null); // NAV-R10 the dock hides from PUSH until the reveal is dismissed; an open odds / debug sheet hides it too
    bridge.refreshNav?.(); // NAV-R3 marbles and coins spent / won show in the dock pills
    const state = busy ? 'pressed' : pushState(model, pressed);
    push.dataset.state = state;
    push.setAttribute('aria-disabled', String(state === 'disabled' || busy));
    pushImage.src = marbleAsset(state === 'pressed' ? 'pushPressed' : state === 'disabled' ? 'pushDisabled' : 'push');
    marbleCount.textContent = String(model.marbles);
    // MM-R4 an enabled PUSH invalidates the earlier no-marbles feedback.
    if (state !== 'disabled') {
      if (toastTimer !== null) clock.clearTimeout(toastTimer);
      toastTimer = null;
      toast.textContent = '';
    }
  };
  updatePush();

  const deny = (): void => {
    if (toastTimer !== null) clock.clearTimeout(toastTimer);
    toast.textContent = t('marble.noMarbles');
    toastTimer = clock.setTimeout(() => {
      toastTimer = null;
      toast.textContent = '';
    }, cfg.toastMs);
    react('denied');
  };

  // MM-R4 squash on press, bounce on release, ripple on an accepted shot; none of it under Reduced Motion.
  const reduced = (): boolean => screen.closest('.reduced-motion') !== null;
  push.addEventListener('pointerdown', () => {
    if (!reduced() && !flight && pushState(model, false) !== 'disabled') push.classList.add('is-squash');
    updatePush(true);
  });
  const release = (): void => {
    if (!push.classList.contains('is-squash')) return;
    push.classList.remove('is-squash');
    push.classList.add('is-bounce');
    if (bounceTimer !== null) clock.clearTimeout(bounceTimer);
    bounceTimer = clock.setTimeout(() => { bounceTimer = null; push.classList.remove('is-bounce'); }, cfg.pushBounceMs);
  };
  for (const event of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) {
    push.addEventListener(event, () => { if (event !== 'blur') release(); updatePush(); });
  }
  const ripple = (): void => {
    if (reduced()) return;
    const ring = el('span', 'mm-push-ripple', { 'data-qa': 'marble-push-ripple', 'aria-hidden': 'true' });
    ring.style.setProperty('--mm-ripple-ms', `${cfg.pushRippleMs}ms`);
    push.appendChild(ring);
    const id = clock.setTimeout(() => { rippleTimers.delete(id); ring.remove(); }, cfg.pushRippleMs);
    rippleTimers.add(id);
  };
  // MM-R8 coin burst above the winning pocket: frames 1..3 (frame 3 only under Reduced Motion), then fade and remove.
  const clearBurst = (): void => {
    if (burstTimer !== null) clock.clearTimeout(burstTimer);
    burstTimer = null;
    burstEl?.remove();
    burstEl = null;
  };
  const playBurst = (slotIndex: number): void => {
    clearBurst();
    const pocket = POCKET_RECTS[slotIndex];
    if (!pocket) return;
    const frames = reduced() ? (['coinBurst3'] as const) : (['coinBurst1', 'coinBurst2', 'coinBurst3'] as const);
    const img = image(frames[0], 'mm-layer mm-coin-burst');
    img.dataset.qa = 'marble-coin-burst';
    Object.assign(img.style, { left: toPct(pocket.x + pocket.w / 2, W), top: toPct(pocket.y, H), width: toPct(COIN_BURST.scale * pocket.w, W) });
    img.style.setProperty('--mm-burst-fade-ms', `${cfg.coinBurstFadeMs}ms`);
    machine.appendChild(img);
    burstEl = img;
    let i = 0;
    const step = (): void => {
      if (i + 1 < frames.length) {
        setSrc(img, frames[++i]);
        burstTimer = clock.setTimeout(step, cfg.coinBurstFrameMs);
      } else {
        img.classList.add('is-fading');
        burstTimer = clock.setTimeout(clearBurst, cfg.coinBurstFadeMs);
      }
    };
    burstTimer = clock.setTimeout(step, cfg.coinBurstFrameMs);
  };
  const timing: ReplayTiming = {
    springMs: cfg.springMs, laneStartMs: cfg.laneStartMs, laneRunMs: cfg.laneRunMs,
    hitFlashMs: cfg.hitFlashMs, timestepMs: MARBLE_LAYOUT.simulation.timestepMs, settleMs: cfg.settleMs,
  };
  const geo: ReplayGeometry = { lane: LANE_CENTRELINE, laneTailFrom: LANE_TAIL_FROM, pocketTopY: POCKET_TOP_Y, pressDip: PLUNGER.pressDip,
    pockets: POCKET_RECTS, pocketRestMargin: POCKET_REST_MARGIN, marbleRadius: MARBLE_RADIUS,
  };

  // MM-R42 spark pool: pre-created images moved by transform only; the oldest is recycled.
  const sparkSize = SPARK.size;
  const sparks = Array.from({ length: cfg.sparkPool }, () => {
    const img = image('spark1', 'mm-layer mm-spark');
    img.dataset.qa = 'marble-spark';
    place(img, 0, 0, sparkSize, sparkSize);
    img.hidden = true;
    machine.appendChild(img);
    return { img, startMs: -Infinity };
  });
  let nextSpark = 0;
  const SPARK_FRAMES = ['spark1', 'spark2', 'spark3', 'spark4'] as const;
  const spawnSpark = (p: { x: number; y: number }, atMs: number): void => {
    const s = sparks[nextSpark];
    nextSpark = (nextSpark + 1) % sparks.length;
    if (!s) return;
    s.startMs = atMs;
    s.img.style.transform = `translate(${((p.x - sparkSize / 2) / sparkSize) * 100}%, ${((p.y - sparkSize / 2) / sparkSize) * 100}%)`;
  };
  const drawSparks = (elapsed: number): void => {
    for (const s of sparks) {
      const i = Math.floor((elapsed - s.startMs) / cfg.sparkFrameMs);
      const on = i >= 0 && i < SPARK.frames;
      s.img.hidden = !on;
      if (on) setSrc(s.img, SPARK_FRAMES[i]!);
    }
  };
  const hideSparks = (): void => { for (const s of sparks) { s.startMs = -Infinity; s.img.hidden = true; } };
  const sparkBodies = { pegs: PEG_POSITIONS, pegRadius: MARBLE_LAYOUT.pegs.radius, bumpers: BUMPERS, rails: RAILS, railContactMarginPx: RAIL_CONTACT_MARGIN_PX };

  // MM-R21 / MM-R22 draw one replay frame: marble transform and layer, plunger, lit bumpers and pegs.
  const applyFrame = (f: ReplayFrame): void => {
    ball.hidden = !f.visible;
    ball.style.transform = marbleTransform(f.marble.x, f.marble.y, MARBLE_RADIUS);
    ball.classList.toggle('is-below', !f.aboveFrame);
    if (f.springCompressed !== plungerCompressed) placePlunger(f.springCompressed);
    bumperImgs.forEach((img, i) => {
      const [normal, hit] = bumperAssets(BUMPERS[i]?.kind ?? 'mango');
      setSrc(img, f.litBumpers.includes(i) ? hit : normal);
    });
    pegImgs.forEach((img, i) => setSrc(img, f.litPegs.includes(i) ? 'pegLit' : 'peg'));
  };

  // MM-R20 / MM-R21 the reward, lit pocket, coin chip, result text and reaction show when the marble lands.
  const land = (shot: OkShot): void => {
    if (flight?.raf != null) clock.cancelRaf(flight.raf);
    flight = null;
    delete push.dataset.flight;
    BUMPERS.forEach((b, i) => { const img = bumperImgs[i]; if (img) setSrc(img, bumperAssets(b.kind)[0]); });
    for (const img of pegImgs) setSrc(img, 'peg');
    hideSparks(); // MM-R42
    placePlunger(false);
    model = session.marbleModel();
    if (landingTimer !== null) clock.clearTimeout(landingTimer);
    for (const pocket of pockets) pocket.classList.remove('is-lit');
    pockets[shot.slot]?.classList.add('is-lit');
    landingTimer = clock.setTimeout(() => {
      landingTimer = null;
      settling = false;
      for (const pocket of pockets) pocket.classList.remove('is-lit');
      updatePush(); // NAV-R10 the dock returns once the landing light is out
    }, cfg.landingLightMs);
    const reward = shot.reward;
    // MM-R40 a Mystery result is announced only when the reveal closes, so a screen reader does not spoil it.
    resultText = reward.kind === 'skin'
      ? t('marble.result.skin', { name: t(`skin.${reward.skinId}.name`) })
      : t(reward.kind === 'duplicate' ? 'marble.result.duplicate' : 'marble.result.coins', { n: reward.amount });
    if (reward.kind === 'coins') { result.classList.remove('d4-sr-only'); result.textContent = resultText; }
    if (reward.kind === 'coins') {
      synth.play('marbleWin');
      coins.set(model.coins, clock);
      playBurst(shot.slot);
      react(shotReaction(reward, model.marbles));
      updatePush();
      scheduleRepeat(lastReduced ? cfg.autoFireGapReducedMs : cfg.autoFireGapMs); // MM-R45
      return;
    }
    openRevealFor(shot); // MM-R40 / MM-R41 a Mystery result waits for the card
  };

  // MM-R40 / MM-R41 the committed Mystery result as a modal; auto-fire stops; coins / burst wait for a duplicate's close.
  const openRevealFor = (shot: OkShot): void => {
    gesture.cancel(); stopAuto();
    if (oddsBackdrop) closeOdds();
    const r = shot.reward;
    if (r.kind === 'coins') return;
    const shown = r.kind === 'skin' ? r.skinId : duplicateShowcase(shot.state.ownedSkins, r.rarity, balance.skins, shot.seed);
    const skinId = shown && isSkinId(shown) ? shown : null;
    const card: RevealCard = r.kind === 'skin' && skinId ? { kind: 'skin', skinId, rarity: r.rarity }
      : { kind: 'duplicate', skinId, rarity: r.rarity, amount: r.kind === 'duplicate' ? r.amount : 0 };
    top.inert = true; stage.inert = true;
    screen.classList.add('is-revealing'); // MM-R62 the coin counter stays readable above the reveal scrim
    const shownCoins = Number(coins.el.querySelector('.d4-num')?.textContent ?? model.coins); // MM-R64 the counter holds its old value until the coins land (MM-R41 / MM-R43)
    const kOf = (): number => (screen.offsetWidth > 0 ? screen.getBoundingClientRect().width / screen.offsetWidth : 1); // the UI host scales the stage: on-screen px -> layout px
    const rel = (n: HTMLElement): { x: number; y: number } | null => { // a point in screen pixels (the reveal covers the screen); null without layout
      const r = n.getBoundingClientRect(), b = screen.getBoundingClientRect(), k = kOf();
      return r.width > 0 ? { x: (r.left - b.left + r.width / 2) / k, y: (r.top - b.top + r.height / 2) / k } : null;
    };
    bridge.metaHero?.setContext?.('reveal'); // SKA-R2 / SKA-R14 poke and denied ignored; no rig swap mid-reveal
    reveal = openReveal({
      host: screen, card, reduced: reduced(), clock, t, splitMs: cfg.revealSplitMs, haloSpinMs: cfg.haloSpinMs,
      eggTapShakeMs: cfg.eggTapShakeMs, boomMs: cfg.boomMs, eggIdleBobMs: cfg.eggIdleBobMs, eggTaps: cfg.eggTaps,
      fx: cfg, onCue: cue => synth.play(cue),
      tune: ctx.bridge.balance!.ui.skinReveal, onSound: (cue, id) => synth.play(cue, cue === 'skinGet' ? card.rarity : id), // META3-R46 / R52, SKV-R4 one sting per tier
      live: bridge.metaHero && { port: bridge.metaHero, restore: () => { const id = session.marbleModel().equipped; bridge.metaHero?.setSlot({ skin: isSkinId(id) ? id : 'snake', readRect: slotRect }); } }, // META3-R48
      origin: () => { const p = pockets[shot.slot]; return p ? rel(p) : null; }, // MM-R62
      coinTarget: () => rel(coins.el), // MM-R64
      hudBottom: () => { const r = coins.el.getBoundingClientRect(), b = screen.getBoundingClientRect(); return r.height > 0 ? (r.bottom - b.top) / kOf() : null; },
      onPop: () => { if (card.kind !== 'skin') synth.play('marbleWin'); }, // META3-R52 a new skin's sting is the reveal's skinGet
      onCoins: (fraction, snap) => {
        const shownNow = Number(coins.el.querySelector('.d4-num')?.textContent ?? shownCoins); // the count-up starts from what the counter shows now, never from the previous target // MM-R64 per landing the counter ticks up and pulses; the final value snaps
        const base = card.kind === 'duplicate' ? shownCoins : model.coins;
        const target = snap ? session.marbleModel().coins : Math.min(session.marbleModel().coins, base + Math.round((card.kind === 'duplicate' ? card.amount : 0) * fraction));
        if (snap) coins.snap(target); else { coins.snap(shownNow); coins.set(target, clock); }
        if (!snap) { coins.el.classList.remove('is-pulse'); void coins.el.offsetWidth; coins.el.classList.add('is-pulse'); }
      },
      onEquip: () => {
        if (card.kind !== 'skin' || !session.equipSkin(card.skinId)) return;
        setActiveSkin(card.skinId);
        hero.setSkin(card.skinId); // META3-R48 the live slot follows on close (the reveal holds it until then)
        synth.play('uiTap');
      },
      onClose: () => {
        bridge.metaHero?.setContext?.('menu');
        reveal = null;
        result.textContent = resultText;
        result.classList.toggle('d4-sr-only', card.kind === 'duplicate'); // the coin flight and +N already tell a duplicate: keep the line for screen readers only
        top.inert = false; stage.inert = false;
        screen.classList.remove('is-revealing'); coins.el.classList.remove('is-pulse');
        if (card.kind === 'duplicate') coins.set(session.marbleModel().coins, clock); // the coin flight replaced the pocket burst; the counter still ends at the paid total (MM-R41)
        model = session.marbleModel();
        updatePush();
        push.focus({ preventScroll: true, focusVisible: false } as FocusOptions); // no keyboard ring on PUSH after a pointer close
      },
    });
    updatePush();
  };

  // MM-R21 / MM-R27 one rAF loop: frame, launch cue, hit cues, landing.
  const tick = (): void => {
    const f = flight;
    if (!f || disposed) return;
    const now = clock.now();
    const elapsed = now - f.start;
    if (f.prev < timing.springMs && timing.springMs <= elapsed) synth.play('marbleLaunch');
    for (const hit of hitsBetween(f.plan, f.sim.hits, f.prev, elapsed, timing)) {
      const p = hitContactPoint(hit, f.sim.frames, sparkBodies); // MM-R42
      if (p) spawnSpark(p, f.plan.boardStartMs + hit.frame * timing.timestepMs);
      if (hit.kind === 'bumper') synth.play('marbleBumper'); // MM-R51 rails tick like pegs
      else if (now - f.lastPeg >= cfg.pegTickGapMs) { synth.play('marblePeg'); f.lastPeg = now; }
    }
    f.prev = elapsed;
    applyFrame(replayAt(f.plan, f.sim, timing, geo, elapsed));
    drawSparks(elapsed);
    if (elapsed >= f.plan.durationMs) land(f.shot);
    else f.raf = clock.raf(tick);
  };

  // MM-R26 a hidden tab pauses the loop; coming back finishes the shot at once.
  const doc = root.ownerDocument;
  const onVisibility = (): void => {
    if (doc.visibilityState === 'hidden') { gesture.cancel(); stopAuto(); }
    if (doc.visibilityState === 'visible') reveal?.snapOpen();
    if (!flight) return;
    if (doc.visibilityState === 'hidden') {
      if (flight.raf !== null) clock.cancelRaf(flight.raf);
      flight.raf = null;
    } else {
      // MM-R26 the finish snaps to the final frame on purpose, without hit sounds.
      applyFrame(replayAt(flight.plan, flight.sim, timing, geo, flight.plan.durationMs));
      land(flight.shot); // a Mystery won while hidden gets its normal wobble + pop now that the player is watching
    }
  };
  doc.addEventListener('visibilitychange', onVisibility);
  const win = doc.defaultView;
  const onBlur = (): void => { gesture.cancel(); stopAuto(); };
  win?.addEventListener('blur', onBlur);

  // MM-R47 the one place the screen asks for a trajectory (synchronous until the Redmi 12 gate says otherwise).
  const solveShot = (shot: OkShot): ShotResult | null => {
    try {
      return shot.slot >= 0 && shot.slot < MARBLE_LAYOUT.slots.count ? simulateShot(shot.slot as PrizeSlot, launchSeed(shot.slot, shot.seed)) : null;
    } catch { return null; }
  };

  // MM-R44 one shot per activation (tap, hold start, or auto-fire repeat).
  const fire = (): void => {
    if (disposed || oddsBackdrop || flight || reveal) return; // MM-R25 one marble in flight at a time; MM-R40 none under a reveal
    synth.play('uiTap');
    model = session.marbleModel();
    if (pushState(model, false) === 'disabled') {
      updatePush();
      deny();
      return;
    }
    const shot = session.shoot();
    model = session.marbleModel();
    updatePush();
    if (!shot.ok) { deny(); return; }
    // SKA-R14 outcome-first: the won skin is known at commit, so its rig starts loading now (the static head stays if it is late).
    if (shot.reward.kind === 'skin') bridge.metaHero?.load?.(shot.reward.skinId);
    forceBox.force = null; // MM-R54 a paid shot spends the force
    clearBurst();
    ripple();
    if (toastTimer !== null) clock.clearTimeout(toastTimer);
    toastTimer = null;
    toast.textContent = '';
    if (landingTimer !== null) clock.clearTimeout(landingTimer);
    landingTimer = null;
    settling = false;
    for (const pocket of pockets) pocket.classList.remove('is-lit');
    result.textContent = '';
    result.classList.remove('d4-sr-only'); // a later result line is visible again after a duplicate's screen-reader-only one
    // MM-R20 replay the rolled slot with its seed; with no trajectory the landing shows at once.
    const reducedShot = reduced(); // MM-R45 Reduce Motion: no flight, no simulation, landing at once
    lastReduced = reducedShot;
    const sim = reducedShot ? null : solveShot(shot);
    if (!sim?.ok) { ball.hidden = true; settling = true; land(shot); return; } // NAV-R10 no flight: the dock stays hidden through the landing light
    push.dataset.flight = 'true';
    const plan = planReplay(sim, timing, geo); // MM-R22 once per shot: bent lane, speed profile and totals
    flight = { sim, plan, shot, start: clock.now(), prev: -1, raf: null, lastPeg: -Infinity };
    updatePush();
    applyFrame(replayAt(plan, sim, timing, geo, 0));
    flight.raf = clock.raf(tick);
  };
  const gesture = attachPushGesture(push, { clock, holdMs: cfg.holdMs, onTap: fire, onHold: fire, onRelease: stopAuto });

  const closeOdds = (): void => {
    oddsBackdrop?.remove();
    oddsBackdrop = null;
    updatePush(); // NAV-R10 busy = shot || sheet
    modalOpener.focus();
  };
  // MM-R54 debug sheet: shares the odds sheet's modal slot, so it blocks PUSH and excludes the odds sheet and the reveal.
  const refreshAfterReset = (): void => {
    model = session.marbleModel();
    const next: SkinId = isSkinId(model.equipped) ? model.equipped : 'snake';
    setActiveSkin(next);
    hero.setSkin(next);
    bridge.metaHero?.setSlot({ skin: next, readRect: slotRect });
    updatePush();
    coins.set(model.coins, clock);
    react('poke');
  };
  info.addEventListener('click', () => {
    if (disposed || oddsBackdrop || reveal) return;
    gesture.cancel(); stopAuto();
    synth.play('uiTap');
    modalOpener = info;
    const m = session.marbleModel();
    const overlay = scrim('is-frost');
    overlay.classList.add('mm-odds');
    const card = sheet('marble-odds-sheet');
    card.classList.add('d4-mystic-sheet');
    card.setAttribute('aria-label', t('marble.odds.title'));
    const title = el('h2');
    title.textContent = t('marble.odds.title');
    card.appendChild(title);
    for (const row of oddsSheetRows(m)) {
      const line = el('div', 'mm-odds-row', { 'data-qa': `marble-odds-row-${row.slot}` });
      const label = el('span');
      label.textContent = row.kind === 'coins' ? t('marble.odds.coins', { n: row.amount }) : t('marble.odds.mystery');
      const percent = el('span', 'd4-num');
      percent.textContent = row.percent;
      line.append(label, percent);
      card.appendChild(line);
    }
    const rarity = el('p');
    rarity.textContent = t('marble.odds.rarity', {
      common: fmtPercent(m.rarityOdds.common).replace('%', ''), rare: fmtPercent(m.rarityOdds.rare).replace('%', ''),
    });
    const pity = el('p');
    pity.textContent = t('marble.odds.pity', { n: m.pityLimit });
    const close = el('button', 'd4-btn d4-btn--green', { type: 'button', 'data-qa': 'marble-odds-close' });
    close.textContent = t('marble.odds.close');
    close.addEventListener('click', () => { synth.play('uiTap'); closeOdds(); });
    card.append(rarity, pity, close);
    overlay.appendChild(card);
    overlay.addEventListener('click', e => { if (e.target === overlay) closeOdds(); });
    overlay.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); closeOdds(); }
      if (e.key === 'Tab') { e.preventDefault(); close.focus(); }
    });
    oddsBackdrop = overlay;
    screen.appendChild(overlay);
    updatePush(); // NAV-R10 the dock hides while the sheet is open
    close.focus();
  });

  return () => {
    if (disposed) return;
    disposed = true;
    if (ctx.debug) session.debugForceNext(null); // MM-R54 a force never outlives the screen that shows it
    stopAuto();
    gesture.dispose();
    win?.removeEventListener('blur', onBlur);
    if (artTimer !== null) clock.clearTimeout(artTimer);
    doc.removeEventListener('visibilitychange', onVisibility);
    if (flight?.raf != null) clock.cancelRaf(flight.raf);
    flight = null;
    if (landingTimer !== null) clock.clearTimeout(landingTimer);
    if (toastTimer !== null) clock.clearTimeout(toastTimer);
    if (bounceTimer !== null) clock.clearTimeout(bounceTimer);
    for (const id of rippleTimers) clock.clearTimeout(id);
    rippleTimers.clear();
    clearBurst();
    coins.cancel();
    disposeBackdrop();
    hero.destroy();
    bridge.metaHero?.setContext?.('menu');
    bridge.metaHero?.setSlot(null);
    oddsBackdrop?.remove();
    oddsBackdrop = null;
    reveal?.dispose();
    reveal = null;
    top.inert = false; stage.inert = false;
    screen.remove();
  };
};
