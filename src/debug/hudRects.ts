// MEC-003-R21 DBG-R5 "+1" bottom left and "Key" bottom right, on the canvas bottom edge. Pure.
import type { R } from '../game/hud/d3HudLayout';
import { D3_W } from '../game/ui/layout';
import { HUD_BUTTONS as G } from './config';

export function debugRects(hm: number): { next: R; key: R } {
  const y = hm - G.bottom - G.h;
  return { next: { x: G.side, y, w: G.nextW, h: G.h }, key: { x: D3_W - G.side - G.keyW, y, w: G.keyW, h: G.h } };
}
