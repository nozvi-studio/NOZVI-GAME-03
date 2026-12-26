// META3-R38 the canvas pedestal behind the live hero rig, drawn by the unzoomed hero camera.
import Phaser from 'phaser';
import type { MetaPedestalPlacement } from '../art/snakeRigModel';
import type { MetaHeroSlot } from '../dom/uiBridge';

// META3-R38 canvas pedestal look (mirrors the DOM disc in screens.css): lip / rim colours and fractions of the ellipse.
const PEDESTAL_DEPTH = -1;
const PEDESTAL_LIP_COLOR = 0x083236;
const PEDESTAL_RIM_COLOR = 0x0a4a50;
const PEDESTAL_LIGHT_COLOR = 0xecfff8;
const PEDESTAL_LIGHT_ALPHA = 0.6;
const PEDESTAL_LIP_FRAC = 0.35;
const PEDESTAL_BODY_FRAC = 0.94;
const PEDESTAL_LIGHT_FRAC = 0.55;
const PEDESTAL_LIGHT_LIFT_FRAC = 0.12;

export class HeroPedestal {
  /** Created once, redrawn only when size or tint change. */
  private graphics: Phaser.GameObjects.Graphics | null = null;
  private key = '';

  constructor(private readonly scene: Phaser.Scene) {}

  /** META3-R38 draw / place the pedestal behind the live rig; only while the slot asks for one (Home asks for none). */
  update(place: MetaPedestalPlacement, slot: MetaHeroSlot | null): void {
    const tint = slot?.readPedestalTint?.() ?? null;
    if (tint === null || !place.visible || typeof this.scene.add?.graphics !== 'function') {
      this.hide();
      return;
    }
    if (!this.graphics) {
      const g = this.scene.add.graphics();
      g.setDepth(PEDESTAL_DEPTH); // below the rig (depth 0)
      this.scene.cameras.main.ignore(g); // drawn by the unzoomed hero camera only
      this.graphics = g;
      this.key = '';
    }
    const key = `${Math.round(place.width)}x${Math.round(place.height)}:${tint}`;
    if (key !== this.key) {
      this.key = key;
      this.draw(this.graphics, place.width, place.height, tint);
    }
    this.graphics.setPosition(place.x, place.topY + place.height / 2);
    this.graphics.setVisible(true);
  }

  hide(): void {
    this.graphics?.setVisible(false);
  }

  destroy(): void {
    this.graphics?.destroy();
    this.graphics = null;
    this.key = '';
  }

  /** META3-R38 same look as the DOM disc: hard lower lip, rim, tinted body, light top. Local origin = the ellipse centre. */
  private draw(g: Phaser.GameObjects.Graphics, w: number, h: number, tint: number): void {
    const lip = h * PEDESTAL_LIP_FRAC;
    g.clear();
    g.fillStyle(PEDESTAL_LIP_COLOR, 1);
    g.fillEllipse(0, lip, w, h);
    g.fillStyle(PEDESTAL_RIM_COLOR, 1);
    g.fillEllipse(0, 0, w, h);
    g.fillStyle(tint, 1);
    g.fillEllipse(0, 0, w * PEDESTAL_BODY_FRAC, h * PEDESTAL_BODY_FRAC);
    g.fillStyle(PEDESTAL_LIGHT_COLOR, PEDESTAL_LIGHT_ALPHA);
    g.fillEllipse(0, -h * PEDESTAL_LIGHT_LIFT_FRAC, w * PEDESTAL_LIGHT_FRAC, h * PEDESTAL_LIGHT_FRAC);
  }
}
