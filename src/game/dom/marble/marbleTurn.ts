// MM-R2..R8 / MM-R13 / MM-R70..R78 the turns at the machine: what a press does, what a landing does, how a series ends.
// The order of the calls to sound, mascot, dock and counters is part of the contract (tests/game/dom/marbleContract.test.ts).
import { pushState, shotReaction, wonSkin, type OkShot } from '../../flow/marbleView';
import type { MotionClock } from '../clock';
import type { UiBridge } from '../uiBridge';
import type { CabinetView } from './cabinetView';
import type { Controls, ModelView } from './controls';
import type { DialogSlot } from './dialogSlot';
import type { EggQueue } from './eggQueue';
import type { LandingEffects } from './landingEffects';
import type { MarbleCfg } from './marbleDom';
import type { Mascot } from './mascot';
import type { PocketAnswers } from './pocketAnswers';
import type { PushButton } from './pushButton';
import type { SeriesModel } from './seriesModel';
import type { SeriesTotal } from './seriesTotal';
import type { ShotPlayer } from './shotPlayer';
import type { StatusLines } from './statusLines';
import type { TopBar } from './topBar';

export interface TurnParts {
  bridge: UiBridge;
  cfg: MarbleCfg;
  clock: MotionClock;
  model: ModelView;
  series: SeriesModel;
  controls: Controls;
  player: ShotPlayer;
  cabinet: CabinetView;
  effects: LandingEffects;
  pockets: PocketAnswers;
  push: PushButton;
  status: StatusLines;
  total: SeriesTotal;
  topBar: TopBar;
  mascot: Mascot;
  eggs: EggQueue;
  dialogs: DialogSlot;
  reduced(): boolean;
}

export interface MarbleTurn {
  /** `repeat`: a step of the held stream (AUD-R18). */
  fire(repeat: boolean): void;
  land(shot: OkShot): void;
  /** MM-R40 / MM-R41 auto-fire stops and an open dialog closes before an egg takes the screen. */
  eggOpening(shot: OkShot): void;
  eggOpened(shot: OkShot): void;
  eggsDone(shot: OkShot): void;
  dispose(): void;
}

// MM-R40 a Mystery result is announced only when the reveal closes, so a screen reader does not spoil it.
function resultText(shot: OkShot, t: UiBridge['t']): string {
  if (shot.pocket === 'coins') return t('marble.result.coins', { n: shot.amount });
  const { prize } = shot.egg, skin = wonSkin(prize);
  if (skin !== null) return t('marble.result.skin', { name: t(`skin.${skin}.name`) });
  if (prize.kind === 'shards') {
    const { skinId, from, to, need } = prize.gain;
    return t('marble.result.shards', { name: t(`skin.${skinId}.name`), n: to - from, have: to, need });
  }
  return prize.kind === 'wild' ? t('marble.result.wild', { n: prize.amount })
    : t('marble.result.coins', { n: prize.kind === 'coins' ? prize.amount : 0 });
}

// MM-R75 what a screen reader is told at the end: one marble its reward, a series its total.
function showSeries({ series, status, bridge }: TurnParts): void {
  const { last, best, count, coins } = series;
  if (!last || !best) return;
  if (count === 1) status.showResult(resultText(last, bridge.t));
  else status.showResult(coins > 0 ? bridge.t('marble.result.coins', { n: coins }) : resultText(best, bridge.t));
}

