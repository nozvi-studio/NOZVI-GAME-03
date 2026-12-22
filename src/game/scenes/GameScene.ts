import Phaser from 'phaser';
import type { Balance, BoardSize, SimEvent, SimSnapshot, Step } from '../../core';
import type { Session } from '../../session';
import { CapyHead } from '../art/capyHead';
import { run, x } from '../lab/x';
import { waitFor } from '../lab/install';
import { hudIconKey, preloadHudIcons } from '../hud/hudIcons';
import { SnakeRig } from '../art/snakeRig';
import { skinRigLoaderOf } from '../art/skinRigLoader';
import { HazardRigLayer } from '../art/hazardRig';
import { BoardRigLayer, PICKUP_KINDS } from '../art/boardRig';
import { isDebug } from '../flow/debugFlag';
import { isRiggedSkin, shouldUseSkinRig } from '../art/snakeRigModel';
import { activeSkin, skinEffects } from '../art/skins';
import { BOARD, cellPx, HEIGHT, WIDTH } from '../layout';
import { resizeView, BoardPlacement, shakeSteps } from '../render/resizeView';
import { clockStep, createClock } from '../flow/clock';
import { createFlow, flowKey, flowOver, flowPause, flowStart, flowTick, flowTurn, type FlowEffect, type FlowState } from '../flow/runFlow';
import { bindKeyboard } from '../input/keyboard';
import { bindSwipe } from '../input/swipe';
import { screenBackground } from '../ui/background';
import { FRAME } from '../render/boardParts';
import { buildBoardTexture, drawBoardFrame, drawBoardShadow } from '../render/board';
import { Effects } from '../render/effects';
import { SteerFx } from '../render/steerFx';
import { inBoard } from '../render/steerFxModel';
import { colorOf } from '../juice/colors';
import type { BoardVisual, JuiceInput } from '../juice/types';
import { isTurn, mangoSpawnInput, newSparkleClock, sparkleStep } from '../juice/derived';
import { drawHazards, drawTerrains } from '../render/hazards';
import { drawFixedTerrain, invulnAlpha } from '../render/fixedTerrain';
import { drawMango } from '../render/mango';
import { mangoGrow } from '../motion/curves';
import { boardLook, type BoardLook } from '../render/biomePalette';
import { currentPalette, reduceMotion, type Palette } from '../render/palette';
import { drawSnake, type JellyDrawOptions } from '../render/snake';
import { createJellyBodyState, resetJellyBodyState, triggerGulp, type JellyBodyState } from '../render/jellyBodyModel';
import { drawSkillObjects, drawSkillOverlay } from '../render/skills';
import { drawTiles, drawIceArrow } from '../render/tiles';
import { drawMovers } from '../render/movers';
import { drawCycles } from '../render/cycles';
import { drawBlasts } from '../render/blasts';
import { drawShrink } from '../render/shrink';
import { drawSkinFx } from '../render/skinFx';
import { skinAnimMode } from '../art/skinAnimMode';
import { createSkinFx, shiftSkinFx, skinFxEat, skinFxStep, skinFxTrail, type SkinFxState } from '../render/skinFxModel';
import { toGrid } from '../juice/juiceMap';
import { enter, motionFor } from '../motion';
import { HitBeats, telegraphEdges } from '../render/hitBeat';
import { telegraphCtx, type TelegraphCtx } from '../render/telegraph';
import { bridgeOf } from './phaserPort';

