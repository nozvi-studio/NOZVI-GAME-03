// ANIM-SNAKE-R13 / ANIM-CAT-R5 centered Rigby2D dead clip under the Game Over card: Phaser dim + unzoomed rig aligned to the DOM hero slot.
import Phaser from 'phaser';
import { SnakeRig } from '../art/snakeRig';
import { metaHeroPlacement, resolveSkinRigConfig, type RiggedSkinId } from '../art/snakeRigModel';
import type { GameBalance } from '../config/gameBalance';
import { RENDER_SCALE } from '../layout';
import type { StageRect } from '../dom/stageSync';

/** Render order only: the Game Over dim and rig sit above every HUD object. */
const DEATH_HERO_DEPTH = 10_000;

export class DeathHero {
  private rig: SnakeRig | null = null;
  private dim: Phaser.GameObjects.Rectangle | null = null;
  private slot: (() => StageRect) | null = null;

  constructor(private readonly scene: Phaser.Scene, private readonly balance: GameBalance) {}

  /** Replaces a hero already shown; a rig that cannot be made leaves nothing behind. */
  show(readRect: () => StageRect, skin: RiggedSkinId): void {
    this.destroy();
    const cfg = resolveSkinRigConfig(this.balance.ui.snakeRig, skin);
    const { w, h } = this.view();
    try {
      this.dim = this.scene.add.rectangle(0, 0, w, h, cfg.deathDimColor, cfg.deathDimAlpha)
        .setOrigin(0).setScrollFactor(0).setDepth(DEATH_HERO_DEPTH);
      this.rig = SnakeRig.createOverlay(this.scene, cfg, skin);
      (this.rig.rig as unknown as { setDepth?(d: number): unknown }).setDepth?.(DEATH_HERO_DEPTH + 1);
      this.rig.setVisible(false);
      this.rig.play('dead');
    } catch {
      this.destroy();
      return;
    }
    this.slot = readRect;
    this.sync(0, 0);
    this.scene.events.on(Phaser.Scenes.Events.UPDATE, this.sync, this);
  }

  /** Safe to call again, and before anything was shown. */
  destroy(): void {
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.sync, this);
    this.rig?.destroy();
    this.rig = null;
    this.dim?.destroy();
    this.dim = null;
    this.slot = null;
  }

  /** D3-R7b the whole canvas in scene coordinates. */
  private view(): { w: number; h: number } {
    const cam = this.scene.cameras.main;
    return { w: cam.width / RENDER_SCALE, h: cam.height / RENDER_SCALE };
  }

  private sync(_time: number, delta: number): void {
    if (!this.rig || !this.slot) return;
    const dt = Number.isFinite(delta) ? Math.min(Math.max(0, delta), this.balance.flow.maxFrameDeltaMs) : 0;
    const { w, h } = this.view();
    const canvasRect = this.scene.game.canvas?.getBoundingClientRect?.();
    const place = metaHeroPlacement(this.slot(), canvasRect, w, h, this.balance.ui.snakeRig, this.rig.bounds);
    if (!place.visible) {
      this.rig.setVisible(false);
      return;
    }
    this.rig.setVisible(true);
    this.rig.updateOverlay(dt, place.x, place.feetY, place.scale);
  }
}
