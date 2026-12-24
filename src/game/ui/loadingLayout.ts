// LOAD-R2..R6 loading screen v2 layout maths. Pure: no Phaser. Numbers come from balance.ui.loading.
import type { GameBalance } from '../config/gameBalance';

export type LoadingCfg = GameBalance['ui']['loading'];

/** LOAD-R4 / R9 fill art in fractions of the fill height: gloss strip inset / top / height, stripe pitch. */
export interface BarArt { glossInset: number; glossTop: number; glossHeight: number; stripePitch: number }

export interface LoadingLayout {
  logo: { cx: number; top: number; w: number };
  bar: { x: number; y: number; w: number; h: number; border: number; shadow: number; art: BarArt };
  label: { cy: number; font: number; shadow: number };
  mango: { size: number; lift: number; rigScale: number };
}

/** LOAD-R3..R5 logo, bar, label and mango boxes on a w x h canvas. */
export function loadingLayout(w: number, h: number, cfg: LoadingCfg): LoadingLayout {
  const barW = cfg.barWidth * w, barH = cfg.barHeight * w;
  const bar = { x: (w - barW) / 2, y: cfg.barTop * h, w: barW, h: barH, border: cfg.barBorder * w, shadow: cfg.barShadow * w,
    art: { glossInset: cfg.glossInset, glossTop: cfg.glossTop, glossHeight: cfg.glossHeight, stripePitch: cfg.stripePitch } };
  const font = cfg.labelFont * w;
  const size = cfg.mangoSize * w;
  return {
    logo: { cx: w / 2, top: cfg.logoTop * h, w: cfg.logoWidth * w },
    bar,
    label: { cy: bar.y + bar.h + cfg.labelGap * w + font / 2, font, shadow: cfg.labelShadow * font },
    mango: { size, lift: cfg.mangoLift * size, rigScale: size / cfg.rigBox },
  };
}

/** LOAD-R2 scale that covers the canvas without stretching (crop, never distort). */
export function coverScale(imgW: number, imgH: number, w: number, h: number): number {
  return Math.max(w / imgW, h / imgH);
}

/** LOAD-R5 the mango's x on the fill's leading edge; progress clamped to 0..1, NaN treated as 0. */
export function mangoX(bar: LoadingLayout['bar'], fill: number): number {
  const f = Number.isNaN(fill) ? 0 : Math.min(1, Math.max(0, fill));
  return bar.x + f * bar.w;
}

/** LOAD-R10 progress the player sees: never ahead of the real load nor of the minimum show time (0 = no minimum). */
export function shownProgress(real: number, elapsedMs: number, minShowMs: number): number {
  const r = Number.isNaN(real) ? 0 : Math.min(1, Math.max(0, real));
  return minShowMs > 0 ? Math.min(r, Math.max(0, elapsedMs) / minShowMs) : r;
}

/** LOAD-R6 the live rig only with WebGL, motion allowed and the rig in cache; otherwise the static mango. */
export function loadingMangoMode(webgl: boolean, reducedMotion: boolean, rigLoaded: boolean): 'rig' | 'static' {
  return webgl && !reducedMotion && rigLoaded ? 'rig' : 'static';
}
