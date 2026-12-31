// MM-R1..R8 / MM-R70..R79 marble screen: cabinet art, up to ten marbles at once, odds and equipped mascot. No Phaser.
// The parts live in ../marble/; this file puts them together and lets them go again.
import { setActiveSkin } from '../../art/skins';
import { eggColours } from '../../flow/marbleView';
import { CANVAS_SIZE } from '../../marble/marbleLayout';
import { createCabinetView } from '../marble/cabinetView';
import { createDialogSlot, type DialogSlot } from '../marble/dialogSlot';
import { createEggQueue, type EggQueue } from '../marble/eggQueue';
import { createLandingEffects } from '../marble/landingEffects';
import { createMarbleBalls } from '../marble/marbleBalls';
import type { MarbleCfg } from '../marble/marbleDom';
import { createControls, type Controls, type ModelView } from '../marble/controls';
import { createMarbleTurn, type MarbleTurn } from '../marble/marbleTurn';
import { createMascot, skinOf } from '../marble/mascot';
import { createMysteryReveal, type MysteryReveal } from '../marble/mysteryReveal';
import { buildOddsSheet } from '../marble/oddsSheet';
import { createPocketAnswers } from '../marble/pocketAnswers';
import { createPushButton } from '../marble/pushButton';
import { createRunningBar } from '../marble/runningBar';
import { createSeriesModel, type SeriesModel } from '../marble/seriesModel';
import { createSeriesTotal } from '../marble/seriesTotal';
import { createShotPlayer, type ShotPlayer } from '../marble/shotPlayer';
import { createStatusLines } from '../marble/statusLines';
import { createTopBar } from '../marble/topBar';
import { systemClock } from '../clock';
import { mountMysticBackdrop } from '../mysticBackdrop';
import { MODEL_CHANGED } from '../screenEvents';
import type { ScreenRender, UiBridge } from '../uiBridge';
import type { MotionClock } from '../clock';
import { mountGuide } from './guideMount';
import { el } from './screenParts';

function screenElement(cfg: MarbleCfg): HTMLElement {
  const screen = el('div', 'd4-screen mm-screen d4-backdrop-pattern');
  screen.style.setProperty('--mm-min-tap', `${cfg.minTapPx}px`);
  screen.style.setProperty('--mm-push-bounce-ms', `${cfg.pushBounceMs}ms`);
  screen.style.setProperty('--mm-canvas-width', String(CANVAS_SIZE.width));
  screen.style.setProperty('--mm-canvas-height', String(CANVAS_SIZE.height));
  return screen;
}

// MM-R26 / MM-R77 a hidden tab pauses the loop; coming back finishes the shots at once. Blur and hiding end a hold.
function watchPage(doc: Document, player: ShotPlayer, stopPush: () => void, snapReveal: () => void): () => void {
  const onVisibility = (): void => {
    const hidden = doc.visibilityState === 'hidden';
    if (hidden) stopPush();
    if (doc.visibilityState === 'visible') snapReveal();
    if (!player.running) return;
    if (hidden) player.pause();
    else player.finishAll(); // a Mystery won while hidden gets its normal wobble + pop now that the player is watching
  };
  doc.addEventListener('visibilitychange', onVisibility);
  const win = doc.defaultView;
  win?.addEventListener('blur', stopPush);
  return () => {
    doc.removeEventListener('visibilitychange', onVisibility);
    win?.removeEventListener('blur', stopPush);
  };
}

interface MachineOpts {
  bridge: UiBridge;
  balance: NonNullable<UiBridge['balance']>;
  clock: MotionClock;
  model: ModelView;
  screen: HTMLElement;
  /** The parts below are made after the machine; none of these runs while it is being built. */
  turn(): MarbleTurn;
  controls(): Controls;
  dialogs(): DialogSlot;
  /** ONB-R18 the guide lets one marble go, held or not. */
  oneOnly(): boolean;
  series: SeriesModel;
}

// The cabinet with its marbles, PUSH and effects, the player that runs the shots, and what stands around them.
function machineParts({ bridge, balance, clock, model, screen, series, turn, controls, dialogs, oneOnly }: MachineOpts) {
  const { session, synth, t } = bridge;
  const cfg = balance.ui.marble;
  const topBar = createTopBar(t, model.now.coins);
  const cabinet = createCabinetView({ odds: model.now.odds, clock, artWaitMs: cfg.artWaitMs });
  const balls = createMarbleBalls(cfg.maxInFlight, clock, cfg.landSinkMs);
  for (const ball of balls) cabinet.addBelowStar(ball.el);
  const push = createPushButton({
    label: t('marble.push'), clock, cfg,
    canSquash: () => button.getAttribute('aria-disabled') !== 'true',
    canRepeat: () => !dialogs().isOpen && !oneOnly(),
    atLimit: () => series.full,
    affordable: () => session.marbleModel().marbles >= balance.marbleMachine.shotCost,
    onFire: repeat => turn().fire(repeat),
    onPressChange: pressed => controls().refresh(pressed),
  });
  const button = push.el;
  cabinet.machine.append(push.el);
  const pockets = createPocketAnswers({ machine: cabinet.machine, pockets: cabinet.pockets, clock, cfg, t, colours: () => eggColours(model.now) });
  const effects = createLandingEffects({ machine: cabinet.machine, pockets: cabinet.pockets, clock, cfg });
  const player = createShotPlayer({ clock, cfg, synth, balls, cabinet, effects, onLanded: shot => turn().land(shot) });
  const mascot = createMascot({ screen, skin: skinOf(model.now.equipped), clock, port: bridge.metaHero });
  // NAV-R3 while the dock is up its coin pill stands where the screen's counter was
  const counters = (): HTMLElement[] => {
    const pill = screen.ownerDocument.querySelector<HTMLElement>('[data-qa="nav-coins"]')?.parentElement;
    return pill ? [topBar.coins.el, pill] : [topBar.coins.el];
  };
  const total = createSeriesTotal({
    screen, counters, clock, cfg, t,
    onOpen: () => synth.play('marbleBanner'), onTotal: () => synth.play('marbleTotal'), onArriving: () => synth.play('marbleCoinsIn'),
    onShown: on => bar.totalShown(on), onBanner: () => controls().refresh(),
  });
  const bar = createRunningBar(total.el);
  const status = createStatusLines(clock, cfg, total.setAside);
  status.el.prepend(bar.el); // MM-R88 in the band under the cabinet
  return { topBar, cabinet, push, pockets, effects, player, mascot, status, total };
}

