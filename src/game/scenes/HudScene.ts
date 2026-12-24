import Phaser from 'phaser';
import type { SimEvent, SimSnapshot } from '../../core';
import type { Session } from '../../session';
import { getAudioEngine } from '../audio/engine';
import { createSynth, type Synth } from '../audio/synth';
import type { GameBalance } from '../config/gameBalance';
import type { UiBridge } from '../dom/uiBridge';
import { homeView } from '../flow/homeModel';
import { flowPause, flowResume, flowTogglePause, type FlowEffect } from '../flow/runFlow';
import { SETTINGS_CLOSED } from '../flow/settingsView';
import { BarFeed } from '../hud/BarFeed';
import { deathCardView } from '../hud/deathCard';
import { DeathHero } from '../hud/DeathHero';
import { DebugButtons } from '../hud/DebugButtons';
import { RunHud } from '../hud/RunHud';
import { RunOverlays } from '../hud/RunOverlays';
import { acceptSkillInput, skillSlotForKey } from '../input/skillKeys';
import { colorOf } from '../juice/colors';
import { landedCells } from '../juice/derived';
import { JuicePlayer, type DeathExit } from '../juice/JuicePlayer';
import { ScreenFx } from '../juice/ScreenFx';
import type { JuiceInput } from '../juice/types';
import { enter, goTo } from '../motion';
import { currentPalette, reduceMotion } from '../render/palette';
import type { GameScene } from './GameScene';
import { bridgeOf } from './phaserPort';

