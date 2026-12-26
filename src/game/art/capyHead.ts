import type Phaser from 'phaser';
import type { SimSnapshot } from '../../core';
import { snakeHeadPoint } from '../render/snake';
import { headKey, CAPY_SIZES, type CapyExpression } from './capyRig';
import { activeSkin } from './skins';
import { capyDie, capyEat, capyPose, createCapyAnim, type CapyAnimConfig, type CapyAnimState } from './capyPose';

const rnd = (): number => Math.random(); // presentation-only blink timing, never the sim RNG

// ART-001 front-facing capy face drawn over the snake head (position follows; the face never rotates with direction).
export class CapyHead {
  readonly image: Phaser.GameObjects.Image;
  private state: CapyAnimState;
  private base: number;
  private shown = true;
  private loaded = true;

  constructor(private readonly scene: Phaser.Scene, board: Phaser.GameObjects.Container, afterLayer: Phaser.GameObjects.GameObject,
    private readonly cfg: CapyAnimConfig, cell: number, private reduced: boolean, now: number) {
    this.image = scene.add.image(0, 0, headKey(activeSkin(), 'idle', 'board')).setOrigin(0.5).setName('capy-head');
    this.show('idle');
    board.addAt(this.image, board.getIndex(afterLayer) + 1);
    this.base = (cell * cfg.headCellScale) / CAPY_SIZES.board;
    this.state = createCapyAnim(now, cfg, rnd, activeSkin());
  }

  /** GRID-R3 head scale follows the current grid. */
  setCell(px: number): void { this.base = (px * this.cfg.headCellScale) / CAPY_SIZES.board; }

  setReduced(on: boolean): void { this.reduced = on; } // TI-58 Reduce Motion can change during a pause
  setAlpha(a: number): void { this.image.setAlpha(a); } // MEC-019-R7 invulnerable blink; nothing else sets this image's alpha
  setVisible(v: boolean): void { this.shown = v; this.image.setVisible(v && this.loaded); } // ANIM-SNAKE-R7 hidden when Rigby2D snake head is active

  /** ASSET-R8 a run may start before its head has arrived: no head for a moment, never Phaser's missing-texture box. */
  private show(expression: CapyExpression): void {
    const key = headKey(activeSkin(), expression, 'board');
    this.loaded = this.scene.textures.exists(key);
    if (this.loaded) this.image.setTexture(key);
    this.image.setVisible(this.shown && this.loaded);
  }

  eat(now: number): void { this.state = capyEat(this.state, now); }
  die(now: number): void { this.state = capyDie(this.state, now); }
  reset(now: number): void { this.state = createCapyAnim(now, this.cfg, rnd, activeSkin()); }

  update(s: SimSnapshot, now: number, cell: number, tiltDeg = 0): void {
    const { state, pose } = capyPose(this.state, now, this.cfg, this.reduced, rnd);
    this.state = state;
    const pt = snakeHeadPoint(s, cell);
    this.show(pose.expression);
    const k = CAPY_SIZES.board / (this.image.width || CAPY_SIZES.board); // SKA-W1-R13 a 512 px still draws at the same on-screen size as a 96 px svg head
    this.image.setPosition(pt.x, pt.y + pose.dy)
      .setScale(this.base * k * pose.scaleX, this.base * k * pose.scaleY)
      .setAngle(pose.rotationDeg + tiltDeg); // MOT-3-R12 turn tilt (0 when reduced: Effects never sets it)
  }
}
