// RUN-LOOK-R4 R11 the HUD parts of hudArt.ts as Phaser images: placed in D3 px, never redrawn.
import type Phaser from 'phaser';
import { d3 } from '../ui/layout';
import { HUD_PART, HUD_PART_SCALE, hudPartKey, type HudPart } from './hudArt';

export type HudImage = Phaser.GameObjects.Image;

export function hudImage(scene: Phaser.Scene, part: HudPart): HudImage {
  const { w, h } = HUD_PART[part];
  return scene.add.image(0, 0, hudPartKey(part)).setDisplaySize(d3(w), d3(h));
}

/** Puts the top left corner of a part at (x, y) in D3 px. */
export function placePart(image: HudImage, part: HudPart, x: number, y: number): HudImage {
  const { w, h } = HUD_PART[part];
  return image.setPosition(d3(x + w / 2), d3(y + h / 2));
}

/** A round-ended bar that shows any share of its picture: a cropped body and the cropped end cap, moved to where the body stops. */
export class HudFill {
  readonly images: readonly [HudImage, HudImage];
  private shown = -1;
  private at = { x: 0, y: 0 };

  /** `grow` is the side the bar grows to. */
  constructor(scene: Phaser.Scene, private part: HudPart, private readonly grow: 'left' | 'right') {
    this.images = [hudImage(scene, part), hudImage(scene, part)];
  }

  place(x: number, y: number): void {
    this.at = { x, y };
    this.shown = -1;
  }

  /** Another picture of the same size. */
  setPart(part: HudPart): void {
    if (part === this.part) return;
    this.part = part;
    for (const i of this.images) i.setTexture(hudPartKey(part));
    this.shown = -1;
  }

  /** `length` in D3 px. */
  show(length: number): void {
    if (length === this.shown) return;
    this.shown = length;
    const { w, h } = HUD_PART[this.part], cap = Math.min(length, h / 2), body = length - cap;
    const [bodyImage, capImage] = this.images;
    const crop = (image: HudImage, x: number, width: number): unknown =>
      image.setVisible(width > 0).setCrop(x * HUD_PART_SCALE, 0, width * HUD_PART_SCALE, h * HUD_PART_SCALE);
    const right = this.grow === 'right', left = w - length;
    crop(bodyImage, right ? 0 : w - body, body);
    placePart(bodyImage, this.part, this.at.x, this.at.y);
    crop(capImage, right ? w - cap : 0, cap);
    placePart(capImage, this.part, this.at.x + (right ? -left : left), this.at.y);
  }
}

/** Shrinks a text to its lane, down to `min`; measured again only when the text gets longer or shorter. */
export class TextFit {
  private key = '';
  private font: number;

  constructor(private readonly text: Phaser.GameObjects.Text, private readonly base: number, private readonly min: number) { this.font = base; }

  /** `key` changes when the width can have changed. */
  fit(key: string, lane: number): void {
    if (key === this.key) return;
    this.key = key;
    this.set(this.base);
    if (this.text.width > lane) this.set(Math.max(this.min, Math.floor(this.base * lane / this.text.width)));
  }

  private set(px: number): void {
    if (px === this.font) return;
    this.font = px;
    this.text.setFontSize(`${px}px`);
  }
}
