// MM-R1..R8 static marble screen: cabinet art, single shots, odds and equipped mascot. No Phaser.
import { isSkinId, type SkinId } from '../../art/skins';
import type { SessionShot } from '../../../session';
import { fmtPercent, marbleTransform, oddsSheetRows, pushState, shotReaction, toPct, type MascotReaction } from '../../flow/marbleView';
import { marbleAsset } from '../../marble/marbleAssets';
import {
  BUMPERS, CANVAS_SIZE, LANE_CENTRELINE, LANE_HIDDEN_FROM, MARBLE_LAYOUT, MARBLE_RADIUS, PEG_POSITIONS, PLUNGER, POCKET_RECTS,
  POCKET_REST_MARGIN, POCKET_TOP_Y, PUSH_CRADLE, WINDOW_OUTLINE,
} from '../../marble/marbleLayout';
import { simulateShot, type PrizeSlot, type ShotResult } from '../../marble/marbleSim';
import { hitsBetween, replayAt, replayDuration, type ReplayFrame, type ReplayGeometry, type ReplayTiming } from '../../marble/replayModel';
import { systemClock } from '../clock';
import { createHeroStage } from '../heroStage';
import { icon } from '../icons';
import { mountMysticBackdrop } from '../mysticBackdrop';
import { mysticButtonIcon, mysticPageTitleSvg } from '../mysticIcons';
import { scrim, sheet } from '../overlays/overlayParts';
import type { ScreenRender } from '../uiBridge';
import { coinPill, el, roundIconBtn } from './screenParts';

const { width: W, height: H } = CANVAS_SIZE;

const place = (node: HTMLElement, x: number, y: number, w: number, h: number): HTMLElement => {
  Object.assign(node.style, { left: toPct(x, W), top: toPct(y, H), width: toPct(w, W), height: toPct(h, H) });
  return node;
};

const image = (asset: Parameters<typeof marbleAsset>[0], cls: string): HTMLImageElement =>
  el('img', cls, { src: marbleAsset(asset), alt: '', draggable: 'false' });

type OkShot = Extract<SessionShot, { ok: true }>;
interface Flight { sim: ShotResult; shot: OkShot; start: number; prev: number; raf: number | null; lastPeg: number }

