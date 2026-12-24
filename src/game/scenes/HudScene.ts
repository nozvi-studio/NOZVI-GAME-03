import { getAudioEngine } from '../audio/engine';
import Phaser from 'phaser';
import type { SimEvent, SimSnapshot } from '../../core';
import type { GameBalance } from '../config/gameBalance';
import type { Session } from '../../session';
import { createSynth, type Synth } from '../audio/synth';
import { homeView } from '../flow/homeModel';
import { flowPause, flowResume, flowTogglePause, type FlowEffect } from '../flow/runFlow';
import { SETTINGS_CLOSED } from '../flow/settingsView';
import { BarFeed } from '../hud/BarFeed';
import { HudTop } from '../hud/HudTop';
import { BottomGroup } from '../hud/BottomGroup';
import { deathCardView } from '../hud/deathCard';
import { DeathHero } from '../hud/DeathHero';
import { d3HudLayout } from '../hud/d3HudLayout';
import { DebugButtons } from '../hud/DebugButtons';
import { hudView } from '../hud/hudModel';
import { RunOverlays } from '../hud/RunOverlays';
import { SkillRow } from '../hud/SkillRow';
import { doubleTapSlot, skillRowView, type SkillRowView } from '../hud/skillRowModel';
import { SlowmoTint } from '../hud/SlowmoTint';
import { createDpad, type DpadKeys, type DpadRect } from '../input/dpad';
import { colorOf } from '../juice/colors';
import { landedCells } from '../juice/derived';
import { JuicePlayer, type DeathExit } from '../juice/JuicePlayer';
import { ScreenFx } from '../juice/ScreenFx';
import type { HudTarget, JuiceInput } from '../juice/types';
import { acceptSkillInput, skillSlotForKey } from '../input/skillKeys';
import { enter, goTo } from '../motion';
import { currentPalette, reduceMotion } from '../render/palette';
import { d3, d3Height } from '../ui/layout';
import { t } from '../text';
import type { UiBridge } from '../dom/uiBridge';
import type { GameScene } from './GameScene';
import { bridgeOf } from './phaserPort';

// P3b-2 / D4-P4-R4: wiring only. Models in src/game/hud/*, views draw them; this scene owns events, sounds, haptics, flow and session calls.
export class HudScene extends Phaser.Scene {
  private gameScene!: GameScene; private session!: Session; private balance!: GameBalance; private synth!: Synth;
  private bridge!: UiBridge;
  private top!: HudTop; private bottom!: BottomGroup; private row!: SkillRow; private tint!: SlowmoTint;
  private feed!: BarFeed; private lastRow: SkillRowView | null = null;
  private lastTime = 0;
  private pad!: ReturnType<typeof createDpad>; private dpadOn = false; private touch = false;
  private heading = ''; private leaving = false; private juice!: JuicePlayer;
  private haptics = true; private overTimer?: Phaser.Time.TimerEvent; private overlays!: RunOverlays;
  private deathHero!: DeathHero;
  private debug!: DebugButtons;

  constructor() { super('Hud'); }

