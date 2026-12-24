import Phaser from 'phaser';
import type { BoardSize, SimEvent, SimSnapshot, Step } from '../../core';
import type { GameBalance } from '../config/gameBalance';
import type { Session } from '../../session';
import { skinRigLoaderOf } from '../art/skinRigLoader';
import { SnakeRig } from '../art/snakeRig';
import { BoardFx } from '../board/BoardFx';
import { BoardPainter } from '../board/BoardPainter';
import { BoardRigs } from '../board/BoardRigs';
import { BoardView, type BoardPrefs, type GridFollower } from '../board/BoardView';
import { HeadView } from '../board/HeadView';
import { isDebug } from '../flow/debugFlag';
import { clockStep, createClock } from '../flow/clock';
import { createFlow, flowKey, flowOver, flowPause, flowStart, flowTick, flowTurn, type FlowEffect, type FlowState } from '../flow/runFlow';
import { bindKeyboard } from '../input/keyboard';
import { bindSwipe } from '../input/swipe';
import { isTurn } from '../juice/derived';
import type { BoardVisual, JuiceInput } from '../juice/types';
import { BOARD, cellPx, HEIGHT, WIDTH } from '../layout';
import { enter, motionFor } from '../motion';
import { currentPalette, reduceMotion } from '../render/palette';
import { inBoard } from '../render/steerFxModel';
import { bridgeOf } from './phaserPort';

