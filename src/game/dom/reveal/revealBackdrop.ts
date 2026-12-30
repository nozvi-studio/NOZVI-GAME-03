// META3-R43 / R47 / R48 the reveal halo and rays as canvas layers: once the rig is live they are drawn by MetaBgScene behind it. Same look as the DOM halo (marble.css) and the ray fans (eggFx.ts). No Phaser.
import type { SkinTier } from '../../../meta';
import { marbleAsset, type MarbleArt } from '../../marble/marbleAssets';
import type { BackdropLayer } from '../uiBridge';
import { REVEAL_TONES, type GlowStop } from './revealTones';

// Sizes are multiples of the head box width (the reveal's square slot), as in marble.css.
const FAN_SIZE = 2.2; // .mm-fx-rays
const FAN_ALPHA = 0.9;
const HALO_SIZE = 1.5; // .mm-reveal-halo
const RICH_HALO_SIZE = 2.08; // .mm-reveal-halo.is-rich
const CORNER = Math.SQRT1_2; // a CSS `radial-gradient(circle, ..)` reaches the farthest corner: 100% = side * 0.707
const TAU = Math.PI * 2;
const CONIC_STEP_DEG = 22.5; // .mm-reveal-halo-rays: 16 rays ...
const CONIC_RAY_DEG = 5; // ... 5 degrees wide

function radial(ctx: CanvasRenderingContext2D, px: number, stops: readonly GlowStop[]): CanvasGradient {
  const g = ctx.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px * CORNER);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

const paintGlow = (stops: readonly GlowStop[]) => (ctx: CanvasRenderingContext2D, px: number): void => {
  ctx.fillStyle = radial(ctx, px, stops);
  ctx.beginPath();
  ctx.arc(px / 2, px / 2, px / 2, 0, TAU); // border-radius: 50%
  ctx.fill();
};

const paintConic = (stops: readonly GlowStop[]) => (ctx: CanvasRenderingContext2D, px: number): void => {
  ctx.fillStyle = radial(ctx, px, stops);
  for (let deg = 0; deg < 360; deg += CONIC_STEP_DEG) {
    const from = ((deg - 90) * Math.PI) / 180; // CSS conic 0deg is up
    ctx.beginPath();
    ctx.moveTo(px / 2, px / 2);
    ctx.arc(px / 2, px / 2, px / 2, from, from + (CONIC_RAY_DEG * Math.PI) / 180);
    ctx.fill();
  }
};

/** Back-to-front layers for a revealed skin. `elapsedMs` since the BOOM keeps the ray phase of the DOM fans. */
export function revealLayers(tier: SkinTier, raysMs: number, haloSpinMs: number, elapsedMs: number): BackdropLayer[] {
  const tone = REVEAL_TONES[tier];
  const rpm = 60000 / raysMs;
  const angleDeg = ((elapsedMs / raysMs) * 360) % 360;
  const fan = (asset: MarbleArt, dir: 1 | -1): BackdropLayer =>
    ({ key: marbleAsset(asset), sizeFrac: FAN_SIZE, rpm: dir * rpm, alpha: FAN_ALPHA, angleDeg: dir * angleDeg });
  // the painted textures live under their key, so each tier has its own
  const halo = (sizeFrac: number): BackdropLayer =>
    ({ key: `reveal-halo-${tier}`, sizeFrac, rpm: 0, alpha: 1, paint: paintGlow(tone.halo) });
  if (!tone.rich) return [fan(tone.rays, 1), halo(HALO_SIZE)];
  return [
    fan(tone.rays, 1),
    fan(tone.counterRays, -1),
    halo(RICH_HALO_SIZE),
    { key: `reveal-halo-rays-${tier}`, sizeFrac: RICH_HALO_SIZE, rpm: 60000 / haloSpinMs, alpha: 1, paint: paintConic(tone.haloRays) },
  ];
}
