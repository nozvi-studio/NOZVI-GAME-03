// MM-R2..R8 / MM-R13 one turn at the machine: what a press does and what a landing does.
// The order of the calls to sound, mascot, dock and counters is part of the contract (tests/game/dom/marbleContract.test.ts).
import type { SessionShot } from '../../../session';
import { pushState, shotReaction } from '../../flow/marbleView';
import type { MotionClock } from '../clock';
import type { UiBridge } from '../uiBridge';
import type { CabinetView } from './cabinetView';
import type { DialogSlot } from './dialogSlot';
import type { Controls, ModelView } from './controls';
import type { LandingEffects } from './landingEffects';
import type { MarbleBall } from './marbleBalls';
import type { MarbleCfg } from './marbleDom';
import type { Mascot } from './mascot';
import type { MysteryReveal } from './mysteryReveal';
import type { PushButton } from './pushButton';
import type { OkShot, ShotPlayer } from './shotPlayer';
import type { StatusLines } from './statusLines';
import type { TopBar } from './topBar';

export interface TurnParts {
  bridge: UiBridge;
  cfg: MarbleCfg;
  clock: MotionClock;
  model: ModelView;
  controls: Controls;
  player: ShotPlayer;
  balls: readonly MarbleBall[];
  cabinet: CabinetView;
  effects: LandingEffects;
  push: PushButton;
  status: StatusLines;
  topBar: TopBar;
  mascot: Mascot;
  reveal: MysteryReveal;
  dialogs: DialogSlot;
  reduced(): boolean;
}

export interface MarbleTurn {
  fire(): void;
  land(shot: OkShot): void;
  dispose(): void;
}

// MM-R40 a Mystery result is announced only when the reveal closes, so a screen reader does not spoil it.
function resultText(reward: OkShot['reward'], t: UiBridge['t']): string {
  return reward.kind === 'skin'
    ? t('marble.result.skin', { name: t(`skin.${reward.skinId}.name`) })
    : t(reward.kind === 'duplicate' ? 'marble.result.duplicate' : 'marble.result.coins', { n: reward.amount });
}

export function createMarbleTurn(p: TurnParts): MarbleTurn {
  const { bridge, cfg, model, controls, player, effects, push, status, reveal, dialogs, mascot } = p;
  const { session, synth, t } = bridge;
  let disposed = false;
  let lastReduced = false; // MM-R45 whether the last accepted shot was fired under Reduce Motion

  // MM-R40 / MM-R41 auto-fire stops and an open dialog closes before the reveal takes the screen.
  const openReveal = (shot: OkShot, text: string): void => {
    push.stop();
    if (dialogs.isOpen) dialogs.close();
    reveal.open(shot, text);
    controls.refresh();
  };
  // MM-R20 / MM-R21 the reward, lit pocket, coin chip, result text and reaction show when the marble lands.
  const land = (shot: OkShot): void => {
    p.cabinet.rest();
    if (!player.running) effects.hideSparks(); // MM-R42
    model.read();
    effects.light(shot.slot, () => {
      controls.settling = false;
      controls.refresh(); // NAV-R10 the dock returns once the landing light is out
    });
    const reward = shot.reward;
    const text = resultText(reward, t);
    if (reward.kind !== 'coins') {
      openReveal(shot, text); // MM-R40 / MM-R41 a Mystery result waits for the card
      return;
    }
    status.showResult(text, false);
    synth.play('marbleWin');
    p.topBar.coins.set(model.now.coins, p.clock);
    effects.burst(shot.slot);
    mascot.react(shotReaction(reward, model.now.marbles));
    controls.refresh();
    push.repeat(lastReduced ? cfg.autoFireGapReducedMs : cfg.autoFireGapMs); // MM-R45
  };
  // What an accepted shot wipes from the one before it.
  const clearLastShot = (): void => {
    effects.clearBurst();
    push.ripple();
    status.clearNotice();
    effects.clearLight();
    controls.settling = false;
    status.clearResult();
  };
  const commit = (shot: Extract<SessionShot, { ok: true }>): void => {
    // SKA-R14 outcome-first: the won skin is known at commit, so its rig starts loading now (the static head stays if it is late).
    if (shot.reward.kind === 'skin') bridge.metaHero?.load?.(shot.reward.skinId);
    clearLastShot();
    lastReduced = p.reduced(); // MM-R45 Reduce Motion: no flight, no simulation, landing at once
    // MM-R20 replay the rolled slot with its seed; with no trajectory the landing shows at once.
    if (!lastReduced && player.launch(shot)) {
      controls.refresh();
      return;
    }
    for (const ball of p.balls) ball.hide();
    controls.settling = true; // NAV-R10 no flight: the dock stays hidden through the landing light
    land(shot);
  };
  // MM-R44 one shot per activation (tap, hold start, or auto-fire repeat).
  const fire = (): void => {
    if (disposed || dialogs.isOpen || player.full || reveal.isOpen) return; // MM-R25 the shot limit; MM-R40 none under a reveal
    synth.play('uiTap');
    if (pushState(model.read(), false) === 'disabled') {
      controls.refresh();
      controls.deny();
      return;
    }
    const shot = session.shoot(); // MM-R13 saved here, before anything is shown
    model.read();
    controls.refresh();
    if (!shot.ok) {
      controls.deny();
      return;
    }
    commit(shot);
  };
  return { fire, land, dispose: () => { disposed = true; } };
}
