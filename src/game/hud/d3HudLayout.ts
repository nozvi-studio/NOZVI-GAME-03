// HUD-TOP-R1/R13 + HUD-SKILL-R1/R8 in-run layout in D3 board px (360 wide). Pure, no Phaser.
import { safeArea } from '../ui/safeArea';

// SAFE-R2/R3 (2026-12-19) the top offset and the extra bottom pad come from safeArea(); they replace the old 0..28 px short/tall lerp.
export const D3_RUN = {
  side: 10, boardSize: 340, boardGap: 8,
  pause: { x: 12, y: 12, d: 48 },
  levelBar: { x: 68, y: 14, w: 190, h: 40, capW: 58, capLabelFont: 10, capFont: 18, font: 16, quotaFont: 14, scrimH: 22, scrimPadX: 8, scrimInset: 6, mangoIcon: 12, msgIcon: 16, msgGap: 5, msgMinFont: 14 },
  score: { right: 12, y: 14, w: 82, h: 40, icon: 18, font: 18, padX: 9, gap: 4 },
  skillRow: { y: 68, h: 48, tileW: 58, tile: 48, railTuck: 10, barH: 20, chipW: 62, chipH: 30, chipFont: 14, costFont: 14, icon: 24, ring: 3.5, radius: 14 },
  bottom: { pad: 12 },
  hint: { x: 100, w: 160, h: 20, font: 15, shadowY: 2, trackW: 148, trackH: 36, trackGap: 10, hand: 28 },
  // DPAD-R1/R2 key size scales with the space under the board (minKey..maxKey); dx / midDy are fractions of the key; block = reserved minimum height; dead = dead-zone radius / key.
  // SAFE-R3 safeGap: on tall canvases keep (safeGap x the SAFE-R3 extra pad) between the board frame and the cross, above and below.
  dpad: { minKey: 50, maxKey: 68, dx: 1.08, midDy: 0.92, block: 142, dead: 0.35, safeGap: 0.75 },
  debug: { nextW: 52, keyW: 64, h: 24, side: 10, bottom: 4 },
} as const;

// D4-P5-R1/R2 flat Duolingo Modern in-run metrics (360-wide board px).
export const D4_RUN = {
  board: { radius: 14, lip: 4, stroke: 5 },
  top: { pause: 48, pauseLip: 4, pillH: 40, pillLip: 4, pillFont: 20, pillPadX: 18, border: 2.5, bar: { h: 20, radius: 10 } },
  skill: { lip: 4, badgeFont: 14, badgeBorder: 2 },
} as const;

