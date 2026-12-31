// D4-P5-R2 RUN-LOOK-R4 the top row of a run: pause, level bar and score on one layout.
import type Phaser from 'phaser';
import type { Pt } from '../juice/types';
import type { D3HudLayout } from './d3HudLayout';
import type { HudView } from './hudModel';
import { LevelBar } from './LevelBar';
import { PauseButton } from './PauseButton';
import { ScorePill } from './ScorePill';
import type { BarMode } from './topBarModel';

export class HudTop {
  private readonly pause: PauseButton | null;
  private readonly bar: LevelBar;
  private readonly score: ScorePill;

  /** ONB-R10 `onPause` null: there is no pause button. */
  constructor(scene: Phaser.Scene, l: D3HudLayout, onPause: (() => void) | null) {
    this.pause = onPause ? new PauseButton(scene, l, onPause) : null;
    this.bar = new LevelBar(scene, l);
    this.score = new ScorePill(scene, l);
  }

  place(l: D3HudLayout): void {
    this.pause?.place(l);
    this.bar.place(l);
    this.score.place(l);
  }

  apply(v: HudView, bar: BarMode, paused: boolean, pauseEnabled: boolean): void {
    this.bar.apply(v, bar);
    this.score.apply(v.scoreValue);
    this.pause?.apply(paused, pauseEnabled);
  }

  tick(now: number): void { this.bar.tick(now); }

  point(target: 'score' | 'levelBar'): Pt { return target === 'score' ? this.score.point() : this.bar.point(); }

  bump(target: 'score' | 'levelBar', scale: number, ms: number): void {
    if (target === 'score') this.score.bump(scale, ms);
    else this.bar.bump(scale, ms);
  }

  scoreText(): string { return this.score.text(); }
}