// P3b-2 / D4-P4-R4: wiring only. The parts live in src/game/hud/*; this scene owns their order, events,
// sounds, haptics, flow and session calls.
export class HudScene extends Phaser.Scene {
  private gameScene!: GameScene;
  private session!: Session;
  private balance!: GameBalance;
  private bridge!: UiBridge;
  private synth!: Synth;
  private hud!: RunHud;
  private feed!: BarFeed;
  private overlays!: RunOverlays;
  private deathHero!: DeathHero;
  private juice!: JuicePlayer;
  private haptics = true;
  private leaving = false;
  private lastTime = 0;
  private overTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.gameScene = this.scene.get('Game') as GameScene;
    this.session = this.registry.get('session') as Session;
    this.balance = this.registry.get('balance') as GameBalance;
    const bridge = bridgeOf(this);
    if (!bridge) throw new Error('HudScene needs the UI bridge: main.ts registers it before any scene starts');
    this.bridge = bridge;
    const save = this.session.save();
    this.leaving = false;
    this.lastTime = 0;
    this.feed = new BarFeed(this.balance, () => this.session.save().unlockedCheckpoints, save.bestLevel);
    this.synth = createSynth();
    this.synth.unlock();
    this.input.setGlobalTopOnly(true);
    this.overlays = new RunOverlays(this, bridge.overlays, this.balance);
    this.deathHero = new DeathHero(this, this.balance);
    this.hud = this.createRunHud(save.settings);
    this.listenForDoubleTap();
    this.juice = this.createJuice();
    this.applySettings();
    this.listen();
    this.refresh();
    this.feed.holdRunStart(this.gameScene.snapshot());
    enter(this, [], {}); // MOT-2-R11 camera fade-in, same as Game; also re-arms goTo on this reused scene instance
  }

  private createRunHud(settings: { dpad: boolean; showHints: boolean }): RunHud {
    return new RunHud(this, {
      balance: this.balance,
      settings,
      touch: !!this.sys.game?.device?.input?.touch,
      onPause: () => this.gameScene.apply(flowTogglePause(this.gameScene.flow, this.balance)),
      onSkill: slot => this.useSkill(slot),
      onSkillDenied: slot => this.skillDenied(slot),
      onTurn: (d, slide) => { // MEC-001-R2: a turn during the countdown counts
        this.gameScene.turn(d.x, d.y);
        if (slide) this.buzz(this.balance.juice.haptics.dpadSlideMs); // DPAD-R4 light tick per slide turn
      },
      underOverlays: () => new DebugButtons(this, this.balance, {
        acceptsInput: () => acceptSkillInput(this.gameScene.flow.status),
        level: () => this.gameScene.snapshot()?.level,
        skipTo: level => { this.session.debugSkipTo(level); },
      }),
    });
  }

  private listenForDoubleTap(): void {
    const doubleTap = (side: 0 | 1): void => this.hud.doubleTap(side); // HUD-SKILL-R4
    this.gameScene.events.on('skill-doubletap', doubleTap);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.gameScene.events.off('skill-doubletap', doubleTap));
  }

  /** P3a-R1..R9: sounds, haptics (through the gated buzz), board / screen visuals and the death sequence. */
  private createJuice(): JuicePlayer {
    const { perf, skill } = this.balance.juice;
    return new JuicePlayer({
      balance: this.balance,
      synth: { play: n => this.synth.play(n), buzz: p => this.buzz(p) },
      board: this.gameScene,
      screen: new ScreenFx(this, this.hud.anchors(), id => colorOf(id, currentPalette()), perf, skill.iconRingScale),
      settings: () => {
        const s = this.session.save().settings;
        return { sound: s.sfxVolume > 0, haptics: s.haptics };
      },
      reduced: reduceMotion,
      headCell: () => { // MOT-3-R8
        const head = this.gameScene.snapshot()?.snake[0];
        return head ? { x: head.x, y: head.y } : null;
      },
      deathHoldMs: () => this.gameScene.hazardDeathHoldMs(), // ANIM-HAZ-RIG-R8
      // GRID-R3 current grid; JuicePlayer undoes a boardResized for older events
      grid: () => this.gameScene.snapshot()?.board ?? this.balance.board,
      makeCard: () => deathCardView(this, this.bridge.overlays, this.balance, this.deathHero),
      later: (ms, fn) => this.time.delayedCall(ms, fn),
      onDone: exit => this.leave(exit),
    });
  }

  private listen(): void {
    const flow = (e: FlowEffect): void => this.onFlow(e);
    const events = (e: SimEvent[]): void => this.onEvents(e);
    const derived = (i: JuiceInput): void => this.juice.handleBatch([i]);
    const over = (s: SimSnapshot): void => this.onOver(s);
    const toggle = (): void => this.toggleSound();
    const pause = (): void => this.gameScene.apply(flowPause(this.gameScene.flow));
    const hidden = (): void => {
      if (!document.hidden) return;
      pause();
      this.session.hidden();
    };
    const reread = (): void => { // handoff 3: settings changed in the overlay
      // AUD-R5 AUD-R6 Settings is part of pause; volume updates preserve the track and playback position.
      this.applySettings();
      this.refresh();
    };
    const onKey = (e: KeyboardEvent): void => this.onKey(e);
    const keys = this.input.keyboard;
    this.gameScene.events.on('flow', flow);
    this.gameScene.events.on('sim-events', events);
    this.gameScene.events.on('derived-juice', derived);
    this.gameScene.events.on('run-over', over);
    this.gameScene.events.on('toggle-sound', toggle);
    this.game.events.on(SETTINGS_CLOSED, reread);
    keys?.on('keydown', onKey);
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', hidden);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.gameScene.events.off('flow', flow);
      this.gameScene.events.off('sim-events', events);
      this.gameScene.events.off('derived-juice', derived);
      this.gameScene.events.off('run-over', over);
      this.gameScene.events.off('toggle-sound', toggle);
      this.game.events.off(SETTINGS_CLOSED, reread);
      keys?.off('keydown', onKey);
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', hidden);
      this.destroyParts();
    });
  }

  private destroyParts(): void {
    this.overTimer?.remove();
    this.overlays.cancelGo();
    this.juice.destroy();
    this.feed.clear();
    this.deathHero.destroy();
    this.overlays.hideAll();
  }

  /** MEC-007-R14/R15; a DOM modal owns the keyboard while open (D4-P4-R5). */
  private onKey(e: KeyboardEvent): void {
    if (this.bridge.overlays.isModalOpen()) return;
    const slot = skillSlotForKey(e.code, e.repeat);
    if (slot === null) return;
    e.preventDefault();
    this.useSkill(slot);
  }

  /** Settings that can change while paused (Settings overlay, P3b-3): sound, haptics and D-pad. Read on create, Resume and settings-closed. */
  private applySettings(): void {
    const s = this.session.save().settings;
    this.hud.setHints(s.showHints);
    this.synth.setOn(true);
    // AUD-R12 refresh saved volumes on create, resume and Settings close.
    getAudioEngine().setVolumes(s.musicVolume, s.sfxVolume);
    this.haptics = s.haptics;
    this.hud.setDpad(s.dpad);
  }

  /** Handoff 2: every vibration goes through the haptics setting. */
  private buzz(pattern: number | number[]): void {
    if (this.haptics) this.synth.buzz(pattern);
  }

  /** D3-R1 tap on a locked slot: denied shake and the nope sound, no cast. */
  private skillDenied(slot: 0 | 1): void {
    if (!acceptSkillInput(this.gameScene.flow.status)) return;
    this.hud.shake(slot);
    this.synth.play('nope');
  }

  private useSkill(slot: 0 | 1): void {
    if (acceptSkillInput(this.gameScene.flow.status)) this.session.useSkill(slot); // MEC-007-R15
  }

  private onFlow(effect: FlowEffect): void {
    switch (effect.type) {
      case 'newRun': // MEC-003 §8
        this.overTimer?.remove();
        this.overlays.cancelGo();
        this.feed.clear();
        this.synth.unlock();
        this.feed.holdRunStart(this.gameScene.snapshot());
        break;
      case 'hideOverlay':
        // AUD-R6 resume with the countdown, including keyboard and DOM Resume paths.
        getAudioEngine().resume();
        this.overlays.closePause();
        break;
      case 'showPaused':
        // AUD-R6 the pause overlay fades music out without changing its gameplay track.
        getAudioEngine().pause();
        this.overlays.clearCountdown();
        this.showPause();
        break;
      case 'tick':
        this.overlays.digit(effect.n, this.gameScene.snapshot(), !this.gameScene.flow.started);
        this.synth.play('tick');
        break;
      case 'go': // MEC-001-R2
        this.overlays.go();
        this.synth.play('go');
        this.feed.playRunStart();
        break;
    }
    this.refresh();
  }

  private showPause(): void {
    const s = this.gameScene.snapshot();
    if (!s) return;
    this.overlays.showPause({ level: s.level, biome: s.biome, hint: homeView(this.session.homeModel()).hint }, {
      onResume: () => {
        this.applySettings();
        this.gameScene.apply(flowResume(this.gameScene.flow, this.balance));
      },
      onSettings: () => {
        // AUD-R5 keep gameplay paused through the Settings overlay and its close callback.
        this.bridge.openSettingsOverlay(() => {
          this.applySettings();
          this.refresh();
          this.showPause();
        });
      },
      onQuit: () => { // MEC-003-R20, MEC-008-R6
        this.overlays.hideAll();
        this.session.quit();
        this.toResults(0);
      },
    });
  }

  private onEvents(events: SimEvent[]): void {
    if (events.length === 0) return; // nothing happened this frame: no batch, no settings read, no refresh
    this.feed.cancelOnEat(events);
    const batch: JuiceInput[] = [];
    for (const e of events) {
      batch.push(e);
      this.readForViews(e, batch);
      this.feed.take(e, batch);
    }
    this.juice.handleBatch(batch); // U4-4: one buzz per batch (the last haptic wins)
    this.refresh();
  }

  /** What an event does to the run views and to the batch, apart from the bar messages. */
  private readForViews(e: SimEvent, batch: JuiceInput[]): void {
    switch (e.type) {
      case 'skillUsed':
        this.hud.cast(e.slot);
        break;
      case 'skillRejected':
        if (e.reason !== 'empty') this.hud.shake(e.slot);
        break;
      case 'landed': { // MOT-3-R9 the sim event has no coordinates: read the landed cells from the current snapshot
        const s = this.gameScene.snapshot();
        const cells = s ? landedCells(s.hazards, e.hazardType, this.balance.juice.events.landCellsMax) : [];
        if (cells.length) batch.push({ type: 'landedAt', hazardType: e.hazardType, cells });
        break;
      }
      default:
        break;
    }
  }

  private onOver(s: SimSnapshot): void {
    if (this.leaving) return; // the Quit path already left
    this.feed.clear();
    this.overlays.clearCountdown();
    this.juice.runOver(s.outcome?.won ?? false); // P3a-R7 the death sequence was started by the `died` event; a win waits the same total
  }

  private leave(exit: DeathExit = 'results'): void {
    if (this.leaving) return;
    // GAMEOVER-R5 quick restart goes through Results with `again`, which restarts at once via the proven playAgain path.
    const data = exit === 'again' ? { again: true } : undefined;
    this.leaving = true;
    goTo(this, 'Results', data, 'quit', { before: () => this.scene.stop('Game') }); // MOT-2-R12
  }

  private toResults(delayMs: number): void {
    if (this.leaving) return;
    this.leaving = true;
    this.overTimer?.remove();
    this.overTimer = this.time.delayedCall(delayMs, () => {
      goTo(this, 'Results', undefined, 'quit', { before: () => this.scene.stop('Game') }); // MOT-2-R12 delay unchanged
    });
  }

  /** M key (the HUD sound button moved to Settings, P3b-3). */
  private toggleSound(): void {
    const s = this.session.save().settings;
    const on = s.musicVolume === 0 && s.sfxVolume === 0;
    this.session.setSound(on);
    this.applySettings();
    if (on) this.synth.play('eat');
  }

  update(time: number): void {
    const dt = this.lastTime ? Math.min(time - this.lastTime, this.balance.flow.maxFrameDeltaMs) : 0;
    this.lastTime = time;
    if (this.gameScene.flow.status !== 'paused') this.feed.tick(dt); // HUD-TOP-R6 the bar queue freezes while paused
    this.refresh();
    this.hud.tick(time);
  }

  private refresh(): void {
    const s = this.gameScene.snapshot();
    if (!s) return;
    this.hud.refresh(s, this.gameScene.flow.status, this.feed.mode());
  }
}
