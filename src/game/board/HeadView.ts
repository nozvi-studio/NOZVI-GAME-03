// The head of the snake: the static capy face or the live Rigby2D rig, and which of the two shows.
import type Phaser from 'phaser';
import type { SimSnapshot } from '../../core';
import { CapyHead } from '../art/capyHead';
import { skinRigLoaderOf } from '../art/skinRigLoader';
import { activeSkin } from '../art/skins';
import { SnakeRig } from '../art/snakeRig';
import { isRiggedSkin, shouldUseSkinRig } from '../art/snakeRigModel';
import type { GameBalance } from '../config/gameBalance';
import type { FadePart } from '../render/SnakeFade';

export class HeadView {
  private readonly capy: CapyHead;
  private snakeRig: SnakeRig | null = null;
  private useSnakeRig = false;
  /** SKA-R11 unsubscribe from the shared rig loader's eviction. */
  private offRigEvict: (() => void) | null = null;

  /** `layer` is the snake's body layer: the capy face sits right above it. */
  constructor(private readonly scene: Phaser.Scene, private readonly board: Phaser.GameObjects.Container,
    private readonly layer: Phaser.GameObjects.Graphics, private readonly balance: GameBalance, cell: number, reduced: boolean) {
    this.capy = new CapyHead(scene, board, layer, balance.ui.capy, cell, reduced, scene.time.now);
  }

  // ANIM-SNAKE-R7 / ANIM-CAT-R5 switch between Rigby2D head (snake/ginger/tuxedo) and CapyHead fallback based on WebGL, Reduce Motion, skin, and asset readiness.
  sync(reduced: boolean): void {
    const skin = activeSkin();
    const wantRig = shouldUseSkinRig({
      isWebGL: SnakeRig.isWebGL(this.scene),
      reduced,
      skin,
      rigLoaded: SnakeRig.isLoaded(this.scene, skin),
    });
    if (this.snakeRig && this.snakeRig.skin !== skin) { // SKA-R11 never keep another skin's rig: it may be evicted
      this.snakeRig.destroy();
      this.snakeRig = null;
    }
    if (wantRig && !this.snakeRig && isRiggedSkin(skin)) {
      try {
        // SKA-R2 the run head never fidgets
        this.snakeRig = SnakeRig.create(this.scene, this.board, this.layer, this.balance.ui.snakeRig, this.balance.ui.capy.headCellScale, skin, { context: 'run' });
      } catch {
        this.snakeRig = null;
      }
    }
    this.useSnakeRig = wantRig && this.snakeRig !== null;
    this.capy.setReduced(reduced);
    this.snakeRig?.setVisible(this.useSnakeRig);
    this.capy.setVisible(!this.useSnakeRig);
  }

  /** SKA-R11 defensive: if the rig of this head is evicted, drop it and show the static head. */
  watchEviction(): void {
    this.offRigEvict = skinRigLoaderOf(this.scene)?.onEvict(id => {
      if (this.snakeRig?.skin !== id) return;
      this.dropRig();
      this.capy.setVisible(true);
    }) ?? null;
  }

  reset(): void {
    this.capy.reset(this.scene.time.now);
    this.snakeRig?.reset();
  }

  eat(): void {
    this.capy.eat(this.scene.time.now);
    this.snakeRig?.play('eat');
  }

  die(): void {
    this.capy.die(this.scene.time.now);
    this.snakeRig?.play('dead');
  }

  /** GRID-R3 head scale follows the current grid. */
  setCell(px: number): void {
    this.capy.setCell(px);
  }

  /** MEC-019-R7 what draws the head now, bottom first.
   * The blink fades it together with the body and leaves it at alpha 0 until the next `draw`. */
  get parts(): readonly FadePart[] {
    return this.useSnakeRig && this.snakeRig ? this.snakeRig.parts : [this.capy.image];
  }

  draw(snapshot: SimSnapshot, time: number, dtMs: number, cell: number, tiltDeg: number, paused: boolean): void {
    if (this.useSnakeRig && this.snakeRig) {
      this.snakeRig.setAlpha(1);
      this.snakeRig.update(snapshot, dtMs, cell, tiltDeg, paused);
    } else {
      this.capy.setAlpha(1);
      this.capy.update(snapshot, time, cell, tiltDeg);
    }
  }

  /** The rig goes now, before its textures; the capy face goes with the scene's display list. */
  destroy(): void {
    this.offRigEvict?.();
    this.offRigEvict = null;
    skinRigLoaderOf(this.scene)?.detach(this.scene); // SKA-R11 a stopped preload must not block the next one
    this.dropRig();
  }

  private dropRig(): void {
    this.snakeRig?.destroy();
    this.snakeRig = null;
    this.useSnakeRig = false;
  }
}