export class GameScene extends Phaser.Scene {
  balance!: Balance;
  flow: FlowState = createFlow();
  session!: Session;
  private clock = createClock();
  private palette!: Palette;
  private reduced = false;
  private beats!: HitBeats;
  private tel!: TelegraphCtx;
  private prev: SimSnapshot | null = null;
  private look!: BoardLook;
  private lookStale = true;
  private mangoBornAt = 0;
  private hadMango = false;
  private sparkle = newSparkleClock();
  private board!: Phaser.GameObjects.Container;
  private border!: Phaser.GameObjects.Graphics;
  private shadow!: Phaser.GameObjects.Graphics;
  /** GRID-R3 grid the board is drawn on; changed only by onGrid(). */
  private cols!: number;
  /** GRID-R6 running zoom tween and the board offset it contributes. */
  private zoomTween: Phaser.Tweens.Tween | null = null;
  private place = new BoardPlacement();
  private shakeTween: Phaser.Tweens.TweenChain | null = null;
  private boardClip!: Phaser.GameObjects.Graphics;
  private layers!: Record<'ground' | 'skinFx' | 'terrain' | 'hazards' | 'mango' | 'skills' | 'snake' | 'overlay' | 'effects', Phaser.GameObjects.Graphics>;
  private effects!: Effects;
  private skinFx!: SkinFxState;
  private jellyState: JellyBodyState = createJellyBodyState();
  private jellyOpts!: JellyDrawOptions;
  private steer!: SteerFx; private readonly headPt = { x: 0, y: 0 }; private readonly tailPt = { x: 0, y: 0 };
  private capy!: CapyHead;
  private snakeRig: SnakeRig | null = null;
  private useSnakeRig = false;
  private hazardRig: HazardRigLayer | null = null; // ANIM-HAZ-RIG-R1
  private useHazardRig = false;
  private boardRig: BoardRigLayer | null = null;
  private fpsText: Phaser.GameObjects.Text | null = null; // RIG-BOARD-R12 Debug-only FPS and rig counts.
  private fpsAt = 0;
  /** SKA-R11 unsubscribe from the shared rig loader's eviction. */
  private offRigEvict: (() => void) | null = null;
  private deathHit = false; // ANIM-HAZ-RIG-R8 the last death played a rock/fence hit animation
  private bg?: Phaser.GameObjects.Image;

  constructor() { super('Game'); }

  // ANIM-SNAKE-R1 idempotent preload guard if GameScene starts without BootScene preload.
  preload(): void {
    if (x('gate') && run.pending && !run.ready) { run.fast = true; waitFor(this, 'run-assets', run.pending); return; }
    SnakeRig.preloadProps(this);
    if (SnakeRig.isWebGL(this)) skinRigLoaderOf(this)?.preloadInto(this); // SKA-R12 the equipped rig only; SKA-R10 never on Canvas
    HazardRigLayer.preload(this);
    BoardRigLayer.preload(this, PICKUP_KINDS); // RIG-BOARD-R10
    if (x('lean') && !this.textures.exists(hudIconKey('star'))) preloadHudIcons(this.load);
  }