export class GameScene extends Phaser.Scene {
  balance!: GameBalance;
  flow: FlowState = createFlow();
  session!: Session;
  private clock = createClock();
  private prefs!: BoardPrefs;
  // The parts of the board (src/game/board), made new by every create().
  private view!: BoardView;
  private fx!: BoardFx;
  private head!: HeadView;
  private rigs!: BoardRigs;
  private painter!: BoardPainter;
  private readonly follower: GridFollower = {
    regrid: (from, to) => this.fx.regrid(from, to),
    recell: cell => {
      this.fx.setCell(cell);
      this.head.setCell(cell);
    },
  };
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
    this.createBoard();
    this.flow = createFlow();
    // P1 scene flow: the session run already exists (Home/Loadout/Results); Game opens on the P0 countdown.
    this.apply(flowStart(this.flow, this.balance));
    this.bindInput();
    this.bindLifecycle();
    enter(this, [], {}); // MOT-2-R11 camera fade-in; the P0 countdown is untouched
  }

  // Resets presentation for a new session run (the run itself is started by the menu scenes).
  startRun(): void {
    this.fx.reset();
    this.painter.reset();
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

  playBoardFx(list: readonly BoardVisual[], grid?: BoardSize): void {
    this.fx.play(list, grid);
  }

  /** ANIM-HAZ-RIG-R8 Game Over card delay so the rock/fence hit animation plays first. */
  hazardDeathHoldMs(): number {
    return this.rigs?.deathHoldMs() ?? 0; // 0 before create()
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
    this.painter.beat(snapshot);
    this.handleEvents(events, snapshot, time);
    this.derive(snapshot, events, dt);
    this.showFps(time);
    this.events.emit('sim-events', events);
    if (snapshot.status === 'over' && this.flow.status !== 'over') {
      flowOver(this.flow);
      this.events.emit('run-over', snapshot);
    }
    this.fx.effects.update(dt);
    this.painter.draw(snapshot, time, dt, this.flow.status);
  }

  /** The board parts, in the order their objects must be made. */
  private createBoard(): void {
    this.prefs = { palette: currentPalette(), reduced: reduceMotion() };
    const cols = this.snapshot()?.board.cols ?? this.balance.board.cols; // GRID-R3 first grid; the view follows the snapshot after this
    // A restarted scene keeps the look it has built.
    this.view = new BoardView(this, this.prefs, this.balance.ui.board.resizeMs, cols, this.view?.lookStale ?? true);
    this.fx = new BoardFx(this, this.view, this.prefs, this.balance);
    const { container, layers } = this.view;
    this.head = new HeadView(this, container, layers.snake, this.balance, cellPx(cols), this.prefs.reduced);
    this.rigs = new BoardRigs(this, container, layers, this.balance);
    this.painter = new BoardPainter(motionFor(this), this.balance, this.prefs, this.view, this.fx, this.head, this.rigs);
    this.fpsText = typeof window !== 'undefined' && isDebug(window.location?.search ?? '')
      ? this.add.text(BOARD.x + 4, BOARD.y + 4, '', { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff', backgroundColor: '#000000aa' }).setDepth(10000).setName('debug-fps')
      : null;
    this.syncHeadMode();
    this.head.watchEviction();
  }

  private bindInput(): void {
    const zone = this.add.zone(BOARD.x, BOARD.y, BOARD.size, BOARD.size).setOrigin(0).setInteractive();
    bindKeyboard(this, () => bridgeOf(this)?.overlays.isModalOpen() ?? false);
    // HUD-SKILL-R4 empty area below the board starts swipes AND feeds the double-tap detector (owner-approved 2026-12-01).
    // HUD objects (Pause, skill tiles, D-pad keys) live in the Hud scene above and swallow their own taps (setGlobalTopOnly).
    const below = BOARD.y + BOARD.size;
    const belowZone = this.add.zone(0, below, WIDTH, HEIGHT - below).setOrigin(0).setInteractive().setName('tap-zone');
    bindSwipe(this, zone, { swipeZones: [belowZone], onDoubleTap: side => this.events.emit('skill-doubletap', side) });
  }

  /** Game events while the scene runs, and their removal with the parts on shutdown. */
  private bindLifecycle(): void {
    const pause = (): void => { this.apply(flowPause(this.flow)); };
    const hidden = (): void => { pause(); this.session.hidden(); }; // MEC-008-R7 provisional carry
    this.game.events.on(Phaser.Core.Events.BLUR, pause);
    this.game.events.on(Phaser.Core.Events.HIDDEN, hidden);
    const recolor = (): void => this.restyle();
    this.game.events.on('settings-closed', recolor);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, pause);
      this.game.events.off(Phaser.Core.Events.HIDDEN, hidden);
      this.game.events.off('settings-closed', recolor);
      // Rig objects go here, before their textures can; the mask goes last.
      this.fx.destroy();
      this.painter.destroy();
      this.head.destroy();
      this.rigs.destroy();
      this.view.destroy();
    });
  }

  /** Settings closed: take the palette, Reduce Motion and the skin again. */
  private restyle(): void {
    this.prefs.palette = currentPalette();
    this.prefs.reduced = reduceMotion();
    this.fx.setReduced(this.prefs.reduced);
    this.syncHeadMode();
    this.fx.resetSkinFx();
    this.view.restyle();
  }

  /** Head first, then the hazard and board rigs. */
  private syncHeadMode(): void {
    this.head.sync(this.prefs.reduced);
    this.rigs.sync(this.prefs.reduced);
  }

  private handleEvents(events: SimEvent[], snapshot: SimSnapshot, time: number): void {
    this.rigs.onEvents(events, snapshot);
    for (const event of events) {
      switch (event.type) {
        case 'ate':
          this.head.eat();
          this.fx.newMango();
          this.painter.gulp(time, event.golden);
          this.fx.skinEat(time, snapshot);
          break;
        case 'rotted':
          this.fx.newMango();
          break;
        case 'died':
          this.head.die();
          this.rigs.onDeath(event, snapshot);
          break;
        case 'shieldBroke':
          this.rigs.onShieldBroke(event, snapshot);
          break;
      }
    }
  }

  /** MOT-3-R11/R13 feedback derived from snapshot changes. */
  private derive(s: SimSnapshot, events: readonly SimEvent[], dt: number): void {
    const spawn = this.fx.mangoSpawn(s, events);
    if (spawn) this.events.emit('derived-juice', spawn);
    this.fx.goldenSparkle(s, dt, this.flow.status === 'playing');
  }

  private showFps(time: number): void {
    if (!this.fpsText || time - this.fpsAt < 500) return;
    this.fpsAt = time;
    const fps = Math.round(this.game.loop.actualFps);
    this.fpsText.setText(`${fps} fps · ${this.rigs.hazardCount} rigs · ${this.rigs.boardCount}/${this.rigs.fallbackCount} board`);
  }
}
