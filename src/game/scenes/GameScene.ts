import Phaser from 'phaser';
import type { BoardSize, SimEvent, SimSnapshot, Step } from '../../core';
import type { GameBalance } from '../config/gameBalance';
import type { Session } from '../../session';
import { SnakeRig } from '../art/snakeRig';
import { skinRigLoaderOf } from '../art/skinRigLoader';
import { isDebug } from '../flow/debugFlag';
import { BOARD, cellPx, HEIGHT, WIDTH } from '../layout';
import { BoardView, type BoardPrefs, type GridFollower } from '../board/BoardView';
import { BoardFx } from '../board/BoardFx';
import { BoardRigs } from '../board/BoardRigs';
import { HeadView } from '../board/HeadView';
import { clockStep, createClock } from '../flow/clock';
import { createFlow, flowKey, flowOver, flowPause, flowStart, flowTick, flowTurn, type FlowEffect, type FlowState } from '../flow/runFlow';
import { bindKeyboard } from '../input/keyboard';
import { bindSwipe } from '../input/swipe';
import { inBoard } from '../render/steerFxModel';
import type { BoardVisual, JuiceInput } from '../juice/types';
import { isTurn } from '../juice/derived';
import { drawHazards, drawTerrains } from '../render/hazards';
import { drawFixedTerrain, invulnAlpha } from '../render/fixedTerrain';
import { drawMango } from '../render/mango';
import { mangoGrow } from '../motion/curves';
import { currentPalette, reduceMotion } from '../render/palette';
import { drawSnake, type JellyDrawOptions } from '../render/snake';
import { createJellyBodyState, resetJellyBodyState, triggerGulp, type JellyBodyState } from '../render/jellyBodyModel';
import { drawSkillObjects, drawSkillOverlay } from '../render/skills';
import { drawTiles, drawIceArrow } from '../render/tiles';
import { drawMovers } from '../render/movers';
import { drawCycles } from '../render/cycles';
import { drawBlasts } from '../render/blasts';
import { drawShrink } from '../render/shrink';
import { drawSkinFx } from '../render/skinFx';
import { skinFxStep, skinFxTrail } from '../render/skinFxModel';
import { enter, motionFor } from '../motion';
import { HitBeats, telegraphEdges } from '../render/hitBeat';
import { telegraphCtx, type TelegraphCtx } from '../render/telegraph';
import { bridgeOf } from './phaserPort';

export class GameScene extends Phaser.Scene {
  balance!: GameBalance;
  flow: FlowState = createFlow();
  session!: Session;
  private clock = createClock();
  private prefs!: BoardPrefs;
  private beats!: HitBeats;
  private tel!: TelegraphCtx;
  private prev: SimSnapshot | null = null;
  private view!: BoardView;
  private readonly follower: GridFollower = {
    regrid: (from, to) => this.fx.regrid(from, to),
    recell: cell => {
      this.fx.setCell(cell);
      this.head.setCell(cell);
    },
  };
  private fx!: BoardFx;
  private jellyState: JellyBodyState = createJellyBodyState();
  private jellyOpts!: JellyDrawOptions;
  private readonly headPt = { x: 0, y: 0 }; private readonly tailPt = { x: 0, y: 0 };
  private head!: HeadView;
  private rigs!: BoardRigs;
  private fpsText: Phaser.GameObjects.Text | null = null; // RIG-BOARD-R12 Debug-only FPS and rig counts.
  private fpsAt = 0;

  constructor() { super('Game'); }

  // SKA-R12 the equipped rig, when it is not in yet; SKA-R10 never on Canvas. Everything else came with the `run` bundle.
  preload(): void {
    if (SnakeRig.isWebGL(this)) skinRigLoaderOf(this)?.preloadInto(this);
  }

