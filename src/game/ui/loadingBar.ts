// LOAD-R4 loading screen v2 bar: hard bottom shadow, white border, dark track, and a gold fill texture cropped to the progress.
import type Phaser from 'phaser';
import { TOKENS, toInt } from '../uiTokens';
import type { BarArt, LoadingLayout } from './loadingLayout';

const FILL_KEY = 'loading-bar-fill';

/** LOAD-R4 paints the fill once: vertical 3-stop gold gradient, white gloss strip on top, soft 45-degree stripes. */
function paintFill(ctx: CanvasRenderingContext2D, w: number, h: number, art: BarArt): void {
  const r = h / 2;
  ctx.beginPath(); // pill clip so the fill's start is rounded like the track
  ctx.arc(r, r, r, Math.PI / 2, (3 * Math.PI) / 2);
  ctx.arc(w - r, r, r, (3 * Math.PI) / 2, Math.PI / 2);
  ctx.closePath();
  ctx.clip();
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  const stops = TOKENS.loading.fill;
  stops.forEach((c, i) => grad.addColorStop(i / (stops.length - 1), c));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = TOKENS.loading.stripe;
  const p = art.stripePitch * h; // one stripe + one gap per pitch, slanted 45 degrees
  for (let x = -p; x < w + p; x += p) {
    ctx.beginPath();
    ctx.moveTo(x, h); ctx.lineTo(x + p / 2, h); ctx.lineTo(x + p, 0); ctx.lineTo(x + p / 2, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = TOKENS.loading.gloss;
  const inset = art.glossInset * h;
  ctx.fillRect(inset, art.glossTop * h, Math.max(0, w - 2 * inset), art.glossHeight * h);
}

export function loadingBar(scene: Phaser.Scene, bar: LoadingLayout['bar']): { set(fill: number): void; destroy(): void } {
  const g = scene.add.graphics();
  g.fillStyle(toInt(TOKENS.loading.shadow), 1).fillRoundedRect(bar.x, bar.y + bar.shadow, bar.w, bar.h, bar.h / 2);
  g.fillStyle(toInt(TOKENS.loading.border), 1).fillRoundedRect(bar.x, bar.y, bar.w, bar.h, bar.h / 2);
  const ix = bar.x + bar.border, iy = bar.y + bar.border, iw = bar.w - 2 * bar.border, ih = bar.h - 2 * bar.border;
  g.fillStyle(toInt(TOKENS.loading.track), 1).fillRoundedRect(ix, iy, iw, ih, ih / 2);
  if (!scene.textures.exists(FILL_KEY)) {
    const tex = scene.textures.createCanvas(FILL_KEY, Math.ceil(iw), Math.ceil(ih));
    if (tex) { paintFill(tex.getContext() as CanvasRenderingContext2D, Math.ceil(iw), Math.ceil(ih), bar.art); tex.refresh(); }
  }
  const img = scene.add.image(ix, iy, FILL_KEY).setOrigin(0, 0);
  const set = (fill: number): void => {
    const f = Number.isNaN(fill) ? 0 : Math.min(1, Math.max(0, fill));
    img.setCrop(0, 0, f * iw, ih);
  };
  set(0);
  return { set, destroy: () => { g.destroy(); img.destroy(); } };
}