type MachineParts = ReturnType<typeof machineParts>;

function mountScreen(root: HTMLElement, screen: HTMLElement, { topBar, cabinet, mascot, status }: MachineParts): () => void {
  // MM-R5 (owner 2026-12-11) a big mascot at the bottom-right of the band under the cabinet, over the backdrop sparkle.
  cabinet.stage.append(status.el, mascot.el);
  screen.append(topBar.el, cabinet.stage);
  const disposeBackdrop = mountMysticBackdrop(screen);
  root.appendChild(screen);
  return disposeBackdrop;
}

// Every part lets go of its timers and listeners; the reveal goes last, after the mascot slot (META3-R48).
function disposeParts(
  parts: MachineParts, disposeBackdrop: () => void, dialogs: DialogSlot, eggs: EggQueue, reveal: MysteryReveal,
): void {
  const { push, pockets, player, status, total, effects, cabinet, topBar, mascot } = parts;
  eggs.dispose();
  pockets.dispose();
  push.dispose();
  player.dispose();
  status.dispose();
  total.dispose();
  effects.dispose();
  cabinet.dispose();
  topBar.coins.cancel();
  disposeBackdrop();
  mascot.destroy();
  dialogs.dispose();
  reveal.dispose();
}

export const marbleScreen: ScreenRender = (root, ctx) => {
  const { bridge } = ctx;
  const { session, balance } = bridge;
  if (!balance) throw new Error('Marble screen requires balance');
  const clock = ctx.clock ?? systemClock;
  const cfg = balance.ui.marble;
  let current = session.marbleModel();
  const model: ModelView = { get now() { return current; }, read: () => (current = session.marbleModel()) };
  const screen = screenElement(cfg);
  const series = createSeriesModel(cfg.maxInFlight);
  let turn: MarbleTurn;
  let controls: Controls;
  let dialogs: DialogSlot;
  let eggs: EggQueue;
  const guide = mountGuide('marble', root, ctx);
  const parts = machineParts({
    bridge, balance, clock, model, screen, series, turn: () => turn, controls: () => controls, dialogs: () => dialogs,
    oneOnly: () => guide.on,
  });
  const { topBar, cabinet, push, pockets, effects, player, mascot, status, total } = parts;
  const disposeBackdrop = mountScreen(root, screen, parts);
  mascot.bind(skinOf(model.now.equipped));
  const shownCoins = (): number => Math.max(0, session.marbleModel().coins - series.owed);

  controls = createControls({ bridge, model, player, series, push, total, status, topBar, mascot, eggs: () => eggs, dialogs: () => dialogs });
  const reveal = createMysteryReveal({
    bridge, cfg, clock, screen, mascot, shownCoins,
    behind: [topBar.el, cabinet.stage], pockets: cabinet.pockets, coins: topBar.coins,
  });
  eggs = createEggQueue({
    clock, reveal, onOpening: shot => turn.eggOpening(shot), onOpened: shot => turn.eggOpened(shot), onDone: shot => turn.eggsDone(shot),
  });
  dialogs = createDialogSlot({
    screen, synth: bridge.synth, blocked: () => reveal.isOpen, onOpening: push.stop, onChange: () => controls.refresh(),
  });
  turn = createMarbleTurn({
    bridge, cfg, clock, model, series, controls, player, cabinet, effects, pockets, push, status, total, topBar, mascot, eggs, dialogs,
    onShot: guide.shot, onSeriesOver: () => {
      if (guide.on) push.stop(); // a marble without a trajectory lands under the finger that still holds PUSH
      guide.landed();
    },
  });
  controls.refresh();

  const unwatchPage = watchPage(root.ownerDocument, player, push.stop, reveal.snapOpen);
  // DBG-R3 the save changed outside the screen: take the model and the skin again, keeping what is on screen.
  const reloadModel = (): void => {
    const next = skinOf(model.read().equipped);
    setActiveSkin(next);
    mascot.setPortrait(next);
    mascot.bind(next);
    controls.refresh();
    topBar.coins.set(shownCoins(), clock); // MM-R74 a marble in the air is still not counted
    mascot.react('poke');
  };
  root.addEventListener(MODEL_CHANGED, reloadModel);
  const openOdds = (): void => dialogs.open({ opener: topBar.info, build: buildOddsSheet(bridge) });
  topBar.info.addEventListener('click', openOdds);

  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    guide.dispose();
    turn.dispose();
    root.removeEventListener(MODEL_CHANGED, reloadModel);
    topBar.info.removeEventListener('click', openOdds);
    unwatchPage();
    disposeParts(parts, disposeBackdrop, dialogs, eggs, reveal);
    screen.remove();
  };
};
