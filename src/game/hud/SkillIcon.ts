// RUN-LOOK-R7 R8 one skill's picture: asleep, awake or running, with its motion. Static with Reduce Motion.
import type Phaser from 'phaser';
import type { SkillId } from '../../core';
import type { SkillIconMotion } from '../config/types';
import { reduceMotion } from '../render/palette';
import { d3 } from '../ui/layout';
import { TOKENS, toInt } from '../uiTokens';
import type { SkillState } from './hudModel';
import type { HudImage } from './hudImage';
import { CLOCK, SKILL_LAYERS, SKILL_PARTS, skillPartKey } from './skillArt';

type Tween = Phaser.Types.Tweens.TweenBuilderConfig;
const GLOW = { bright: 0.9, dim: 0.35 } as const;
/** Falling mangoes, in D3 px from their rest place. */
const FALL = { from: -16, to: 20 } as const;
const ROCK_DEG = 7;
const SLASH = { w: 44, h: 5, angle: -38, drawn: 0.45 } as const;
const MAX_LAYERS = 3;

export class SkillIcon {
  readonly container: Phaser.GameObjects.Container;
  readonly slash: Phaser.GameObjects.Graphics;
  private readonly layers: HudImage[];
  private readonly hands: Phaser.GameObjects.Rectangle[];
  private id: SkillId | null = null;
  private state: SkillState | null = null;
  private reduced = reduceMotion();
  private missing = false;
  private loops: { stop(): unknown }[] = [];

  /** `glow` breathes with the icon. */
  constructor(private readonly scene: Phaser.Scene, name: string, private readonly glow: HudImage, private readonly cfg: SkillIconMotion) {
    const F = TOKENS.d4run.family;
    this.layers = Array.from({ length: MAX_LAYERS }, () => scene.add.image(0, 0, '').setVisible(false));
    this.hands = CLOCK.hands.map(h => scene.add.rectangle(0, d3(CLOCK.pivotY), d3(CLOCK.width), d3(h.length), toInt(F.clockHand)).setOrigin(0.5, 1));
    this.container = scene.add.container(0, 0, [...this.layers, ...this.hands]).setName(`${name}-icon`);
    this.slash = scene.add.graphics().setName(`${name}-slash`).setAlpha(0);
    this.slash.fillStyle(toInt(F.shine), 1).fillEllipse(0, 0, d3(SLASH.w), d3(SLASH.h));
  }

  hide(): void {
    this.id = null;
    this.state = null;
    this.stop();
    this.container.setVisible(false);
  }

  show(id: SkillId, state: SkillState): void {
    if (id === this.id && state === this.state && !(this.missing && this.loaded(id, state === 'off'))) return;
    this.id = id;
    this.state = state;
    this.stop();
    this.container.setVisible(true);
    this.draw(id, state === 'off');
    this.start();
  }

  setReduced(on: boolean): void {
    if (on === this.reduced) return;
    this.reduced = on;
    this.stop();
    this.start();
  }

  /** The cut of the scissors; the other skills show their cast by running. */
  cast(): void {
    if (this.reduced || this.id !== 'tailSnip') return;
    this.slash.setAngle(SLASH.angle).setScale(0, 1).setAlpha(1);
    const drawMs = this.cfg.slashMs * SLASH.drawn;
    this.scene.tweens.add({ targets: this.slash, props: { scaleX: { value: 1, duration: drawMs },
      alpha: { value: 0, duration: this.cfg.slashMs - drawMs, delay: drawMs } } });
  }

  /** PLAY does not wait for a slow download: a missing picture is drawn as soon as it is there. */
  private loaded(id: SkillId, off: boolean): boolean {
    return SKILL_LAYERS[id].every(l => this.scene.textures.exists(skillPartKey(l.part, off)));
  }

  private draw(id: SkillId, off: boolean): void {
    this.missing = !this.loaded(id, off);
    this.layers.forEach((image, i) => {
      const layer = SKILL_LAYERS[id][i], key = layer ? skillPartKey(layer.part, off) : '';
      const loaded = !!layer && this.scene.textures.exists(key);
      image.setVisible(loaded);
      if (loaded) image.setTexture(key).setDisplaySize(d3(layer.h * SKILL_PARTS[layer.part].ratio), d3(layer.h));
    });
    const F = TOKENS.d4run.family;
    for (const hand of this.hands) hand.setVisible(id === 'slowmo' && this.layers[0]!.visible).setFillStyle(toInt(off ? F.clockHandOff : F.clockHand));
    this.rest();
  }

  /** Everything back to where it stands without motion. */
  private rest(): void {
    this.container.setScale(1).setAngle(0);
    this.glow.setAlpha(GLOW.bright);
    this.hands.forEach((hand, i) => hand.setAngle(CLOCK.hands[i]!.angle));
    if (this.id) SKILL_LAYERS[this.id].forEach((l, i) => this.layers[i]!.setPosition(d3(l.x), d3(l.y)).setAlpha(1));
  }

  private stop(): void {
    for (const t of this.loops) t.stop();
    this.loops = [];
    this.rest();
  }

  private start(): void {
    if (this.reduced || !this.id || !this.state || this.state === 'off') return;
    this.loops = (this.state === 'ready' ? this.breath(this.cfg.breathMs) : this.running(this.id)).map(t => this.scene.tweens.add(t));
  }

  private breath(ms: number): Tween[] {
    const wave = { duration: ms / 2, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' };
    return [{ targets: this.container, scaleX: this.cfg.breathScale, scaleY: this.cfg.breathScale, ...wave }, { targets: this.glow, alpha: GLOW.dim, ...wave }];
  }

  private running(id: SkillId): Tween[] {
    const c = this.cfg;
    switch (id) {
      case 'slowmo': {
        const from = CLOCK.hands[0].angle;
        this.container.setAngle(-ROCK_DEG);
        return [{ targets: this.container, angle: ROCK_DEG, duration: c.rockMs / 2, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' },
          { targets: this.hands[0], angle: { from, to: from + 360 }, duration: c.handSpinMs, repeat: -1 }];
      }
      case 'shield': return this.breath(c.shieldMs);
      case 'mangoRain': return SKILL_LAYERS.mangoRain.slice(1).map((l, i) => ({
        targets: this.layers[i + 1], y: { from: d3(l.y + FALL.from), to: d3(l.y + FALL.to) }, repeat: -1, duration: c.fallMs, delay: i * c.fallMs / 2,
        alpha: { from: 0, to: 1, duration: c.fallMs / 2, yoyo: true, repeat: -1 },
      }));
      case 'tailSnip': return [];
    }
  }
}
