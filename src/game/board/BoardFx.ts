// Feedback on the board: effects, skin particles, swipe trail and chevron, and the cues derived from snapshot changes.
import type Phaser from 'phaser';
import type { BoardSize, SimEvent, SimSnapshot, Step } from '../../core';
import { skinAnimMode } from '../art/skinAnimMode';
import { activeSkin, skinEffects } from '../art/skins';
import { SnakeRig } from '../art/snakeRig';
import type { GameBalance } from '../config/gameBalance';
import { cellPx } from '../layout';
import { colorOf } from '../juice/colors';
import { mangoSpawnInput, newSparkleClock, sparkleStep } from '../juice/derived';
import { toGrid } from '../juice/juiceMap';
import type { BoardVisual, JuiceInput } from '../juice/types';
import { boardLook } from '../render/biomePalette';
import { Effects } from '../render/effects';
import { SteerFx } from '../render/steerFx';
import { createSkinFx, shiftSkinFx, skinFxEat, type SkinFxState } from '../render/skinFxModel';
import type { BoardPrefs, BoardView } from './BoardView';

export class BoardFx {
  readonly effects: Effects;
  readonly steer: SteerFx;
  skinFx: SkinFxState;
  /** MOT-3-R11 when the mango on the board appeared: its pop-in runs from here. */
  mangoBornAt = 0;
  private hadMango = false;
  private sparkle = newSparkleClock();
  private readonly onSteer: (d: { dx: Step; dy: Step }) => void;
  private destroyed = false;

  constructor(private readonly scene: Phaser.Scene, private readonly view: BoardView,
    private readonly prefs: BoardPrefs, private readonly balance: GameBalance) {
    const cell = cellPx(view.cols), juice = balance.juice;
    this.effects = new Effects(scene, view.container, cell, prefs.reduced, {
      maxParticles: juice.perf.maxParticles,
      maxFloats: juice.perf.maxFloats,
      gulpMs: juice.gulpMs,
      ringMax: juice.events.ringMax,
      sparkleMax: juice.events.sparkleMax,
      overshoot: balance.motion.overshoot,
      sparkleRadius: juice.events.sparkleRadius,
      sparkleThickness: juice.events.sparkleThickness,
    });
    this.skinFx = this.makeSkinFx(); // MEC-011-R22..R25
    this.steer = new SteerFx(scene, view.container, cell, balance.motion.d3, balance.motion.overshoot, prefs.reduced);
    this.onSteer = d => this.steer.chevron(d.dx, d.dy, scene.time.now); // D3-R25
    scene.events.on('steer', this.onSteer);
  }

  /** A new run: no live effects, and the first mango pops in (MOT-3-R11). */
  reset(): void {
    this.mangoBornAt = this.scene.time.now;
    this.hadMango = false;
    this.sparkle = newSparkleClock();
    this.effects.reset();
    this.resetSkinFx();
    this.steer.reset();
  }

  setReduced(reduced: boolean): void {
    this.effects.setReduced(reduced);
    this.steer.setReduced(reduced);
  }

  resetSkinFx(): void {
    this.skinFx = this.makeSkinFx(); // MEC-011-R24
  }

  /** GRID-R6 live effects (earlier frames only) ride the zoom with the board; skin sparks / leaves are in cell units. */
  regrid(from: number, to: number): void {
    const k = (to - from) / 2;
    this.effects.rebase(cellPx(from), cellPx(to), k);
    shiftSkinFx(this.skinFx, k); // +k keeps them on their board spot
  }

  setCell(px: number): void {
    this.effects.setCell(px);
    this.steer.setCell(px);
  }

  /** The mango was eaten or rotted: the next one pops in. */
  newMango(): void {
    this.mangoBornAt = this.scene.time.now;
    this.effects.clearSparkles();
  }

  skinEat(time: number, snapshot: SimSnapshot): void {
    const h = snapshot.snake[0];
    if (h) skinFxEat(this.skinFx, time, { x: h.x + 0.5, y: h.y + 0.5 }, Math.random); // MEC-011-R22 presentation RNG only
  }

  /** MOT-3-R11 the mango (re)spawn cue of this frame, or null. Render-side only. */
  mangoSpawn(s: SimSnapshot, events: readonly SimEvent[]): JuiceInput | null {
    const spawn = mangoSpawnInput(this.hadMango, events, s.mango);
    this.hadMango = s.mango !== null;
    if (spawn) this.mangoBornAt = this.scene.time.now;
    return spawn;
  }

  /** MOT-3-R13 golden sparkle driver. Render-side only. */
  goldenSparkle(s: SimSnapshot, dt: number, playing: boolean): void {
    const e = this.balance.juice.events, live = !this.prefs.reduced && playing;
    const pt = sparkleStep(this.sparkle, dt, e.sparkleEveryMs, live && s.mango?.golden === true, s.mango, e.sparkleRingRadius);
    if (pt) this.play([{ kind: 'sparkle', x: pt.x, y: pt.y, color: 'gold', lifeMs: e.sparkleLifeMs }], s.board);
  }

  // P3a-R1..R7 board-space juice arrives as plain visuals from the mapper (see juice/juiceMap.ts).
  // GRID-R3 `grid` = the grid the cell coordinates are on: an 'ate' emitted before a boardResized is moved by k onto the
  // current grid (the view already synced this frame), then spawns at the current cell px.
  play(list: readonly BoardVisual[], grid?: BoardSize): void {
    this.playList(toGrid(list, grid ? (this.view.cols - grid.cols) / 2 : 0));
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.events.off('steer', this.onSteer);
    this.effects.reset();
  }

  private playList(list: readonly BoardVisual[]): void {
    const p = this.prefs.palette;
    for (const v of list) {
      switch (v.kind) {
        case 'burst':
          this.effects.burst(v.x, v.y, colorOf(v.color, p), v.count, v.speed, v.lifeMs);
          break;
        case 'floatText':
          this.effects.floatText(v.x, v.y, v.points, v.big);
          break;
        case 'gulp':
          this.effects.gulp = 1;
          break;
        case 'snakePop':
          this.effects.snakePop(v.ms);
          break;
        case 'levelGlow':
          this.effects.glow(v.alpha, v.ms);
          break;
        case 'shake':
          this.view.shake(v.amplitudePx, v.ms);
          break;
        case 'tint':
          this.effects.setTint(colorOf(v.color, p), v.alpha, v.fadeMs, v.ms);
          break;
        case 'tintEnd':
          this.effects.clearTint(v.fadeMs);
          break;
        case 'biomeSweep':
          this.effects.sweep(boardLook(v.biome).groundA, v.alpha, v.ms, v.sweep);
          break;
        case 'ringPulse':
          this.effects.ringPulse(v.x, v.y, colorOf(v.color, p), v.scale, v.ms);
          break;
        case 'sparkle':
          this.effects.sparkle(v.x, v.y, colorOf(v.color, p), v.lifeMs);
          break;
        case 'turnTilt':
          this.effects.turnTilt(v.dx, v.dy, v.deg, v.ms);
          break;
      }
    }
  }

  // MEC-011-R22..R25 / SKA-R9 / SKA-R10 skin FX follow the fallback matrix (Reduce Motion: none; non-WebGL: fewer particles).
  private makeSkinFx(): SkinFxState {
    const mode = skinAnimMode({ reduced: this.prefs.reduced, webgl: SnakeRig.isWebGL(this.scene) }, this.balance.skinAnim);
    return createSkinFx(this.balance.juice.skinFx, skinEffects(activeSkin()), !mode.fx, mode.fxCountScale);
  }
}
