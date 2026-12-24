// META3-R47 / R48 the reveal's dim, halo and spinning rays behind the live hero rig, drawn by the unzoomed hero camera.
import Phaser from 'phaser';
import type { BackdropLayer, MetaHeroSlot } from '../dom/uiBridge';

const BACKDROP_DEPTH = -10; // META3-R48 dim, then its layers: all under the pedestal and the rig
const BACKDROP_TEXTURE_PX = 512; // side of a painted halo texture (the ray art is 512 too)
const DEG_PER_MS_PER_RPM = 360 / 60000;

export class HeroBackdrop {
  private dim: Phaser.GameObjects.Graphics | null = null;
  private key = '';
  private spec: MetaHeroSlot['backdrop'] | null = null;
  private layers: { layer: BackdropLayer; image: Phaser.GameObjects.Image; angle: number }[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  /** META3-R47 / R48 (the DOM drops its own while the rig shows): created, sized and spun from the slot's request; gone without one. */
  update(want: MetaHeroSlot['backdrop'] | undefined, dtMs: number, canvasRect: DOMRect | undefined, gameW: number, gameH: number): void {
    const rect = want?.readRect();
    if (!want || !rect || !canvasRect || !(canvasRect.width > 0) || !(canvasRect.height > 0) || !(rect.width > 0) || typeof this.scene.add?.graphics !== 'function') {
      this.destroy();
      return;
    }
    if (this.spec !== want) this.begin(want);
    this.addLayers(want);
    this.paintDim(want, gameW, gameH);
    const k = gameW / canvasRect.width;
    const x = (rect.left + rect.width / 2 - canvasRect.left) * k;
    const y = (rect.top + rect.height / 2 - canvasRect.top) * k;
    for (const l of this.layers) {
      const side = l.layer.sizeFrac * rect.width * k;
      l.angle = (l.angle + l.layer.rpm * DEG_PER_MS_PER_RPM * dtMs) % 360;
      l.image.setPosition(x, y);
      l.image.setDisplaySize(side, side);
      l.image.setAlpha(l.layer.alpha);
      l.image.setAngle(l.angle);
    }
  }

  /** Removes every object; the next update with a request builds them again. */
  destroy(): void {
    this.dim?.destroy();
    this.dim = null;
    this.key = '';
    for (const l of this.layers.splice(0)) l.image.destroy();
    this.spec = null;
  }

  private begin(want: NonNullable<MetaHeroSlot['backdrop']>): void {
    this.destroy();
    this.spec = want;
    const dim = this.scene.add.graphics();
    dim.setDepth(BACKDROP_DEPTH);
    this.hideFromMain(dim);
    this.dim = dim;
  }

  /** ASSET-R11 a picture still on its way joins when it is in: the reveal does not wait for it. */
  private addLayers(want: NonNullable<MetaHeroSlot['backdrop']>): void {
    if (this.layers.length >= want.layers.length) return;
    want.layers.forEach((layer, i) => {
      if (this.layers.some(l => l.layer === layer) || !this.ensureTexture(layer)) return;
      const image = this.scene.add.image(0, 0, layer.key);
      image.setDepth(BACKDROP_DEPTH + 1 + i);
      this.hideFromMain(image);
      this.layers.push({ layer, image, angle: layer.angleDeg ?? 0 });
    });
  }

  private paintDim(want: NonNullable<MetaHeroSlot['backdrop']>, gameW: number, gameH: number): void {
    const key = `${gameW}x${gameH}:${want.dimColor}:${want.dimAlpha}`;
    if (!this.dim || key === this.key) return;
    this.key = key;
    this.dim.clear();
    this.dim.fillStyle(want.dimColor, want.dimAlpha);
    this.dim.fillRect(0, 0, gameW, gameH);
  }

  /** META3-R47 a layer's texture: preloaded art, or painted once. */
  private ensureTexture(layer: BackdropLayer): boolean {
    if (this.scene.textures?.exists(layer.key)) return true;
    if (!layer.paint) return false;
    const texture = this.scene.textures?.createCanvas(layer.key, BACKDROP_TEXTURE_PX, BACKDROP_TEXTURE_PX);
    if (!texture) return false;
    layer.paint(texture.context, BACKDROP_TEXTURE_PX);
    texture.refresh();
    return true;
  }

  private hideFromMain(o: Phaser.GameObjects.GameObject): void {
    this.scene.cameras.main.ignore(o);
  }
}