  create(): void {
    this.gameScene = this.scene.get('Game') as GameScene;
    this.session = this.registry.get('session') as Session; this.balance = this.registry.get('balance') as GameBalance;
    const bridge = bridgeOf(this);
    if (!bridge) throw new Error('HudScene needs the UI bridge: main.ts registers it before any scene starts');
    this.bridge = bridge;
    const save = this.session.save(); // pad geometry always computed (dpadKeys); visibility follows settings.dpad
    this.feed = new BarFeed(this.balance, () => this.session.save().unlockedCheckpoints, save.bestLevel);
    this.touch = !!this.sys.game?.device?.input?.touch; this.leaving = false; this.heading = '';
    this.lastRow = null; this.lastTime = 0;
    this.synth = createSynth(); this.synth.unlock();
    this.input.setGlobalTopOnly(true);
    this.overlays = new RunOverlays(this, bridge.overlays, this.balance);
    this.deathHero = new DeathHero(this, this.balance);
    const d3l = d3HudLayout(d3Height(), save.settings.dpad);
    this.top = new HudTop(this, d3l, () => this.gameScene.apply(flowTogglePause(this.gameScene.flow, this.balance)));
    this.bottom = new BottomGroup(this, d3l); this.bottom.setTouch(this.touch, reduceMotion()); this.bottom.setHints(save.settings.showHints);
    this.row = new SkillRow(this, d3l, slot => this.useSkill(slot), this.balance, slot => this.skillDenied(slot));
    this.debug = new DebugButtons(this, this.balance, { // created before the tint and overlays so those sit above them
      acceptsInput: () => acceptSkillInput(this.gameScene.flow.status),
      level: () => this.gameScene.snapshot()?.level,
      skipTo: level => { this.session.debugSkipTo(level); },
    });
    this.dpadOn = save.settings.dpad;
    this.pad = createDpad(this, this.dpadKeys(), (d, slide) => { // MEC-001-R2: a turn during the countdown counts
      this.gameScene.turn(d.x, d.y);
      if (slide) this.buzz(this.balance.juice.haptics.dpadSlideMs); // DPAD-R4 light tick per slide turn
    });
    this.tint = new SlowmoTint(this);
    const dbl = (side: 0 | 1): void => { if (this.lastRow) this.fireFromDoubleTap(doubleTapSlot(side, this.lastRow)); }; // HUD-SKILL-R4
    this.gameScene.events.on('skill-doubletap', dbl);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.gameScene.events.off('skill-doubletap', dbl));
    const hud = { point: (t: HudTarget) => t === 'energyBar' ? this.row.energyPoint() : this.top.point(t), skillPoint: (s: 0 | 1) => this.row.point(s),
      bump: (t: HudTarget, k: number, ms: number) => { if (t === 'energyBar') this.row.bumpEnergy(k, ms); else this.top.bump(t, k, ms); },
      plantFlag: (_level: number, _ms: number) => {} }; // HUD-TOP-R12 no chip: the checkpoint is a bar message
    this.juice = new JuicePlayer({ // P3a-R1..R9: sounds, haptics (through the gated buzz), board / screen visuals and the death sequence
      balance: this.balance, synth: { play: n => this.synth.play(n), buzz: p => this.buzz(p) }, board: this.gameScene,
      screen: new ScreenFx(this, hud, id => colorOf(id, currentPalette()), this.balance.juice.perf, this.balance.juice.skill.iconRingScale),
      settings: () => { const s = this.session.save().settings; return { sound: s.sfxVolume > 0, haptics: s.haptics }; }, reduced: reduceMotion,
      headCell: () => { const s = this.gameScene.snapshot(); const h = s?.snake[0]; return h ? { x: h.x, y: h.y } : null; }, // MOT-3-R8
      deathHoldMs: () => this.gameScene.hazardDeathHoldMs(), // ANIM-HAZ-RIG-R8
      grid: () => this.gameScene.snapshot()?.board ?? this.balance.board, // GRID-R3 current grid; JuicePlayer undoes a boardResized for older events
      makeCard: () => deathCardView(this, this.bridge.overlays, this.balance, this.deathHero), later: (ms, fn) => this.time.delayedCall(ms, fn), onDone: exit => this.leave(exit) });
    this.applySettings();
    const flow = (e: FlowEffect): void => this.onFlow(e), events = (e: SimEvent[]): void => this.onEvents(e), over = (s: SimSnapshot): void => this.onOver(s);
    const derived = (i: JuiceInput): void => this.juice.handleBatch([i]);
    const toggle = (): void => this.toggleSound(), pause = (): void => this.gameScene.apply(flowPause(this.gameScene.flow));
    const hidden = (): void => { if (document.hidden) { pause(); this.session.hidden(); } };
    const reread = (): void => {
      // AUD-R5 AUD-R6 Settings is part of pause; volume updates preserve the track and playback position.
      this.applySettings(); this.refresh();
    }; // handoff 3: settings changed in the overlay
    const keys = this.input.keyboard;
    const onKey = (e: KeyboardEvent): void => { // MEC-007-R14/R15; a DOM modal owns the keyboard while open (D4-P4-R5)
      if (this.bridge.overlays.isModalOpen()) return;
      const slot = skillSlotForKey(e.code, e.repeat); if (slot === null) return;
      e.preventDefault(); this.useSkill(slot);
    };
    this.gameScene.events.on('flow', flow); this.gameScene.events.on('sim-events', events);
    this.gameScene.events.on('derived-juice', derived);
    this.gameScene.events.on('run-over', over); this.gameScene.events.on('toggle-sound', toggle);
    this.game.events.on(SETTINGS_CLOSED, reread);
    keys?.on('keydown', onKey); window.addEventListener('blur', pause); document.addEventListener('visibilitychange', hidden);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.gameScene.events.off('flow', flow); this.gameScene.events.off('sim-events', events);
      this.gameScene.events.off('derived-juice', derived);
      this.gameScene.events.off('run-over', over); this.gameScene.events.off('toggle-sound', toggle);
      this.game.events.off(SETTINGS_CLOSED, reread);
      keys?.off('keydown', onKey); window.removeEventListener('blur', pause); document.removeEventListener('visibilitychange', hidden);
      this.overTimer?.remove(); this.overlays.cancelGo(); this.juice.destroy(); this.feed.clear(); this.deathHero.destroy(); this.overlays.hideAll();
    });
    this.refresh(); this.feed.holdRunStart(this.gameScene.snapshot());
    enter(this, [], {}); // MOT-2-R11 camera fade-in, same as Game; also re-arms goTo on this reused scene instance
  }

  /** Settings that can change while paused (Settings overlay, P3b-3): sound, haptics and D-pad. Read on create, Resume and settings-closed. */
  private applySettings(): void {
    const s = this.session.save().settings;
    this.bottom.setTouch(this.touch, reduceMotion()); this.bottom.setHints(s.showHints); this.synth.setOn(true);
    // AUD-R12 refresh saved volumes on create, resume and Settings close.
    getAudioEngine().setVolumes(s.musicVolume, s.sfxVolume);
    this.haptics = s.haptics; this.pad.setVisible(s.dpad);
    if (s.dpad !== this.dpadOn) { // D3-R9 R4: re-place the views, nothing is recreated
      this.dpadOn = s.dpad; const l = d3HudLayout(d3Height(), s.dpad);
      this.row.place(l); this.bottom.place(l); this.top.place(l);
    }
  }
  private dpadKeys(): DpadKeys {
    const k = d3HudLayout(d3Height(), true).dpad!, px = (r: { x: number; y: number; w: number; h: number }): DpadRect => ({ x: d3(r.x), y: d3(r.y), w: d3(r.w), h: d3(r.h) });
    return { up: px(k.up), left: px(k.left), right: px(k.right), down: px(k.down) };
  }
  /** Handoff 2: every vibration goes through the haptics setting. */
  private buzz(pattern: number | number[]): void { if (this.haptics) this.synth.buzz(pattern); }

  /** D3-R1 tap on a locked slot: denied shake and the nope sound, no cast. */
  private skillDenied(slot: 0 | 1): void { if (!acceptSkillInput(this.gameScene.flow.status)) return; this.row.shake(slot); this.synth.play('nope'); }
  private useSkill(slot: 0 | 1): void { if (acceptSkillInput(this.gameScene.flow.status)) this.session.useSkill(slot); } // MEC-007-R15
  /** HUD-SKILL-R4 a double-tap goes through the same gated paths as a tap (paused / countdown never cast). */
  private fireFromDoubleTap(slot: 0 | 1): void {
    if (!this.lastRow?.visible) return; // HUD-SKILL-R6 hidden row (L1): a double-tap is silent, no nope / shake
    const cell = this.lastRow.cells[slot];
    if (!cell || cell.kind === 'locked') this.skillDenied(slot); else this.useSkill(slot);
  }
  private onFlow(effect: FlowEffect): void {
    switch (effect.type) {
      case 'newRun': this.overTimer?.remove(); this.overlays.cancelGo(); this.feed.clear(); this.synth.unlock(); this.feed.holdRunStart(this.gameScene.snapshot()); break; // MEC-003 §8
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
      case 'go':
        this.overlays.go();
        this.synth.play('go');
        this.feed.playRunStart();
        break; // MEC-001-R2
    }
    this.refresh();
  }
  private showPause(): void {
    const s = this.gameScene.snapshot(); if (!s) return;
    this.overlays.showPause({ level: s.level, biome: s.biome, hint: homeView(this.session.homeModel()).hint }, {
      onResume: () => { this.applySettings(); this.gameScene.apply(flowResume(this.gameScene.flow, this.balance)); },
      onSettings: () => {
        // AUD-R5 keep gameplay paused through the Settings overlay and its close callback.
        this.bridge.openSettingsOverlay(() => { this.applySettings(); this.refresh(); this.showPause(); });
      },
      onQuit: () => { this.overlays.hideAll(); this.session.quit(); this.toResults(0); }, // MEC-003-R20, MEC-008-R6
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
      case 'skillUsed': this.row.cast(e.slot); break; // D3-R23 burst
      case 'skillRejected':
        if (e.reason !== 'empty') this.row.shake(e.slot);
        break;
      case 'landed': { // MOT-3-R9 the sim event has no coordinates: read the landed cells from the current snapshot
        const s = this.gameScene.snapshot();
        const cells = s ? landedCells(s.hazards, e.hazardType, this.balance.juice.events.landCellsMax) : [];
        if (cells.length) batch.push({ type: 'landedAt', hazardType: e.hazardType, cells });
        break;
      }
      default: break;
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
    this.leaving = true; goTo(this, 'Results', data, 'quit', { before: () => this.scene.stop('Game') }); // MOT-2-R12
  }
  private toResults(delayMs: number): void {
    if (this.leaving) return;
    this.leaving = true; this.overTimer?.remove();
    this.overTimer = this.time.delayedCall(delayMs, () => { goTo(this, 'Results', undefined, 'quit', { before: () => this.scene.stop('Game') }); }); // MOT-2-R12 delay unchanged
  }
  private toggleSound(): void { // M key (the HUD sound button moved to Settings, P3b-3)
    const s = this.session.save().settings;
    const on = s.musicVolume === 0 && s.sfxVolume === 0;
    this.session.setSound(on); this.applySettings(); if (on) this.synth.play('eat');
  }

  update(time: number): void {
    const dt = this.lastTime ? Math.min(time - this.lastTime, this.balance.flow.maxFrameDeltaMs) : 0; this.lastTime = time;
    if (this.gameScene.flow.status !== 'paused') this.feed.tick(dt); // HUD-TOP-R6 the bar queue freezes while paused
    this.refresh(); this.bottom.tick(time); this.top.tick(time); this.row.tick(time);
  }
  private refresh(): void {
    const s = this.gameScene.snapshot(); if (!s) return;
    const status = this.gameScene.flow.status, v = hudView(s, this.balance, t, status === 'waiting' ? { touch: this.touch } : null);
    const storm = s.biome === 6;
    this.top.apply(v, this.feed.mode(), status === 'paused', status !== 'ready' && status !== 'over', storm);
    this.bottom.apply(v, storm);
    this.lastRow = skillRowView(s.level, s.energy, v.skills, this.balance);
    this.row.apply(this.lastRow, v.energy.fill);
    this.tint.set(s.slowmo !== null);
    this.debug.refresh(s.level);
    const heading = `${s.heading.x},${s.heading.y}`;
    if (heading !== this.heading) { this.pad.setHeading(s.heading); this.heading = heading; }
  }
}
