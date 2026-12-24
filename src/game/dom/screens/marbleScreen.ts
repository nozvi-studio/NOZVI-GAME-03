// MM-R1..R8 static marble screen: cabinet art, single shots, odds and equipped mascot. No Phaser.
// The parts live in ../marble/; this file puts them together and lets them go again.
import { setActiveSkin } from '../../art/skins';
import { pushState } from '../../flow/marbleView';
import { CANVAS_SIZE } from '../../marble/marbleLayout';
import { createCabinetView } from '../marble/cabinetView';
import { createDialogSlot, type DialogSlot } from '../marble/dialogSlot';
import { createLandingEffects } from '../marble/landingEffects';
import { createMarbleBalls } from '../marble/marbleBalls';
import type { MarbleCfg } from '../marble/marbleDom';
import { createControls, type Controls, type ModelView } from '../marble/controls';
import { createMarbleTurn, type MarbleTurn } from '../marble/marbleTurn';
import { createMascot, skinOf } from '../marble/mascot';
import { createMysteryReveal, type MysteryReveal } from '../marble/mysteryReveal';
import { buildOddsSheet } from '../marble/oddsSheet';
import { createPushButton } from '../marble/pushButton';
import { createShotPlayer, MAX_IN_FLIGHT, type ShotPlayer } from '../marble/shotPlayer';
import { createStatusLines } from '../marble/statusLines';
import { createTopBar } from '../marble/topBar';
import { systemClock } from '../clock';
import { mountMysticBackdrop } from '../mysticBackdrop';
import { MODEL_CHANGED } from '../screenEvents';
import type { ScreenRender, UiBridge } from '../uiBridge';
import type { MotionClock } from '../clock';
import { el } from './screenParts';

function screenElement(cfg: MarbleCfg): HTMLElement {
  const screen = el('div', 'd4-screen mm-screen d4-backdrop-pattern');
  screen.style.setProperty('--mm-min-tap', `${cfg.minTapPx}px`);
  screen.style.setProperty('--mm-push-bounce-ms', `${cfg.pushBounceMs}ms`);
  screen.style.setProperty('--mm-canvas-width', String(CANVAS_SIZE.width));
  screen.style.setProperty('--mm-canvas-height', String(CANVAS_SIZE.height));
  return screen;
}

// MM-R26 a hidden tab pauses the loop; coming back finishes the shot at once. Blur and hiding end a hold.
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
  reduced(): boolean;
  /** The parts below are made after the machine; none of these runs while it is being built. */
  turn(): MarbleTurn;
  controls(): Controls;
  dialogs(): DialogSlot;
}

// The cabinet with its marbles, PUSH and effects, the player that runs the shots, and what stands around them.
function machineParts({ bridge, balance, clock, model, screen, reduced, turn, controls, dialogs }: MachineOpts) {
  const { session, synth, t } = bridge;
  const cfg = balance.ui.marble;
  const topBar = createTopBar(t, model.now.coins);
  const cabinet = createCabinetView({ odds: model.now.odds, clock, artWaitMs: cfg.artWaitMs });
  const balls = createMarbleBalls(MAX_IN_FLIGHT);
  for (const ball of balls) cabinet.addBelowStar(ball.el);
  const push = createPushButton({
    label: t('marble.push'), clock, cfg, reduced,
    canSquash: () => !player.full && pushState(model.now, false) !== 'disabled',
    canRepeat: () => !dialogs().isOpen,
    affordable: () => session.marbleModel().marbles >= balance.marbleMachine.shotCost,
    onFire: () => turn().fire(),
    onPressChange: pressed => controls().refresh(pressed),
  });
  cabinet.machine.appendChild(push.el);
  const effects = createLandingEffects({ machine: cabinet.machine, pockets: cabinet.pockets, clock, cfg, reduced });
  const player = createShotPlayer({ clock, cfg, synth, balls, cabinet, effects, onLanded: shot => turn().land(shot) });
  const mascot = createMascot({ screen, skin: skinOf(model.now.equipped), clock, port: bridge.metaHero });
  const status = createStatusLines(clock, cfg);
  return { topBar, cabinet, balls, push, effects, player, mascot, status };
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
function disposeParts(parts: MachineParts, disposeBackdrop: () => void, dialogs: DialogSlot, reveal: MysteryReveal): void {
  const { push, player, status, effects, cabinet, topBar, mascot } = parts;
  push.dispose();
  player.dispose();
  status.dispose();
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
  let current = session.marbleModel();
  const model: ModelView = { get now() { return current; }, read: () => (current = session.marbleModel()) };
  const screen = screenElement(balance.ui.marble);
  const reduced = (): boolean => screen.closest('.reduced-motion') !== null;
  let turn: MarbleTurn;
  let controls: Controls;
  let dialogs: DialogSlot;
  let reveal: MysteryReveal;
  const parts = machineParts({
    bridge, balance, clock, model, screen, reduced, turn: () => turn, controls: () => controls, dialogs: () => dialogs,
  });
  const { topBar, cabinet, balls, push, effects, player, mascot, status } = parts;
  const disposeBackdrop = mountScreen(root, screen, parts);
  mascot.bind(skinOf(model.now.equipped));

  controls = createControls({ bridge, model, player, push, status, topBar, mascot, reveal: () => reveal, dialogs: () => dialogs });
  reveal = createMysteryReveal({
    bridge, cfg: balance.ui.marble, clock, screen, mascot, reduced,
    behind: [topBar.el, cabinet.stage], pockets: cabinet.pockets, coins: topBar.coins,
    onClosed: (resultText, srOnly) => {
      status.showResult(resultText, srOnly);
      model.read();
      controls.refresh();
      push.el.focus({ preventScroll: true, focusVisible: false } as FocusOptions); // no keyboard ring on PUSH after a pointer close
    },
  });
  dialogs = createDialogSlot({
    root, screen, synth: bridge.synth, blocked: () => reveal.isOpen, onOpening: push.stop, onChange: () => controls.refresh(),
  });
  turn = createMarbleTurn({
    bridge, cfg: balance.ui.marble, clock, model, controls, player, balls, cabinet, effects, push, status, topBar, mascot,
    reveal, dialogs, reduced,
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
    if (!player.running) topBar.coins.set(model.now.coins, clock); // a shot in the air still shows the count from before it
    mascot.react('poke');
  };
  root.addEventListener(MODEL_CHANGED, reloadModel);
  const openOdds = (): void => dialogs.open({ opener: topBar.info, build: buildOddsSheet(bridge) });
  topBar.info.addEventListener('click', openOdds);

  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    turn.dispose();
    root.removeEventListener(MODEL_CHANGED, reloadModel);
    topBar.info.removeEventListener('click', openOdds);
    unwatchPage();
    disposeParts(parts, disposeBackdrop, dialogs, reveal);
    screen.remove();
  };
};
