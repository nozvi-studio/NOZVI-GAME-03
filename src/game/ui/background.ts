// RUN-LOOK-R1 R2 screen background: the biome's picture as approved, or a cached gradient in its flat colour while the picture is missing.
import type Phaser from 'phaser';
import { runBackdropKey } from '../hud/hudIcons';
import { HEIGHT, WIDTH } from '../layout';
import { setBandColor } from '../viewport';
import { toInt } from '../uiTokens';
import { bgKey, bgSpec, paintBackground, type BgCtx } from './backgroundSpec';

export function screenBackground(scene: Phaser.Scene, biome: number, dim = false): Phaser.GameObjects.Image {
  const s = bgSpec(biome, WIDTH, HEIGHT, dim);
  scene.cameras.main.setBackgroundColor(toInt(s.outer));
  setBandColor(s.outer);

  const picture = runBackdropKey(biome);
  if (scene.textures.exists(picture)) {
    const img = scene.add.image(WIDTH / 2, HEIGHT / 2, picture).setOrigin(0.5, 0.5).setDepth(-1000);
    const scale = Math.max(WIDTH / Math.max(1, img.width), HEIGHT / Math.max(1, img.height));
    img.setScale(scale);
    return img;
  }

  const key = bgKey(biome, WIDTH, HEIGHT, dim);
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, Math.ceil(WIDTH), Math.ceil(HEIGHT));
    if (!tex) throw new Error(`background: cannot create ${key}`);
    paintBackground(tex.getContext() as unknown as BgCtx, s);
    tex.refresh();
  }
  return scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(-1000);
}