export interface R { x: number; y: number; w: number; h: number }
export interface D3HudLayout {
  board: R; pause: R; levelBar: R; score: R;
  skillRow: R; skills: readonly [R, R]; energy: { bar: R; chip: R };
  playArea: R; hintTrack: R | null; hint: R | null;
  dpad: { up: R; left: R; right: R; down: R } | null;
}
const W = 360;
// MEC-003-R21 ?debug=1 only: "+1" bottom left, "Key" bottom right, on the canvas bottom edge.
export function debugRects(hm: number): { next: R; key: R } {
  const G = D3_RUN.debug, y = hm - G.bottom - bottomExtra(hm) - G.h;
  return { next: { x: G.side, y, w: G.nextW, h: G.h }, key: { x: W - G.side - G.keyW, y, w: G.keyW, h: G.h } };
}
// SAFE-R2 top group offset; SAFE-R3 extra bottom pad. Both 0 on a 640-tall canvas.
const topOff = (hm: number): number => Math.round(safeArea(hm).runTop);
const bottomExtra = (hm: number): number => Math.round(safeArea(hm).runBottomExtra);
/** SAFE-R3 bottom pad of the in-run layout (hint / D-pad zone) for a canvas `hm` board px tall. */
export const bottomPad = (hm: number): number => D3_RUN.bottom.pad + bottomExtra(hm);
/** SAFE-R3 minimum gap between the board frame and the D-pad cross (0 on a 640-tall canvas). */
export const dpadGap = (hm: number): number => Math.round(bottomExtra(hm) * D3_RUN.dpad.safeGap);
// HUD-SKILL-R1/R8 board rect: under the skill row; the whole top group shifts down on taller canvases (SAFE-R2).
export function boardRect(hm: number): { x: number; y: number; size: number } {
  const D = D3_RUN, y = topOff(hm) + D.skillRow.y + D.skillRow.h + D.boardGap;
  const need = D.boardGap + D.dpad.block + bottomPad(hm);
  const size = Math.min(D.boardSize, hm - y - need);
  return { x: (W - size) / 2, y, size };
}
// HUD-TOP-R1/R13 + HUD-SKILL-R1 every in-run rect for a canvas `hm` board px tall, D-pad on or off.
export function d3HudLayout(hm: number, dpad: boolean): D3HudLayout {
  const D = D3_RUN, T = topOff(hm), b = boardRect(hm), be = b.y + b.size, K = D.skillRow;
  const rowY = T + K.y, barX = D.side + K.tileW, barW = W - 2 * barX;
  // DPAD-R1/R2 the cross is centred in the space between the board and the bottom pad; keys grow with that space.
  const P = D.dpad, padTop = be + D.boardGap, avail = hm - bottomPad(hm) - padTop;
  const k = Math.max(P.minKey, Math.min(P.maxKey, Math.floor((avail - 2 * dpadGap(hm)) / (1 + 2 * P.midDy)))), mid = k * P.midDy, dx = k * P.dx;
  const top = padTop + Math.max(0, (avail - (k + 2 * mid)) / 2);
  const key = (cx: number, y: number): R => ({ x: cx - k / 2, y, w: k, h: k });
  const H = D.hint, totalHintH = H.trackH + H.trackGap + H.h;
  const zoneTop = be + D.boardGap, zoneBot = hm - D.debug.bottom - D.debug.h - bottomPad(hm);
  const trackY = Math.round(zoneTop + (zoneBot - zoneTop - totalHintH) / 2);
  return {
    board: { x: b.x, y: b.y, w: b.size, h: b.size },
    pause: { x: D.pause.x, y: T + D.pause.y, w: D.pause.d, h: D.pause.d },
    levelBar: { x: D.levelBar.x, y: T + D.levelBar.y, w: D.levelBar.w, h: D.levelBar.h },
    score: { x: W - D.score.right - D.score.w, y: T + D.score.y, w: D.score.w, h: D.score.h },
    skillRow: { x: D.side, y: rowY, w: W - 2 * D.side, h: K.h },
    skills: [{ x: D.side, y: rowY, w: K.tileW, h: K.tile }, { x: W - D.side - K.tileW, y: rowY, w: K.tileW, h: K.tile }],
    energy: {
      bar: { x: barX, y: rowY + (K.h - K.barH) / 2, w: barW, h: K.barH },
      chip: { x: (W - K.chipW) / 2, y: rowY + (K.h - K.chipH) / 2, w: K.chipW, h: K.chipH },
    },
    playArea: { x: 0, y: b.y, w: W, h: hm - b.y },
    hintTrack: dpad ? null : { x: (W - H.trackW) / 2, y: trackY, w: H.trackW, h: H.trackH },
    hint: dpad ? null : { x: H.x, y: trackY + H.trackH + H.trackGap, w: H.w, h: H.h },
    dpad: dpad ? { up: key(W / 2, top), left: key(W / 2 - dx, top + mid), right: key(W / 2 + dx, top + mid), down: key(W / 2, top + 2 * mid) } : null,
  };
}

// D4-P5-R2 / HUD-TOP-R12 Direction A stacked motion track: swipe rail strictly above the steer-hint text, zero overlap.
export function hintPlacement(
  l: D3HudLayout,
): { track: R; hint: { cx: number; cy: number }; hand: { x: number; y: number } } | null {
  if (!l.hint || !l.hintTrack) return null;
  const t = l.hintTrack;
  return {
    track: t,
    hint: { cx: l.hint.x + l.hint.w / 2, cy: l.hint.y + l.hint.h / 2 },
    hand: { x: t.x + t.w / 2, y: t.y + t.h / 2 + 2 },
  };
}