  // GDD-13 scene owns presentation, frame time and input; core owns all rules.
  create(): void {
    this.balance = this.registry.get('balance') as GameBalance;
    this.session = this.registry.get('session') as Session;
    this.prefs = { palette: currentPalette(), reduced: reduceMotion() };
    this.prev = null; this.beats = new HitBeats(motionFor(this), this.balance.motion); this.tel = telegraphCtx(this.balance, key => this.beats.scale(key));
    const cols = this.snapshot()?.board.cols ?? this.balance.board.cols; // GRID-R3 first grid; the view follows the snapshot after this
    // A restarted scene keeps the look it has built.
    this.view = new BoardView(this, this.prefs, this.balance.ui.board.resizeMs, cols, this.view?.lookStale ?? true);
    const cell = cellPx(cols);
    this.fx = new BoardFx(this, this.view, this.prefs, this.balance);
    this.jellyOpts = { state: this.jellyState, cfg: this.balance.ui.jellyBody, timeMs: 0, reduced: this.prefs.reduced, manaReady: false }; // BODY-JELLY-R10
    this.head = new HeadView(this, this.view.container, this.view.layers.snake, this.balance, cell, this.prefs.reduced);
    this.rigs = new BoardRigs(this, this.view.container, this.view.layers, this.balance);
    this.fpsText = typeof window !== 'undefined' && isDebug(window.location?.search ?? '')
      ? this.add.text(BOARD.x + 4, BOARD.y + 4, '', { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff', backgroundColor: '#000000aa' }).setDepth(10000).setName('debug-fps')
      : null;
    this.syncHeadMode();
    this.head.watchEviction();
    this.flow = createFlow();
    // P1 scene flow: the session run already exists (Home/Loadout/Results); Game opens on the P0 countdown.
    this.apply(flowStart(this.flow, this.balance));
    const zone = this.add.zone(BOARD.x, BOARD.y, BOARD.size, BOARD.size).setOrigin(0).setInteractive();
    bindKeyboard(this, () => bridgeOf(this)?.overlays.isModalOpen() ?? false);
    // HUD-SKILL-R4 empty area below the board starts swipes AND feeds the double-tap detector (owner-approved 2026-12-01).
    // HUD objects (Pause, skill tiles, D-pad keys) live in the Hud scene above and swallow their own taps (setGlobalTopOnly).
    const below = BOARD.y + BOARD.size;
    const belowZone = this.add.zone(0, below, WIDTH, HEIGHT - below).setOrigin(0).setInteractive().setName('tap-zone');
    bindSwipe(this, zone, { swipeZones: [belowZone], onDoubleTap: side => this.events.emit('skill-doubletap', side) });
    const pause = (): void => { this.apply(flowPause(this.flow)); };
    const hidden = (): void => { pause(); this.session.hidden(); }; // MEC-008-R7 provisional carry
    this.game.events.on(Phaser.Core.Events.BLUR, pause);
    this.game.events.on(Phaser.Core.Events.HIDDEN, hidden);
    const recolor = (): void => {
      this.prefs.palette = currentPalette(); this.prefs.reduced = reduceMotion();
      this.fx.setReduced(this.prefs.reduced);
      this.syncHeadMode();
      this.fx.resetSkinFx();
      this.view.restyle();
    };
    this.game.events.on('settings-closed', recolor);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, pause);
      this.game.events.off(Phaser.Core.Events.HIDDEN, hidden);
      this.game.events.off('settings-closed', recolor);
      this.fx.destroy();
      this.beats.clear();
      this.head.destroy();
      this.rigs.destroy();
      this.view.destroy();
    });
    enter(this, [], {}); // MOT-2-R11 camera fade-in; the P0 countdown is untouched
  }

  // Resets presentation for a new session run (the run itself is started by the menu scenes).
  startRun(): void {
    this.fx.reset();
    resetJellyBodyState(this.jellyState); // BODY-JELLY-R10
    this.syncHeadMode();
    this.head.reset();
    this.rigs.reset();
    this.clock = createClock();
    this.view.reset();
  }

  trailPoint(x: number, y: number): void {
    if (!inBoard(x, y, BOARD)) return; // HUD-SKILL-R4 never draw trail marks outside the board
    if (this.flow.status === 'playing' || this.flow.status === 'waiting' || this.flow.status === 'countdown') this.fx.steer.point(x, y, this.time.now);
  }

  trailEnd(): void { this.fx.steer.endTrail(); }

  snapshot(): SimSnapshot | null {
    try { return this.session.snapshot(); } catch { return null; }
  }

  turn(dx: Step, dy: Step): void {
    const result = flowTurn(this.flow, this.balance, dx, dy); // MEC-001-R2
    this.apply(result.effects);
    if (result.forward) {
      const s = this.snapshot(); // MOT-3-R12 render-only cue; session.turn timing is untouched
      if (s && isTurn(s.dir, dx, dy)) this.events.emit('derived-juice', { type: 'turned', dx, dy } satisfies JuiceInput);
      if (this.session.turn(dx, dy)) this.events.emit('steer', { dx, dy }); // D3-R25 accepted turns only
    }
  }

  // P1: keys only pause/resume; a run never starts from ready/over here.
  flowKey(code: 'Space' | 'KeyP' | 'Escape'): void {
    if (this.flow.status === 'ready' || this.flow.status === 'over') return;
    this.apply(flowKey(this.flow, this.balance, code));
  }

  // GDD-13 HUD, keyboard and turn input all apply the same flow effects.
  apply(effects: FlowEffect[]): void {
    for (const effect of effects) {
      if (effect.type === 'newRun') this.startRun();
      if (effect.type === 'showPaused') this.session.pause(); // MEC-008-R7 provisional carry
      this.events.emit('flow', effect);
    }
  }

  update(time: number, deltaMs: number): void {
    if (!this.snapshot()) return;
    const dt = Math.min(Math.max(0, deltaMs), this.balance.flow.maxFrameDeltaMs);
    let events: SimEvent[] = [];
    if (this.flow.status === 'countdown') this.apply(flowTick(this.flow, this.balance, dt));
    else if (this.flow.status === 'playing') {
      events = this.session.frame(clockStep(this.clock, deltaMs, this.balance.flow.maxFrameDeltaMs));
    }
    const snapshot = this.snapshot()!;
    this.view.sync(snapshot, this.follower); // GRID-R3 before any fx of this frame: effects spawned below are already on the snapshot grid
    this.beats.play(telegraphEdges(this.prev, snapshot)); this.prev = snapshot;
    this.handleEvents(events, snapshot, time);
    this.derive(snapshot, events, dt);
    if (this.fpsText && time - this.fpsAt >= 500) {
      this.fpsAt = time;
      const fps = Math.round(this.game.loop.actualFps);
      this.fpsText.setText(`${fps} fps · ${this.rigs.hazardCount} rigs · ${this.rigs.boardCount}/${this.rigs.fallbackCount} board`);
    }
    this.events.emit('sim-events', events);
    if (snapshot.status === 'over' && this.flow.status !== 'over') {
      flowOver(this.flow);
      this.events.emit('run-over', snapshot);
    }
    this.fx.effects.update(dt);
    this.draw(snapshot, time, dt);
  }

  private handleEvents(events: SimEvent[], snapshot: SimSnapshot, time: number): void {
    this.rigs.onEvents(events, snapshot);
    for (const event of events) {
      switch (event.type) {
        case 'ate': {
          this.head.eat(); this.fx.newMango();
          triggerGulp(this.jellyState, time, event.golden, this.balance.ui.jellyBody); // BODY-JELLY-R10
          this.fx.skinEat(time, snapshot);
          break;
        }
        case 'rotted': this.fx.newMango(); break;
        case 'died':
          this.head.die();
          this.rigs.onDeath(event, snapshot);
          break;
        case 'shieldBroke': this.rigs.onShieldBroke(event, snapshot); break;
      }
    }
  }

  /** MOT-3-R11/R13 feedback derived from snapshot changes. */
  private derive(s: SimSnapshot, events: readonly SimEvent[], dt: number): void {
    const spawn = this.fx.mangoSpawn(s, events);
    if (spawn) this.events.emit('derived-juice', spawn);
    this.fx.goldenSparkle(s, dt, this.flow.status === 'playing');
  }

  playBoardFx(list: readonly BoardVisual[], grid?: BoardSize): void {
    this.fx.play(list, grid);
  }

  private syncHeadMode(): void {
    this.head.sync(this.prefs.reduced);
    this.rigs.sync(this.prefs.reduced);
  }

  /** ANIM-HAZ-RIG-R8 Game Over card delay so the rock/fence hit animation plays first. */
  hazardDeathHoldMs(): number {
    return this.rigs?.deathHoldMs() ?? 0; // 0 before create()
  }


  private draw(snapshot: SimSnapshot, time: number, dtMs: number): void {
    this.view.followShake();
    const { layers, look } = this.view, reduced = this.prefs.reduced;
    const cell = cellPx(this.view.cols), p = this.prefs.palette;
    for (const layer of Object.values(layers)) layer.clear();
    drawTiles(layers.ground, snapshot.tiles, cell, this.tel, reduced, look);
    const tail = snapshot.snake[snapshot.snake.length - 1];
    if (tail) { this.tailPt.x = tail.x + 0.5; this.tailPt.y = tail.y + 0.5; skinFxTrail(this.fx.skinFx, time, this.tailPt, this.flow.status === 'playing', Math.random); } // MEC-011-R23 presentation RNG only
    drawSkinFx(layers.skinFx, skinFxStep(this.fx.skinFx, time), time, cell); // MEC-011-R22/R23/R24
    drawTerrains(layers.terrain, snapshot.terrains, cell, look, this.balance, reduced, this.tel);
    drawFixedTerrain(layers.hazards, snapshot.fixedTerrain, cell, look, this.balance, reduced, this.tel, this.rigs.useHazardRig);
    drawHazards(layers.hazards, snapshot.hazards, cell, look, this.balance, reduced, this.tel, this.rigs.useHazardRig);
    this.rigs.syncHazards(snapshot, cell);
    drawCycles(layers.hazards, snapshot, cell, this.tel, reduced, look);
    drawMovers(layers.hazards, snapshot, cell, this.tel, reduced, look);
    drawBlasts(layers.hazards, snapshot, cell, this.tel, reduced, look);
    drawShrink(layers.hazards, snapshot, cell, time, this.tel, reduced, look);
    // RIG-BOARD-R6 ANIM-PICKUP-R2 ANIM-PICKUP-R5 Sync pickup poses before drawing fallbacks while keeping the existing juice.
    this.rigs.syncPickups(snapshot, cell);
    const mo = this.balance.motion;
    drawMango(layers.mango, snapshot, cell, p, look, time, reduced, mangoGrow(time, this.fx.mangoBornAt, mo.popInMs, mo.overshoot, mo.popFromScale), this.rigs.rigged);
    drawSkillObjects(layers.skills, snapshot, cell, p, look, this.balance, time, this.rigs.rigged);
    this.jellyOpts.timeMs = time;
    this.jellyOpts.reduced = reduced;
    this.jellyOpts.manaReady = snapshot.skills.some(sk => sk.id !== null && sk.affordable && !sk.active);
    drawSnake(layers.snake, snapshot, cell, look, Math.max(this.fx.effects.gulp, this.fx.effects.pop), this.balance.ui.capy.headCellScale, false,
      this.fx.effects.turnBulge * (this.balance.juice.events.turnBodyBulge - 1), this.jellyOpts);
    const blink = invulnAlpha(snapshot.invuln, time, reduced, this.balance.ui); // MEC-019-R7
    layers.snake.setAlpha(blink);
    this.head.draw(snapshot, time, dtMs, cell, this.fx.effects.turnDeg, this.flow.status === 'paused', blink);
    drawSkillOverlay(layers.overlay, snapshot, cell, BOARD.size);
    drawIceArrow(layers.overlay, snapshot, cell, look);
    this.fx.effects.draw(layers.effects, p);
    const h = snapshot.snake[0];
    if (h) { this.headPt.x = (h.x + 0.5) * cell; this.headPt.y = (h.y + 0.5) * cell; }
    this.fx.steer.update(time, h ? this.headPt : null);
  }
}