  // GDD-13 scene owns presentation, frame time and input; core owns all rules.
  create(): void {
    this.balance = this.registry.get('balance') as Balance;
    this.session = this.registry.get('session') as Session;
    this.palette = currentPalette();
    this.reduced = reduceMotion();
    this.prev = null; this.beats = new HitBeats(motionFor(this), this.balance.motion); this.tel = telegraphCtx(this.balance, key => this.beats.scale(key));
    this.look = boardLook(1);
    this.cols = this.snapshot()?.board.cols ?? this.balance.board.cols; // GRID-R3 first grid; syncBoard() follows the snapshot after this
    this.zoomTween = null; this.shakeTween = null; this.place = new BoardPlacement();
    const cell = cellPx(this.cols);
    this.setBackground(this.look.biome);
    this.border = this.add.graphics().setName('board-border').setPosition(BOARD.x, BOARD.y);
    drawBoardFrame(this.border, this.look, BOARD.size, cell);
    const image = this.add.image(0, 0, buildBoardTexture(this, this.look, this.cols)).setOrigin(0);
    this.shadow = this.add.graphics();
    drawBoardShadow(this.shadow, this.look, BOARD.size, cell);
    this.board = this.add.container(BOARD.x, BOARD.y, [image, this.shadow]).setName('board');
    this.layers = {
      ground: this.add.graphics(), skinFx: this.add.graphics(), terrain: this.add.graphics(), hazards: this.add.graphics(), mango: this.add.graphics(),
      skills: this.add.graphics(), snake: this.add.graphics(), overlay: this.add.graphics(), effects: this.add.graphics(),
    };
    this.board.add(Object.values(this.layers));
    this.boardClip = this.add.graphics().setName('board-clip').setPosition(BOARD.x, BOARD.y).setVisible(false);
    this.drawClip(cell);
    this.board.setMask(this.boardClip.createGeometryMask());
    const juice = this.balance.juice;
    this.effects = new Effects(this, this.board, cell, this.reduced,
      { maxParticles: juice.perf.maxParticles, maxFloats: juice.perf.maxFloats, gulpMs: juice.gulpMs,
        ringMax: juice.events.ringMax, sparkleMax: juice.events.sparkleMax, overshoot: this.balance.motion.overshoot,
        sparkleRadius: juice.events.sparkleRadius, sparkleThickness: juice.events.sparkleThickness });
    this.skinFx = this.makeSkinFx(); // MEC-011-R22..R25
    this.jellyOpts = { state: this.jellyState, cfg: this.balance.ui.jellyBody, timeMs: 0, reduced: this.reduced, manaReady: false }; // BODY-JELLY-R10
    this.steer = new SteerFx(this, this.board, cell, this.balance.motion.d3, this.balance.motion.overshoot, this.reduced);
    const onSteer = (d: { dx: Step; dy: Step }): void => this.steer.chevron(d.dx, d.dy, this.time.now); // D3-R25
    this.events.on('steer', onSteer);
    this.capy = new CapyHead(this, this.board, this.layers.snake, this.balance.ui.capy, cell, this.reduced, this.time.now);
    this.snakeRig = null; this.useSnakeRig = false;
    this.hazardRig = null; this.useHazardRig = false;
    this.fpsText = typeof window !== 'undefined' && isDebug(window.location?.search ?? '')
      ? this.add.text(BOARD.x + 4, BOARD.y + 4, '', { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff', backgroundColor: '#000000aa' }).setDepth(10000).setName('debug-fps')
      : null;
    this.syncHeadMode();
    // SKA-R11 defensive: if the rig of this head is evicted, drop it and show the static head.
    this.offRigEvict = skinRigLoaderOf(this)?.onEvict(id => {
      if (this.snakeRig?.skin !== id) return;
      this.snakeRig.destroy(); this.snakeRig = null; this.useSnakeRig = false; this.capy.setVisible(true);
    }) ?? null;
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
      this.palette = currentPalette(); this.reduced = reduceMotion(); this.effects.setReduced(this.reduced); this.steer.setReduced(this.reduced);
      this.syncHeadMode();
      this.skinFx = this.makeSkinFx(); // MEC-011-R24
      this.lookStale = true; // texture rebuilt on the next draw
      drawBoardFrame(this.border.clear(), this.look, BOARD.size, cellPx(this.cols));
      this.setBackground(this.look.biome);
    };
    this.game.events.on('settings-closed', recolor);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, pause);
      this.game.events.off(Phaser.Core.Events.HIDDEN, hidden);
      this.game.events.off('settings-closed', recolor);
      this.events.off('steer', onSteer);
      this.effects.reset();
      this.beats.clear();
      this.offRigEvict?.(); this.offRigEvict = null;
      skinRigLoaderOf(this)?.detach(this); // SKA-R11 a stopped preload must not block the next one
      this.snakeRig?.destroy(); this.snakeRig = null; this.useSnakeRig = false;
      this.hazardRig?.destroy(); this.hazardRig = null; this.useHazardRig = false;
      this.boardRig?.destroy(); this.boardRig = null; // RIG-BOARD-R9
      this.board.clearMask(true);
    });
    enter(this, [], {}); // MOT-2-R11 camera fade-in; the P0 countdown is untouched
  }

  // Resets presentation for a new session run (the run itself is started by the menu scenes).
  startRun(): void {
    this.mangoBornAt = this.time.now;
    this.hadMango = false; this.sparkle = newSparkleClock(); // MOT-3-R11 the first mango of a run pops with a puff
    this.effects.reset();
    resetJellyBodyState(this.jellyState); // BODY-JELLY-R10
    this.skinFx = this.makeSkinFx();
    this.steer.reset();
    this.syncHeadMode();
    this.capy.reset(this.time.now);
    this.snakeRig?.reset();
    this.hazardRig?.reset();
    this.boardRig?.reset(); // RIG-BOARD-R9
    this.deathHit = false;
    this.clock = createClock();
    this.tweens.killTweensOf(this.board);
    this.zoomTween?.stop(); this.zoomTween = null; this.shakeTween?.stop(); this.shakeTween = null; this.place = new BoardPlacement();
    this.board.setScale(1); this.placeBoard();
  }

  trailPoint(x: number, y: number): void {
    if (!inBoard(x, y, BOARD)) return; // HUD-SKILL-R4 never draw trail marks outside the board
    if (this.flow.status === 'playing' || this.flow.status === 'waiting' || this.flow.status === 'countdown') this.steer.point(x, y, this.time.now);
  }

  trailEnd(): void { this.steer.endTrail(); }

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
    this.syncBoard(snapshot); // GRID-R3 before any fx of this frame: effects spawned below are already on the snapshot grid
    this.beats.play(telegraphEdges(this.prev, snapshot)); this.prev = snapshot;
    this.handleEvents(events, snapshot, time);
    this.derive(snapshot, events, dt);
    if (this.fpsText && time - this.fpsAt >= 500) {
      this.fpsAt = time;
      const fps = Math.round(this.game.loop.actualFps);
      const hazardLive = this.useHazardRig ? this.hazardRig?.liveCount ?? 0 : 0;
      this.fpsText.setText(`${fps} fps · ${hazardLive} rigs · ${this.boardRig?.liveCount ?? 0}/${this.boardRig?.fallbackCount ?? 0} board`);
    }
    this.events.emit('sim-events', events);
    if (snapshot.status === 'over' && this.flow.status !== 'over') {
      flowOver(this.flow);
      this.events.emit('run-over', snapshot);
    }
    this.effects.update(dt);
    this.draw(snapshot, time, dt);
  }

  private handleEvents(events: SimEvent[], snapshot: SimSnapshot, time: number): void {
    this.boardRig?.onEvents(events, snapshot); // RIG-BOARD-R9
    for (const event of events) {
      switch (event.type) {
        case 'ate': {
          this.capy.eat(this.time.now); this.snakeRig?.play('eat'); this.mangoBornAt = this.time.now; this.effects.clearSparkles();
          triggerGulp(this.jellyState, time, event.golden, this.balance.ui.jellyBody); // BODY-JELLY-R10
          const h = snapshot.snake[0];
          if (h) skinFxEat(this.skinFx, time, { x: h.x + 0.5, y: h.y + 0.5 }, Math.random); // MEC-011-R22 presentation RNG only
          break;
        }
        case 'rotted': this.mangoBornAt = this.time.now; this.effects.clearSparkles(); break;
        case 'died':
          this.capy.die(this.time.now); this.snakeRig?.play('dead');
          // ANIM-HAZ-RIG-R8 timed rock/fence die as 'rock'/'fence', fixed terrain as 'terrain'; the layer checks the hit cell really is a rig.
          this.deathHit = this.useHazardRig && (event.cause === 'rock' || event.cause === 'fence' || event.cause === 'terrain')
            && (this.hazardRig?.onDeathHit(event.x, event.y, snapshot.dir, this.time.now) ?? false);
          break;
        case 'shieldBroke': if (this.useHazardRig) this.hazardRig?.onShieldBroke(event.x, event.y, snapshot.dir, snapshot.timeMs); break; // ANIM-HAZ-RIG-R4
      }
    }
  }

  /** MOT-3-R11/R13 feedback derived from snapshot changes: mango (re)spawn puff + pop clock, golden sparkle driver. Render-side only. */
  private derive(s: SimSnapshot, events: readonly SimEvent[], dt: number): void {
    const spawn = mangoSpawnInput(this.hadMango, events, s.mango);
    this.hadMango = s.mango !== null;
    if (spawn) { this.mangoBornAt = this.time.now; this.events.emit('derived-juice', spawn); }
    const e = this.balance.juice.events, live = !this.reduced && this.flow.status === 'playing';
    const pt = sparkleStep(this.sparkle, dt, e.sparkleEveryMs, live && s.mango?.golden === true, s.mango, e.sparkleRingRadius);
    if (pt) this.playBoardFx([{ kind: 'sparkle', x: pt.x, y: pt.y, color: 'gold', lifeMs: e.sparkleLifeMs }], s.board);
  }

  // P3a-R1..R7 board-space juice arrives as plain visuals from the mapper (see juice/juiceMap.ts).
  // GRID-R3 `grid` = the grid the cell coordinates are on: an 'ate' emitted before a boardResized is moved by k onto the
  // current grid (syncBoard already ran this frame), then spawns at the current cell px.
  playBoardFx(list: readonly BoardVisual[], grid?: BoardSize): void {
    this.playBoardList(toGrid(list, grid ? (this.cols - grid.cols) / 2 : 0));
  }

  private playBoardList(list: readonly BoardVisual[]): void {
    const p = this.palette;
    for (const v of list) switch (v.kind) {
      case 'burst': this.effects.burst(v.x, v.y, colorOf(v.color, p), v.count, v.speed, v.lifeMs); break;
      case 'floatText': this.effects.floatText(v.x, v.y, v.points, v.big); break;
      case 'gulp': this.effects.gulp = 1; break;
      case 'snakePop': this.effects.snakePop(v.ms); break;
      case 'levelGlow': this.effects.glow(v.alpha, v.ms); break;
      case 'shake': this.shake(v.amplitudePx, v.ms); break;
      case 'tint': this.effects.setTint(colorOf(v.color, p), v.alpha, v.fadeMs, v.ms); break;
      case 'tintEnd': this.effects.clearTint(v.fadeMs); break;
      case 'biomeSweep': this.effects.sweep(boardLook(v.biome).groundA, v.alpha, v.ms, v.sweep); break;
      case 'ringPulse': this.effects.ringPulse(v.x, v.y, colorOf(v.color, p), v.scale, v.ms); break;
      case 'sparkle': this.effects.sparkle(v.x, v.y, colorOf(v.color, p), v.lifeMs); break;
      case 'turnTilt': this.effects.turnTilt(v.dx, v.dy, v.deg, v.ms); break;
    }
  }

  private shake(px: number, ms: number): void {
    // GRID-R6 shake writes only the shake part of the placement, so a running zoom composes with it
    this.shakeTween?.stop();
    const st = { x: this.place.shakeX, y: this.place.shakeY };
    const apply = (): void => { this.place.shakeX = st.x; this.place.shakeY = st.y; this.placeBoard(); };
    this.shakeTween = this.tweens.chain({ targets: st, tweens: shakeSteps(px, ms, apply), onComplete: () => { st.x = 0; st.y = 0; apply(); this.shakeTween = null; } });
  }

  // D3-R9 R6 dim screen background per biome, below the board (depth -1000).
  private setBackground(biome: number): void {
    this.bg?.destroy();
    this.bg = screenBackground(this, biome, true);
  }

  // MEC-011-R22..R25 / SKA-R9 / SKA-R10 skin FX follow the fallback matrix (Reduce Motion: none; non-WebGL: fewer particles).
  private makeSkinFx(): SkinFxState {
    const mode = skinAnimMode({ reduced: this.reduced, webgl: SnakeRig.isWebGL(this) }, this.balance.skinAnim);
    return createSkinFx(this.balance.juice.skinFx, skinEffects(activeSkin()), !mode.fx, mode.fxCountScale);
  }

  // ANIM-SNAKE-R7 / ANIM-CAT-R5 switch between Rigby2D head (snake/ginger/tuxedo) and CapyHead fallback based on WebGL, Reduce Motion, skin, and asset readiness.
  private syncHeadMode(): void {
    const skin = activeSkin();
    const wantRig = shouldUseSkinRig({
      isWebGL: SnakeRig.isWebGL(this),
      reduced: this.reduced,
      skin,
      rigLoaded: SnakeRig.isLoaded(this, skin),
    });
    if (this.snakeRig && this.snakeRig.skin !== skin) { // SKA-R11 never keep another skin's rig: it may be evicted
      this.snakeRig.destroy();
      this.snakeRig = null;
    }
    if (wantRig && !this.snakeRig && isRiggedSkin(skin)) {
      try {
        // SKA-R2 the run head never fidgets
        this.snakeRig = SnakeRig.create(this, this.board, this.layers.snake, this.balance.ui.snakeRig, this.balance.ui.capy.headCellScale, skin, { context: 'run' });
      } catch {
        this.snakeRig = null;
      }
    }
    this.useSnakeRig = wantRig && this.snakeRig !== null;
    this.snakeRig?.setVisible(this.useSnakeRig);
    this.capy.setVisible(!this.useSnakeRig);
    this.syncHazardRig();
    this.syncBoardRig();
  }

  // ANIM-HAZ-RIG-R1 Rigby2D rock/fence on WebGL with both rigs loaded and Reduce Motion off; otherwise procedural art.
  /** ANIM-HAZ-RIG-R8 Game Over card delay so the rock/fence hit animation plays first. */
  hazardDeathHoldMs(): number {
    return this.deathHit ? this.balance.ui.hazardRig.deathHoldMs : 0;
  }

  private syncHazardRig(): void {
    const want = HazardRigLayer.isWebGL(this) && !this.reduced && HazardRigLayer.isLoaded(this);
    if (want && !this.hazardRig) this.hazardRig = new HazardRigLayer(this, this.board, this.layers.hazards, this.balance);
    if (!want && this.hazardRig) { this.hazardRig.destroy(); this.hazardRig = null; }
    this.useHazardRig = want && this.hazardRig !== null;
  }

  // RIG-BOARD-R4 RIG-BOARD-R8 Insert pickups above the skill layer and recreate the layer after Reduce Motion.
  private syncBoardRig(): void {
    const want = BoardRigLayer.isWebGL(this) && !this.reduced;
    if (want && !this.boardRig) {
      const kinds = BoardRigLayer.loadedKinds(this, PICKUP_KINDS);
      this.boardRig = new BoardRigLayer(this, this.board, { items: this.layers.skills }, this.balance, kinds);
    }
    if (!want && this.boardRig) { this.boardRig.destroy(); this.boardRig = null; }
  }

  /** GRID-R3 the single place that reacts to a grid change: ground texture, frame, shadow, clip and the cell px of the board effects. */
  private onGrid(cols: number): void {
    const from = this.cols, cell = cellPx(cols);
    if (from !== undefined && from !== cols) {
      const k = (cols - from) / 2;
      this.effects.rebase(cellPx(from), cell, k); // GRID-R6 live effects (earlier frames only) ride the zoom with the board
      shiftSkinFx(this.skinFx, k);                 // skin sparks / leaves are in cell units: +k keeps them on their board spot
      this.zoomBoard(from, cols);
    }
    this.cols = cols;
    buildBoardTexture(this, this.look, cols);
    drawBoardFrame(this.border.clear(), this.look, BOARD.size, cell);
    drawBoardShadow(this.shadow.clear(), this.look, BOARD.size, cell);
    this.drawClip(cell);
    this.effects.setCell(cell); this.steer.setCell(cell); this.capy.setCell(cell);
  }

  /** GRID-R6 tween the board container from the old cell size to the new one (the sim does not wait); Reduce Motion snaps. */
  private zoomBoard(from: number, to: number): void {
    this.zoomTween?.stop();
    this.zoomTween = null;
    if (this.reduced) { this.applyZoom(1, 0); return; }
    const state = { t: 0 };
    const set = (t: number): void => { const v = resizeView(BOARD.size, from, to, t); this.applyZoom(v.scale, v.offset); };
    set(0);
    this.zoomTween = this.tweens.add({ targets: state, t: 1, duration: this.balance.ui.board.resizeMs, ease: Phaser.Math.Easing.Cubic.Out,
      onUpdate: () => set(state.t), onComplete: () => { set(1); this.zoomTween = null; } });
  }

  private applyZoom(scale: number, offset: number): void {
    this.place.zoom = offset; this.board.setScale(scale); this.placeBoard();
  }

  private placeBoard(): void { this.board.setPosition(this.place.x(BOARD.x), this.place.y(BOARD.y)); }

  private drawClip(cell: number): void {
    this.boardClip.clear().fillStyle(0xffffff).fillRoundedRect(0, 0, BOARD.size, BOARD.size, cell * FRAME.groundRadius);
  }

  /** GRID-R3 + GRID-R6 follow the snapshot's look and grid; one rebuild with the new look when a biome change moves both. */
  private syncBoard(snapshot: SimSnapshot): void {
    const lookChanged = this.lookStale || snapshot.biome !== this.look.biome;
    if (lookChanged) { this.look = boardLook(snapshot.biome); this.lookStale = false; this.setBackground(this.look.biome); }
    if (snapshot.board.cols !== this.cols) this.onGrid(snapshot.board.cols);
    else if (lookChanged) {
      drawBoardFrame(this.border.clear(), this.look, BOARD.size, cellPx(this.cols));
      buildBoardTexture(this, this.look, this.cols);
    }
  }

  private draw(snapshot: SimSnapshot, time: number, dtMs: number): void {
    // the frame and clip stay on the board rect: only shake moves them, never the zoom offset
    this.boardClip.setPosition(this.place.clipX(BOARD.x), this.place.clipY(BOARD.y));
    this.border.setPosition(this.place.clipX(BOARD.x), this.place.clipY(BOARD.y));
    const cell = cellPx(this.cols), p = this.palette;
    for (const layer of Object.values(this.layers)) layer.clear();
    drawTiles(this.layers.ground, snapshot.tiles, cell, this.tel, this.reduced, this.look);
    const tail = snapshot.snake[snapshot.snake.length - 1];
    if (tail) { this.tailPt.x = tail.x + 0.5; this.tailPt.y = tail.y + 0.5; skinFxTrail(this.skinFx, time, this.tailPt, this.flow.status === 'playing', Math.random); } // MEC-011-R23 presentation RNG only
    drawSkinFx(this.layers.skinFx, skinFxStep(this.skinFx, time), time, cell); // MEC-011-R22/R23/R24
    drawTerrains(this.layers.terrain, snapshot.terrains, cell, this.look, this.balance, this.reduced, this.tel);
    drawFixedTerrain(this.layers.hazards, snapshot.fixedTerrain, cell, this.look, this.balance, this.reduced, this.tel, this.useHazardRig);
    drawHazards(this.layers.hazards, snapshot.hazards, cell, this.look, this.balance, this.reduced, this.tel, this.useHazardRig);
    if (this.useHazardRig) this.hazardRig?.sync(snapshot, cell, this.time.now);
    drawCycles(this.layers.hazards, snapshot, cell, this.tel, this.reduced, this.look);
    drawMovers(this.layers.hazards, snapshot, cell, this.tel, this.reduced, this.look);
    drawBlasts(this.layers.hazards, snapshot, cell, this.tel, this.reduced, this.look);
    drawShrink(this.layers.hazards, snapshot, cell, time, this.tel, this.reduced, this.look);
    // RIG-BOARD-R6 ANIM-PICKUP-R2 ANIM-PICKUP-R5 Sync pickup poses before drawing fallbacks while keeping the existing juice.
    this.boardRig?.sync(snapshot, cell);
    const mo = this.balance.motion;
    drawMango(this.layers.mango, snapshot, cell, p, this.look, time, this.reduced, mangoGrow(time, this.mangoBornAt, mo.popInMs, mo.overshoot, mo.popFromScale), this.boardRig?.rigged);
    drawSkillObjects(this.layers.skills, snapshot, cell, p, this.look, this.balance, time, this.boardRig?.rigged);
    this.jellyOpts.timeMs = time;
    this.jellyOpts.reduced = this.reduced;
    this.jellyOpts.manaReady = snapshot.skills.some(sk => sk.id !== null && sk.affordable && !sk.active);
    drawSnake(this.layers.snake, snapshot, cell, this.look, Math.max(this.effects.gulp, this.effects.pop), this.balance.ui.capy.headCellScale, false,
      this.effects.turnBulge * (this.balance.juice.events.turnBodyBulge - 1), this.jellyOpts);
    const blink = invulnAlpha(snapshot.invuln, time, this.reduced, this.balance.ui); // MEC-019-R7
    this.layers.snake.setAlpha(blink);
    if (this.useSnakeRig && this.snakeRig) {
      this.snakeRig.setAlpha(blink);
      this.snakeRig.update(snapshot, dtMs, cell, this.effects.turnDeg, this.flow.status === 'paused');
    } else {
      this.capy.setAlpha(blink);
      this.capy.update(snapshot, time, cell, this.effects.turnDeg);
    }
    drawSkillOverlay(this.layers.overlay, snapshot, cell, BOARD.size);
    drawIceArrow(this.layers.overlay, snapshot, cell, this.look);
    this.effects.draw(this.layers.effects, p);
    const h = snapshot.snake[0];
    if (h) { this.headPt.x = (h.x + 0.5) * cell; this.headPt.y = (h.y + 0.5) * cell; }
    this.steer.update(time, h ? this.headPt : null);
  }
}
