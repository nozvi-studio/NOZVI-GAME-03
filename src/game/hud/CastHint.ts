// ONB-R23 the double-tap hint of the second run: the lit left half, two rings, the hand and its words.
// Drawn once; a frame only changes alpha, scale, position and visibility. Nothing here takes a tap (HUD-SKILL-R4).
import type Phaser from 'phaser';
import type { GameBalance } from '../config/gameBalance';
import { t } from '../text';
import { d3 } from '../ui/layout';
import { FONT_UI, TOKENS, toInt } from '../uiTokens';
import { castHintPose } from './castHintModel';
import { castHintPlacement, D3_RUN, type CastHintPlace, type D3HudLayout } from './d3HudLayout';
import { SWIPE_HAND_KEY } from './hudIcons';
import { TextFit } from './hudImage';

/** From the mockup (d4/onboarding/guide.html), D3 px: the lit half fades to the right, its edge is dashed. */
const HALF = { leftAlpha: 0.42, rightAlpha: 0.16, edge: 3, edgeAlpha: 0.6, dash: 9, gap: 6 } as const;
const RING = { line: 4 } as const;
const BUBBLE = { font: 18, minFont: 12, padX: 18, border: 3, radius: 18 } as const;

export class CastHint {
  private readonly root: Phaser.GameObjects.Container;
  private readonly side: Phaser.GameObjects.Graphics;
  private readonly rings: readonly [Phaser.GameObjects.Graphics, Phaser.GameObjects.Graphics];
  private readonly hand: Phaser.GameObjects.Image;
  private readonly bubble: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly fit: TextFit;
  private readonly place: CastHintPlace;
  private readonly loopMs: number;
  private on = false;
  private since: number | null = null;

  constructor(private readonly scene: Phaser.Scene, layout: D3HudLayout) {
    this.place = castHintPlacement(layout);
    this.loopMs = (scene.registry.get('balance') as GameBalance).motion.d3.castHintLoopMs;
    this.side = this.drawSide();
    this.rings = [this.drawRing(), this.drawRing()];
    this.hand = scene.add.image(0, 0, '').setOrigin(D3_RUN.castHint.pivotX, 0).setAngle(-D3_RUN.castHint.tilt)
      .setName('cast-hint-hand').setVisible(false);
    this.bubble = scene.add.graphics().setName('cast-hint-bubble');
    const style = { fontFamily: FONT_UI, fontSize: `${d3(BUBBLE.font)}px`, fontStyle: '900', color: TOKENS.d4run.hud.border };
    this.label = scene.add.text(0, 0, '', style).setOrigin(0.5).setName('cast-hint-text');
    this.fit = new TextFit(this.label, d3(BUBBLE.font), d3(BUBBLE.minFont));
    this.root = scene.add.container(0, 0, [this.side, ...this.rings, this.hand, this.bubble, this.label])
      .setName('cast-hint').setVisible(false);
    this.relabel();
  }

  show(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    this.since = null; // the loop starts over each time it appears
    this.root.setVisible(on);
  }

  /** The bubble is drawn again only for other words: Settings can change the language over a paused run. */
  relabel(): void {
    const text = t('hud.castHint');
    if (text === this.label.text) return;
    this.label.setText(text);
    this.fit.fit(text, d3(D3_RUN.castHint.bubbleMaxW - 2 * (BUBBLE.padX + BUBBLE.border)));
    this.drawBubble();
  }

  tick(now: number): void {
    if (!this.on) return;
    // PLAY does not wait for a slow download of the picture
    if (!this.hand.visible && this.scene.textures.exists(SWIPE_HAND_KEY)) this.hand.setTexture(SWIPE_HAND_KEY).setVisible(true);
    this.since ??= now;
    const p = castHintPose(now - this.since, this.loopMs);
    this.side.setAlpha(p.glow);
    this.rings[0].setScale(p.ringScale).setAlpha(p.ringAlpha);
    this.rings[1].setScale(p.ring2Scale).setAlpha(p.ring2Alpha);
    this.poseHand(p.lift, p.handScale);
  }

  private poseHand(lift: number, k: number): void {
    const { x, y, w, h } = this.place.hand, tilt = D3_RUN.castHint.tilt * Math.PI / 180;
    this.hand.setPosition(d3(x + lift * Math.sin(tilt)), d3(y + lift * Math.cos(tilt))).setDisplaySize(d3(w * k), d3(h * k));
  }

  private drawSide(): Phaser.GameObjects.Graphics {
    const { x, y, w, h } = this.place.side, blue = toInt(TOKENS.d4run.castHint.half), a = HALF.leftAlpha, b = HALF.rightAlpha;
    const g = this.scene.add.graphics().setName('cast-hint-side');
    g.fillStyle(blue, (a + b) / 2); // the canvas renderer has no gradient and keeps this
    g.fillGradientStyle(blue, blue, blue, blue, a, b, a, b);
    g.fillRect(d3(x), d3(y), d3(w), d3(h));
    g.fillStyle(toInt(TOKENS.d4run.hud.surface), HALF.edgeAlpha);
    for (let top = y; top < y + h; top += HALF.dash + HALF.gap)
      g.fillRect(d3(x + w - HALF.edge), d3(top), d3(HALF.edge), d3(Math.min(HALF.dash, y + h - top)));
    return g;
  }

  private drawRing(): Phaser.GameObjects.Graphics {
    const { x, y } = this.place.tap, g = this.scene.add.graphics().setName('cast-hint-ring');
    g.lineStyle(d3(RING.line), toInt(TOKENS.d4run.hud.surface), 1);
    g.strokeCircle(0, 0, d3((D3_RUN.castHint.ringD - RING.line) / 2));
    return g.setPosition(d3(x), d3(y)).setAlpha(0);
  }

  /** As wide as its words and kept inside the canvas. */
  private drawBubble(): void {
    const C = D3_RUN.castHint, { cx, y, h } = this.place.bubble, b = d3(BUBBLE.border);
    const width = this.label.width + d3(2 * (BUBBLE.padX + BUBBLE.border)), height = d3(h);
    const x = Math.max(d3(C.edge) + width / 2, Math.min(d3(cx), d3(C.bubbleRight) - width / 2));
    const middle = d3(y + h / 2);
    this.label.setPosition(x, middle);
    this.bubble.setPosition(x, middle).clear();
    this.bubble.fillStyle(toInt(TOKENS.d4run.hud.surface), 1);
    this.bubble.fillRoundedRect(-width / 2, -height / 2, width, height, d3(BUBBLE.radius));
    this.bubble.lineStyle(b, toInt(TOKENS.d4run.hud.border), 1);
    this.bubble.strokeRoundedRect(-width / 2 + b / 2, -height / 2 + b / 2, width - b, height - b, d3(BUBBLE.radius) - b / 2);
  }
}
