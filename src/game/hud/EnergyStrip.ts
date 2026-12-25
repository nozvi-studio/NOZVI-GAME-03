// HUD-SKILL-R2 RUN-LOOK-R4 energy rail between the sockets: each half fills from the centre to its own cost; the badge shows the number.
import type Phaser from 'phaser';
import type { GameBalance } from '../config/gameBalance';
import type { Pt } from '../juice/types';
import { motionFor, type Motion } from '../motion';
import { d3 } from '../ui/layout';
import { FONT_UI, TOKENS } from '../uiTokens';
import { D3_RUN, type D3HudLayout } from './d3HudLayout';
import { HudFill, hudImage, placePart, type HudImage } from './hudImage';
import { easeMsFor, energyCue, type EnergyCue } from './hudMotion';

const K = D3_RUN.skillRow;
/** Offsets in D3 px: rail and fills from the visible bar, bolt and number from the badge. A fill with any energy sticks out of the badge by `min`. */
const AT = { railX: -22, fillX: [-8, 152], fillY: 6, boltX: 13.5, boltY: 4, numberX: 58, numberY: 16 } as const;
const FILL = { min: 10, max: 80 } as const;
const SHADOW = 1.5;

interface Half { readonly fill: HudFill; target: number | null; shown: number; readonly ease: { v: number } }

export class EnergyStrip {
  /** Under the sockets. */
  readonly back: Phaser.GameObjects.GameObject[];
  /** Above them. */
  readonly front: Phaser.GameObjects.GameObject[];
  private readonly rail: HudImage;
  private readonly badge: HudImage;
  private readonly bolt: HudImage;
  private readonly number: Phaser.GameObjects.Text;
  private readonly halves: readonly [Half, Half];
  private readonly motion: Motion;
  private cue: EnergyCue | '' = '';
  private stopBolt: (() => void) | null = null;
  private at: Pt = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene, private readonly cfg: GameBalance['motion']) {
    const F = TOKENS.d4run.family;
    const half = (grow: 'left' | 'right'): Half => ({ fill: new HudFill(scene, 'energyFill', grow), target: null, shown: 0, ease: { v: 0 } });
    this.motion = motionFor(scene);
    this.rail = hudImage(scene, 'rail').setName('energy-bar');
    this.halves = [half('left'), half('right')];
    this.badge = hudImage(scene, 'energyBadge').setName('energy-chip');
    this.bolt = hudImage(scene, 'energyBolt').setName('energy-bolt');
    this.number = scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: `${d3(K.chipFont)}px`, fontStyle: '900', color: F.text })
      .setOrigin(0.5).setShadow(0, d3(SHADOW), F.number, 0, false, true).setName('energy');
    this.back = [this.rail, ...this.halves.flatMap(h => h.fill.images)];
    this.front = [this.badge, this.bolt, this.number];
  }

  place(l: D3HudLayout): void {
    const { bar, chip } = l.energy;
    placePart(this.rail, 'rail', bar.x + AT.railX, bar.y);
    this.halves.forEach((h, i) => {
      h.fill.place(bar.x + AT.fillX[i]!, bar.y + AT.fillY);
      this.draw(h);
    });
    placePart(this.badge, 'energyBadge', chip.x, chip.y);
    placePart(this.bolt, 'energyBolt', chip.x + AT.boltX, chip.y + AT.boltY);
    this.number.setPosition(d3(chip.x + AT.numberX), d3(chip.y + AT.numberY));
    this.at = { x: this.bolt.x, y: this.bolt.y };
    for (const o of [this.bolt, this.number]) this.motion.rebase(o);
  }

  /** `fill` (energy / energyMax) drives the MOT-4-R10 cue. */
  apply(energy: number, halves: readonly [number | null, number | null], fill?: number): void {
    if (fill !== undefined) this.syncCue(fill);
    this.halves.forEach((h, i) => this.syncHalf(h, halves[i]!));
    const text = String(energy);
    if (text !== this.number.text) this.number.setText(text);
  }

  /** The centre of the bolt. */
  point(): Pt { return this.at; }

  /** P3a-R1/R2/R4 a short bump; it re-arms the pulse it interrupted. */
  bump(scale: number, ms: number): void {
    for (const o of [this.bolt, this.number]) this.motion.snap(o, scale, ms, () => { this.cue = ''; });
  }

  /** Reduce Motion changed: the next apply starts the cue again if it may. */
  motionChanged(): void {
    this.stopBolt?.();
    this.stopBolt = null;
    this.cue = '';
  }

  /** MOT-4-R10 low energy: the bolt pulses; full: one pop (not on first paint). Never the only signal. */
  private syncCue(fill: number): void {
    const cue = energyCue(fill, this.cfg.energyLowFrac), prev = this.cue;
    if (cue === prev) return;
    this.cue = cue;
    this.stopBolt?.();
    this.stopBolt = null;
    if (cue === 'low') this.stopBolt = this.motion.pulse(this.bolt);
    else if (cue === 'full' && prev !== '') this.motion.popIn(this.bolt);
  }

  /** MOT-4-R9 each half eases to energy / cost, faster when it is spent; the first paint and an empty slot jump. */
  private syncHalf(h: Half, k: number | null): void {
    if (k === h.target) return;
    const first = h.target === null;
    h.target = k;
    this.motion.ease(h.ease, k ?? 0, first || k === null ? 0 : easeMsFor(h.shown, k, this.cfg), v => { h.shown = v; this.draw(h); });
  }

  private draw(h: Half): void {
    h.fill.setPart(h.target !== null && h.shown >= 1 ? 'energyFillFull' : 'energyFill');
    h.fill.show(h.shown > 0 ? FILL.min + (FILL.max - FILL.min) * h.shown : 0);
  }
}
