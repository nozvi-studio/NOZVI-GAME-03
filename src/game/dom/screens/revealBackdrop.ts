// META3-R43 / R47 / R48 the reveal halo and rays as canvas layers: once the rig is live they are drawn by MetaBgScene behind it. Same look as the DOM halo (marble.css) and the ray fans (eggFx.ts). No Phaser.
import { marbleAsset } from '../../marble/marbleAssets';
import type { BackdropLayer } from '../uiBridge';

/** The ray fan textures, preloaded by MetaBgScene (the layer key is the URL). */
export const REVEAL_RAY_TEXTURES: readonly string[] = [marbleAsset('raysBlue'), marbleAsset('raysGold'), marbleAsset('raysPurple')];

// Sizes are multiples of the head box width (the reveal's square slot), as in marble.css.
const FAN_SIZE = 2.2; // .mm-fx-rays
const FAN_ALPHA = 0.9;
const BLUE_HALO_SIZE = 1.5; // .mm-reveal-halo
const GOLD_HALO_SIZE = 2.08; // .mm-reveal-halo.is-gold
const CORNER = Math.SQRT1_2; // a CSS `radial-gradient(circle, ..)` reaches the farthest corner: 100% = side * 0.707
const TAU = Math.PI * 2;
const CONIC_STEP_DEG = 22.5; // .mm-reveal-halo-rays: 16 rays ...
const CONIC_RAY_DEG = 5; // ... 5 degrees wide

type Stop = readonly [at: number, color: string];
const BLUE_STOPS: readonly Stop[] = [[0, 'rgba(150, 200, 255, .85)'], [0.42, 'rgba(110, 160, 255, .4)'], [0.7, 'rgba(110, 160, 255, 0)']];
const GOLD_STOPS: readonly Stop[] = [[0, 'rgba(255, 236, 150, .95)'], [0.32, 'rgba(255, 200, 70, .55)'], [0.62, 'rgba(255, 170, 30, 0)']];
const CONIC_STOPS: readonly Stop[] = [[0, 'rgba(255, 222, 110, .95)'], [0.14, 'rgba(255, 222, 110, .95)'], [0.7, 'rgba(255, 222, 110, 0)']];

function radial(ctx: CanvasRenderingContext2D, px: number, stops: readonly Stop[]): CanvasGradient {
  const g = ctx.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px * CORNER);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

const paintGlow = (stops: readonly Stop[]) => (ctx: CanvasRenderingContext2D, px: number): void => {
  ctx.fillStyle = radial(ctx, px, stops);
  ctx.beginPath();
  ctx.arc(px / 2, px / 2, px / 2, 0, TAU); // border-radius: 50%
  ctx.fill();
};

const paintConic = (ctx: CanvasRenderingContext2D, px: number): void => {
  ctx.fillStyle = radial(ctx, px, CONIC_STOPS);
  for (let deg = 0; deg < 360; deg += CONIC_STEP_DEG) {
    const from = ((deg - 90) * Math.PI) / 180; // CSS conic 0deg is up
    ctx.beginPath();
    ctx.moveTo(px / 2, px / 2);
    ctx.arc(px / 2, px / 2, px / 2, from, from + (CONIC_RAY_DEG * Math.PI) / 180);
    ctx.fill();
  }
};

/** Back-to-front layers for a revealed skin. `elapsedMs` since the BOOM keeps the ray phase of the DOM fans. */
export function revealLayers(rare: boolean, raysMs: number, haloSpinMs: number, elapsedMs: number): BackdropLayer[] {
  const rpm = 60000 / raysMs;
  const angleDeg = ((elapsedMs / raysMs) * 360) % 360;
  const fan = (asset: 'raysBlue' | 'raysGold' | 'raysPurple', dir: 1 | -1): BackdropLayer =>
    ({ key: marbleAsset(asset), sizeFrac: FAN_SIZE, rpm: dir * rpm, alpha: FAN_ALPHA, angleDeg: dir * angleDeg });
  if (!rare) return [fan('raysBlue', 1), { key: 'reveal-halo-blue', sizeFrac: BLUE_HALO_SIZE, rpm: 0, alpha: 1, paint: paintGlow(BLUE_STOPS) }];
  return [
    fan('raysGold', 1),
    fan('raysPurple', -1),
    { key: 'reveal-halo-gold', sizeFrac: GOLD_HALO_SIZE, rpm: 0, alpha: 1, paint: paintGlow(GOLD_STOPS) },
    { key: 'reveal-halo-conic', sizeFrac: GOLD_HALO_SIZE, rpm: 60000 / haloSpinMs, alpha: 1, paint: paintConic },
  ];
}
