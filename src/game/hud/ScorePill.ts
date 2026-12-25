// HUD-TOP-R4 RUN-LOOK-R4 star and score in a pill of fixed width.
import type Phaser from 'phaser';
import type { GameBalance } from '../config/gameBalance';
import type { Pt } from '../juice/types';
import { motionFor, type Motion } from '../motion';
import { d3 } from '../ui/layout';
import { FONT_UI, TOKENS } from '../uiTokens';
import { D3_RUN, type D3HudLayout } from './d3HudLayout';
import { hudImage, placePart, TextFit, type HudImage } from './hudImage';
import { scoreLabel } from './hudModel';

const S = D3_RUN.score;
const MIN_FONT = 11;
const STROKE = 3.2;

export class ScorePill {
  private readonly pill: HudImage;
  private readonly star: HudImage;
  private readonly score: Phaser.GameObjects.Text;
  private readonly fit: TextFit;
  private readonly motion: Motion;
  private readonly tickMs: number;
  private target = -1;
  private readonly shown = { v: 0 };
  private at: Pt = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene, l: D3HudLayout) {
    const F = TOKENS.d4run.family;
    this.pill = hudImage(scene, 'scorePill');
    this.star = hudImage(scene, 'scoreStar');
    this.score = scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: `${d3(S.font)}px`, fontStyle: '900', color: F.text })
      .setOrigin(0.5).setStroke(F.outline, d3(STROKE)).setName('score');
    this.fit = new TextFit(this.score, d3(S.font), d3(MIN_FONT));
    this.motion = motionFor(scene);
    this.tickMs = (scene.registry.get('balance') as GameBalance).motion.hudTickMs;
    this.place(l);
  }

  place(l: D3HudLayout): void {
    const r = l.score;
    this.at = { x: d3(r.x + r.w / 2), y: d3(r.y + r.h / 2) };
    placePart(this.pill, 'scorePill', r.x + S.pillX, r.y + S.pillY);
    placePart(this.star, 'scoreStar', r.x + S.starX, r.y + S.starY);
    this.score.setPosition(d3(r.x + S.textX), d3(r.y + r.h / 2));
    for (const o of [this.star, this.score]) this.motion.rebase(o);
  }

  /** MOT-4-R7 a rising score ticks up; the first paint and a falling score jump. */
  apply(value: number): void {
    if (value === this.target) return;
    const first = this.target < 0, from = this.shown.v;
    this.target = value;
    if (first || value <= from) {
      this.setText(value);
      this.motion.ease(this.shown, value, 0, () => {});
      return;
    }
    this.motion.ease(this.shown, value, this.tickMs, v => { this.setText(Math.round(v)); });
  }

  private setText(value: number): void {
    const label = scoreLabel(value);
    if (this.score.text === label) return;
    this.score.setText(label);
    this.fit.fit(String(label.length), d3(S.laneW));
  }

  point(): Pt { return this.at; }
  text(): string { return this.score.text; }
  bump(scale: number, ms: number): void { for (const o of [this.star, this.score]) this.motion.snap(o, scale, ms); }
}