// MM-R2..R8 / MM-R13 the shot is saved at the tap; MM-R20..R27 replay it before the reward shows. Auto-fire belongs to S4.
export const marbleScreen: ScreenRender = (root, ctx) => {
  const { bridge } = ctx;
  const { session, synth, t, balance } = bridge;
  if (!balance) throw new Error('Marble screen requires balance');
  const cfg = balance.ui.marble;
  const clock = ctx.clock ?? systemClock;
  let model = session.marbleModel();
  let disposed = false;
  let landingTimer: number | null = null;
  let toastTimer: number | null = null;
  let oddsBackdrop: HTMLElement | null = null;
  let flight: Flight | null = null;

  const screen = el('div', 'd4-screen mm-screen d4-backdrop-pattern');
  screen.style.setProperty('--mm-min-tap', `${cfg.minTapPx}px`);
  screen.style.setProperty('--mm-canvas-width', String(W));
  screen.style.setProperty('--mm-canvas-height', String(H));
  const top = el('header', 'mm-top');
  const back = roundIconBtn('back', 'marble-back', t('marble.back'), () => {
    synth.play('uiTap');
    bridge.goHome();
  });
  back.innerHTML = mysticButtonIcon('back');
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
  top.append(back, title, info, currencies);
  // MM-R13 debug-only marble grant until MEC-009 pays marbles (S5).
  if (ctx.debug) {
    const grant = el('button', 'd4-btn d4-btn--gold d4-debug-pill', {
      type: 'button', 'data-qa': 'marble-debug-marbles', 'aria-label': 'Add debug marbles',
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
  machine.appendChild(frameImg);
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

  const push = el('button', 'mm-layer mm-push', { type: 'button', 'data-qa': 'marble-push', 'aria-label': t('marble.push') });
  const pushImage = image('push', 'mm-push-image');
  const pushLabel = el('span', 'mm-push-label', { 'aria-hidden': 'true' });
  pushLabel.textContent = t('marble.push');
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
  // MM-R5 the live Rigby2D rig is drawn on the canvas under the DOM, so its slot sits in the band below
  // the cabinet (never under it); the portrait is the fallback when the rig is not live.
  bridge.metaHero?.setSlot({ skin, readRect: () => slot.getBoundingClientRect() });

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
    const state = flight ? 'pressed' : pushState(model, pressed);
    push.dataset.state = state;
    push.setAttribute('aria-disabled', String(state === 'disabled' || flight !== null));
    pushImage.src = marbleAsset(state === 'pressed' ? 'pushPressed' : 'push');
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

  push.addEventListener('pointerdown', () => updatePush(true));
  for (const event of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) {
    push.addEventListener(event, () => updatePush());
  }
  const timing: ReplayTiming = {
    springMs: cfg.springMs, laneStartMs: cfg.laneStartMs, laneRunMs: cfg.laneRunMs,
    hitFlashMs: cfg.hitFlashMs, timestepMs: MARBLE_LAYOUT.simulation.timestepMs, settleMs: cfg.settleMs,
  };
  const geo: ReplayGeometry = { lane: LANE_CENTRELINE, laneHiddenFrom: LANE_HIDDEN_FROM, pocketTopY: POCKET_TOP_Y, pressDip: PLUNGER.pressDip,
    pockets: POCKET_RECTS, pocketRestMargin: POCKET_REST_MARGIN, marbleRadius: MARBLE_RADIUS,
  };

  // MM-R21 / MM-R22 draw one replay frame: marble transform and layer, plunger, lit bumpers and pegs.
  const applyFrame = (f: ReplayFrame): void => {
    ball.hidden = false;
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
    placePlunger(false);
    model = session.marbleModel();
    updatePush();
    synth.play('marbleWin');
    if (landingTimer !== null) clock.clearTimeout(landingTimer);
    for (const pocket of pockets) pocket.classList.remove('is-lit');
    pockets[shot.slot]?.classList.add('is-lit');
    landingTimer = clock.setTimeout(() => {
      landingTimer = null;
      for (const pocket of pockets) pocket.classList.remove('is-lit');
    }, cfg.landingLightMs);
    coins.set(model.coins, clock);
    const reward = shot.reward;
    result.textContent = reward.kind === 'skin'
      ? t('marble.result.skin', { name: t(`skin.${reward.skinId}.name`) })
      : t(reward.kind === 'duplicate' ? 'marble.result.duplicate' : 'marble.result.coins', { n: reward.amount });
    react(shotReaction(reward, model.marbles));
  };

  // MM-R21 / MM-R27 one rAF loop: frame, launch cue, hit cues, landing.
  const tick = (): void => {
    const f = flight;
    if (!f || disposed) return;
    const now = clock.now();
    const elapsed = now - f.start;
    if (f.prev < timing.springMs && timing.springMs <= elapsed) synth.play('marbleLaunch');
    for (const hit of hitsBetween(f.sim.hits, f.prev, elapsed, timing)) {
      if (hit.kind === 'bumper') synth.play('marbleBumper');
      else if (now - f.lastPeg >= cfg.pegTickGapMs) { synth.play('marblePeg'); f.lastPeg = now; }
    }
    f.prev = elapsed;
    applyFrame(replayAt(f.sim, timing, geo, elapsed));
    if (elapsed >= replayDuration(f.sim, timing, geo)) land(f.shot);
    else f.raf = clock.raf(tick);
  };

  // MM-R26 a hidden tab pauses the loop; coming back finishes the shot at once.
  const doc = root.ownerDocument;
  const onVisibility = (): void => {
    if (!flight) return;
    if (doc.visibilityState === 'hidden') {
      if (flight.raf !== null) clock.cancelRaf(flight.raf);
      flight.raf = null;
    } else {
      // MM-R26 the finish snaps to the final frame on purpose, without hit sounds.
      applyFrame(replayAt(flight.sim, timing, geo, replayDuration(flight.sim, timing, geo)));
      land(flight.shot);
    }
  };
  doc.addEventListener('visibilitychange', onVisibility);

  push.addEventListener('click', () => {
    if (disposed || oddsBackdrop || flight) return; // MM-R25 one marble in flight at a time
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
    if (toastTimer !== null) clock.clearTimeout(toastTimer);
    toastTimer = null;
    toast.textContent = '';
    if (landingTimer !== null) clock.clearTimeout(landingTimer);
    landingTimer = null;
    for (const pocket of pockets) pocket.classList.remove('is-lit');
    result.textContent = '';
    // MM-R20 replay the rolled slot with its seed; with no trajectory the landing shows at once.
    let sim: ShotResult | null = null;
    try {
      if (shot.slot >= 0 && shot.slot < MARBLE_LAYOUT.slots.count) sim = simulateShot(shot.slot as PrizeSlot, shot.seed);
    } catch { sim = null; }
    if (!sim?.ok) { ball.hidden = true; land(shot); return; }
    push.dataset.flight = 'true';
    flight = { sim, shot, start: clock.now(), prev: -1, raf: null, lastPeg: -Infinity };
    updatePush();
    applyFrame(replayAt(sim, timing, geo, 0));
    flight.raf = clock.raf(tick);
  });

  const closeOdds = (): void => {
    oddsBackdrop?.remove();
    oddsBackdrop = null;
    info.focus();
  };
  info.addEventListener('click', () => {
    if (disposed || oddsBackdrop) return;
    synth.play('uiTap');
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
    close.focus();
  });

  return () => {
    if (disposed) return;
    disposed = true;
    if (artTimer !== null) clock.clearTimeout(artTimer);
    doc.removeEventListener('visibilitychange', onVisibility);
    if (flight?.raf != null) clock.cancelRaf(flight.raf);
    flight = null;
    if (landingTimer !== null) clock.clearTimeout(landingTimer);
    if (toastTimer !== null) clock.clearTimeout(toastTimer);
    coins.cancel();
    disposeBackdrop();
    hero.destroy();
    bridge.metaHero?.setSlot(null);
    oddsBackdrop?.remove();
    oddsBackdrop = null;
    screen.remove();
  };
};
