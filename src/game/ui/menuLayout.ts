import { TOKENS } from '../uiTokens';
import { D3_BOOT, D3_LOGO } from './menuMetrics';

export interface Rect { x: number; y: number; w: number; h: number }

// D3-R10 Boot rects (mock px): board positions shifted down by half the spare height.
export function bootRects(hm: number): { logo: Rect & { scale: number }; bar: Rect; text: Rect } {
  const B = D3_BOOT, off = Math.max(0, (hm - B.h) / 2);
  return {
    logo: { x: (360 - D3_LOGO.w * B.logoScale) / 2, y: B.logoTop + off, w: D3_LOGO.w * B.logoScale, h: D3_LOGO.h * B.logoScale, scale: B.logoScale }, // y = viewBox top
    bar: { x: B.barX, y: B.barY + off, w: 360 - 2 * B.barX, h: B.barH },
    text: { x: 0, y: B.textY + off, w: 360, h: B.textH },
  };
}

export interface LogoLine { key: 'logo.mango' | 'logo.snake'; y: number; backY: number; fill: string; stroke: string; strokePx: number; back: string; backStrokePx: number }
export interface LogoSpec { w: number; h: number; fontPx: number; lines: LogoLine[] }
// D3-R11 two-line logo in mock px from the logo top; y values are cap centres (text origin 0.5, 0.5).
export function logoSpec(scale: number): LogoSpec {
  const L = D3_LOGO, d = TOKENS.d3, mid = L.capMid * L.font;
  const line = (key: LogoLine['key'], base: number, fill: string, stroke: string): LogoLine => ({
    key, y: (base - mid) * scale, backY: (base - mid + L.drop) * scale, fill, stroke, strokePx: L.stroke * scale, back: d.inkDeep, backStrokePx: L.backStroke * scale });
  return { w: L.w * scale, h: L.h * scale, fontPx: L.font * scale,
    lines: [line('logo.mango', L.base[0], d.logo.mango, d.logo.mangoLine), line('logo.snake', L.base[1], d.white, d.ink)] };
}
