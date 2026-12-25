// D4-P5-R2 RUN-LOOK-R4 the round pause button of a run.
import type Phaser from 'phaser';
import { d3 } from '../ui/layout';
import { attachFeedback } from '../ui/feedback';
import { bindPress } from '../ui/press';
import type { D3HudLayout } from './d3HudLayout';
import { HUD_PART, hudPartKey } from './hudArt';
import { hudImage, type HudImage } from './hudImage';

const DISABLED_ALPHA = 0.4;

export class PauseButton {
  readonly container: Phaser.GameObjects.Container;
  private readonly glyph: HudImage;
  private key = '';

  constructor(scene: Phaser.Scene, l: D3HudLayout, onPause: () => void) {
    const size = l.pause.w;
    const disc = hudImage(scene, 'pauseDisc').setPosition(0, d3((HUD_PART.pauseDisc.h - size) / 2)); // the lip hangs below the button
    this.glyph = hudImage(scene, 'pauseBars').setName('pause-glyph');
    const visual = scene.add.container(0, 0, [disc, this.glyph]);
    this.container = scene.add.container(0, 0, [visual]).setName('pause-button').setSize(d3(size), d3(size)).setInteractive({ useHandCursor: true });
    this.place(l);
    const feedback = attachFeedback(scene, visual, 'hudButton', { source: this.container });
    bindPress(this.container, () => feedback.press(), () => feedback.release(), () => feedback.fire(onPause), true);
  }

  place(l: D3HudLayout): void {
    this.container.setPosition(d3(l.pause.x + l.pause.w / 2), d3(l.pause.y + l.pause.h / 2));
  }

  apply(paused: boolean, enabled: boolean): void {
    const key = `${paused}|${enabled}`;
    if (key === this.key) return;
    this.key = key;
    if (this.container.input) this.container.input.enabled = enabled;
    this.container.setAlpha(enabled ? 1 : DISABLED_ALPHA);
    this.glyph.setTexture(hudPartKey(paused ? 'playGlyph' : 'pauseBars'));
  }
}
