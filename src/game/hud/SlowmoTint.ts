import type Phaser from 'phaser';
import { BOARD, HEIGHT, WIDTH } from '../layout';
import { TOKENS, toInt } from '../uiTokens';
import { ui } from '../ui/layout';

// SkillActiveD2 slow-mo tint metrics in mockup px (moved unchanged from the removed banner layer).
const M = { tint: { radius: 20, ring: 4, ringAlpha: 0.8, inset: 2, ringInset: 6 } } as const;

// P3b2-R11 slow-mo tint over the screen and board while Slow-mo is active; drawn once, only its visibility changes.
export class SlowmoTint {
  private readonly tint: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.tint = scene.add.graphics().setName('slowmo-tint').setVisible(false);
    this.drawTint();
  }

  set(on: boolean): void { this.tint.setVisible(on); }

  private drawTint(): void {
    const m = M.tint, r = ui(m.radius), ins = ui(m.inset);
    this.tint.fillStyle(toInt(TOKENS.hud.slowTint), TOKENS.hud.slowTintAlpha).fillRect(0, 0, WIDTH, HEIGHT)
      .fillStyle(toInt(TOKENS.hud.slowTint), TOKENS.hud.slowBoardAlpha).fillRoundedRect(BOARD.x, BOARD.y, BOARD.size, BOARD.size, r)
      .lineStyle(ui(m.ring), toInt(TOKENS.hud.ring), m.ringAlpha).strokeRoundedRect(BOARD.x + ins, BOARD.y + ins, BOARD.size - 2 * ins, BOARD.size - 2 * ins, r - ui(m.ringInset) / 3);
  }
}
