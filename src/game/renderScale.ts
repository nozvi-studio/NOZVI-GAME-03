// D3-R7b sharpness: the canvas has RENDER_SCALE times 540 px, the scenes keep their 540-wide coordinates and the cameras zoom.
import type Phaser from 'phaser';
import { RENDER_SCALE, WIDTH } from './layout';

/** Canvas px per logical px that match the device px of the canvas column: 1..max, a whole number of canvas px. */
export function renderScale(cssWidth: number, devicePixelRatio: number, max: number): number {
  const px = Math.round(cssWidth * devicePixelRatio);
  if (!Number.isFinite(px) || !(cssWidth > 0) || !(devicePixelRatio > 0)) return 1;
  return Math.min(max, Math.max(1, px / WIDTH));
}

type ScaledScene = Pick<Phaser.Scene, 'cameras' | 'sys'>;

/** `skip`: scenes that place their cameras from the canvas size themselves. */
export function applyRenderScale(scenes: readonly ScaledScene[], skip: readonly string[]): void {
  if (RENDER_SCALE === 1) return;
  for (const scene of scenes) {
    if (skip.includes(scene.sys.settings.key)) continue;
    const zoom = (): void => { (scene.cameras.main as Phaser.Cameras.Scene2D.Camera | null)?.setOrigin(0, 0).setZoom(RENDER_SCALE); };
    zoom();
    scene.sys.events.on('start', zoom); // a start makes new cameras
    scene.sys.events.on('addedtoscene', (o: Phaser.GameObjects.GameObject) => {
      if (o.type === 'Text') (o as Phaser.GameObjects.Text).setResolution(RENDER_SCALE);
    });
  }
}