export function createMarbleTurn(p: TurnParts): MarbleTurn {
  const { bridge, cfg, clock, model, series, controls, player, effects, pockets, push, status, eggs, dialogs, mascot } = p;
  const { session, synth } = bridge;
  const total = p.total;
  let disposed = false;
  let lastReduced = false; // MM-R45 whether the last accepted shot was fired under Reduce Motion
  const lastSoundMs = { marbleWin: -Infinity, marbleEgg: -Infinity };

  // MM-R74 the counter shows what the player has seen land.
  const showCoins = (): void => {
    p.topBar.coins.set(Math.max(0, model.now.coins - series.owed), clock);
  };
  // MM-R75 / MM-R82 the series is over: one final line, one reaction.
  const endSeries = (): void => {
    if (!series.active || !series.best) return;
    showSeries(p);
    total.finish(series);
    mascot.react(shotReaction(series.best.pocket, model.now.marbles));
    series.close();
  };
  // Without flight a series has no marble in the air to hold it open: it lasts until the last pocket light goes out.
  const lightsOut = (): void => {
    controls.settling = false;
    if (!player.running && !eggs.waiting) endSeries();
    controls.refresh(); // NAV-R10 the dock returns once the landing light is out
  };
  // AUD-R16 a coin and an egg sound different, each with its own limit.
  const landingSound = (cue: keyof typeof lastSoundMs): void => {
    if (clock.now() - lastSoundMs[cue] < cfg.winSoundGapMs) return;
    lastSoundMs[cue] = clock.now();
    synth.play(cue);
  };
  // MM-R20 / MM-R74 each marble gets its own answer when it lands: pocket light, "+N" or the egg, coins, sound.
  const land = (shot: OkShot, order: number): void => {
    if (!player.running) {
      p.cabinet.rest();
      effects.hideSparks(); // MM-R42
    }
    model.read();
    effects.light(shot.slot, lightsOut);
    series.land();
    if (shot.pocket === 'coins') {
      series.seen(shot);
      pockets.plus(shot.slot, shot.amount);
      effects.burst(shot.slot);
      landingSound('marbleWin');
      showCoins();
    } else {
      pockets.wait(shot.slot, { colour: shot.egg.colour, order });
      push.stop(); // MM-R76 firing stops; the egg waits for the marbles still running
      eggs.add(shot, order);
      landingSound('marbleEgg');
    }
    total.update(series); // MM-R81
    if (!player.running) {
      // MM-R76 / MM-R89 the last answers stay readable and the draw of the colour ends (ECO-R21) before the first egg opens
      const leadMs = series.count > 1 ? cfg.eggLeadMs : lastReduced ? 0 : cfg.eggSoloLeadMs;
      if (eggs.waiting) {
        pockets.draw(); // ECO-R21 only now, so several eggs are drawn together
        eggs.begin(Math.max(leadMs, pockets.showMs()));
      } else if (!lastReduced) endSeries(); // MM-R78 without flight the last light ends the series
    }
    controls.refresh();
  };
  const orders = new Map<OkShot, number>();
  const landed = (shot: OkShot): void => {
    const order = orders.get(shot) ?? 0;
    orders.delete(shot);
    land(shot, order);
  };
  const commit = (shot: OkShot): void => {
    // SKA-R14 outcome-first: the won skin is known at commit, so its rig starts loading now (the static head stays if it is late).
    const won = shot.pocket === 'egg' ? wonSkin(shot.egg.prize) : null;
    if (won !== null) bridge.metaHero?.load?.(won);
    if (!series.active) {
      status.clearResult();
      total.clear(); // MM-R84 the next press takes a finished total away
    }
    orders.set(shot, series.accept(shot));
    push.ripple();
    status.clearNotice();
    lastReduced = p.reduced(); // MM-R45 Reduce Motion: no flight, no simulation, landing at once
    // MM-R20 replay the rolled slot with its seed; with no trajectory the landing shows at once.
    if (!lastReduced && player.launch(shot)) {
      controls.refresh();
      return;
    }
    player.hideResting();
    controls.settling = true; // NAV-R10 no flight: the dock stays hidden through the landing light
    landed(shot);
  };
  // MM-R70 one shot per activation (tap, hold start, or a step of the held stream).
  const fire = (repeat: boolean): void => {
    if (disposed || dialogs.isOpen || eggs.waiting) return; // MM-R40 / MM-R76 none under a dialog or while an egg waits
    if (series.full) {
      push.shake(); // MM-R71 costs nothing, no head shake, no notice
      return;
    }
    // AUD-R18 a press without marbles is refused; the steps of a held stream have their launch sound only
    if (pushState(model.read(), false) === 'disabled') {
      synth.play('nope');
      controls.refresh();
      controls.deny();
      return;
    }
    if (!repeat) synth.play('uiTap');
    const shot = session.shoot(); // MM-R13 saved here, before anything is shown
    model.read();
    controls.refresh();
    if (!shot.ok) {
      controls.deny();
      return;
    }
    commit(shot);
  };
  return {
    fire,
    land: landed,
    eggOpening: shot => {
      push.stop();
      if (dialogs.isOpen) dialogs.close();
      pockets.open(shot.slot);
    },
    eggOpened: shot => {
      series.seen(shot);
      total.update(series); // MM-R85
      model.read();
      showCoins(); // MM-R41 the counter ends at what was paid for the eggs opened so far
    },
    // MM-R76 what happens once, after the last egg.
    eggsDone: shot => {
      // a single Mystery marble has had its answer in the reveal
      if (series.count === 1) {
        showSeries(p);
        series.close();
      } else endSeries();
      controls.refresh();
      push.el.focus({ preventScroll: true, focusVisible: false } as FocusOptions); // no keyboard ring on PUSH after a pointer close
    },
    dispose: () => { disposed = true; orders.clear(); },
  };
}
