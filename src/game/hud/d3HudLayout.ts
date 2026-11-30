// HUD-TOP-R1/R13 + HUD-SKILL-R1/R8 in-run layout in D3 board px (360 wide). Pure, no Phaser.
export const D3_RUN = {
  short: { h: 640, top: 0 }, tall: { h: 780, top: 28 },
  side: 10, boardSize: 340, boardGap: 8,
  pause: { x: 12, y: 12, d: 48 },
  levelBar: { x: 68, y: 14, w: 190, h: 40, capW: 58, capLabelFont: 10, capFont: 18, font: 16, quotaFont: 14, scrimH: 22, scrimPadX: 8, scrimInset: 6, mangoIcon: 13, msgIcon: 16, msgGap: 5, msgMinFont: 14 },
  score: { right: 12, y: 14, w: 82, h: 40, icon: 18, font: 16, padX: 9, gap: 5 },
  skillRow: { y: 68, h: 48, tileW: 56, tile: 48, gap: 4, barH: 16, chipW: 48, chipH: 24, chipFont: 13, costFont: 11.5, icon: 24, ring: 3.5, radius: 13, tagH: 18, tagFont: 10 },
  bottom: { pad: 12, hintDy: 28 },
  hint: { x: 100, w: 160, h: 20, font: 14, shadowY: 2 },
  dpad: { key: 50, dx: 54, upDy: 0, midDy: 46, downDy: 92, block: 142 },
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
  playArea: R; hint: R | null;
  dpad: { up: R; left: R; right: R; down: R } | null;
}
const W = 360;
// MEC-003-R21 ?debug=1 only: "+1" bottom left, "Key" bottom right, on the canvas bottom edge.
export function debugRects(hm: number): { next: R; key: R } {
  const G = D3_RUN.debug, y = hm - G.bottom - G.h;
  return { next: { x: G.side, y, w: G.nextW, h: G.h }, key: { x: W - G.side - G.keyW, y, w: G.keyW, h: G.h } };
}
const topOff = (hm: number): number => { const D = D3_RUN; return Math.round(D.short.top + (D.tall.top - D.short.top) * (hm - D.short.h) / (D.tall.h - D.short.h)); };
// HUD-SKILL-R1/R8 board rect: under the skill row; the whole top group shifts down on taller canvases.
export function boardRect(hm: number): { x: number; y: number; size: number } {
  const D = D3_RUN, y = topOff(hm) + D.skillRow.y + D.skillRow.h + D.boardGap;
  const need = D.boardGap + D.dpad.block + D.bottom.pad;
  const size = Math.min(D.boardSize, hm - y - need);
  return { x: (W - size) / 2, y, size };
}
// HUD-TOP-R1/R13 + HUD-SKILL-R1 every in-run rect for a canvas `hm` board px tall, D-pad on or off.
export function d3HudLayout(hm: number, dpad: boolean): D3HudLayout {
  const D = D3_RUN, T = topOff(hm), b = boardRect(hm), be = b.y + b.size, K = D.skillRow;
  const rowY = T + K.y, barX = D.side + K.tileW + K.gap, barW = W - 2 * barX;
  const P = D.dpad, top = hm - D.bottom.pad - P.block;
  const key = (cx: number, y: number): R => ({ x: cx - P.key / 2, y, w: P.key, h: P.key });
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
    hint: dpad ? null : { x: D.hint.x, y: be + D.bottom.hintDy, w: D.hint.w, h: D.hint.h },
    dpad: dpad ? { up: key(W / 2, top + P.upDy), left: key(W / 2 - P.dx, top + P.midDy), right: key(W / 2 + P.dx, top + P.midDy), down: key(W / 2, top + P.downDy) } : null,
  };
}

const overlaps = (a: R, b: R, pad = 2): boolean =>
  a.x - pad < b.x + b.w && a.x + a.w + pad > b.x && a.y - pad < b.y + b.h && a.y + a.h + pad > b.y;

// D4-P5-R2 first-input finger + hint placement that never enters a skill button or its cost badge.
export function hintPlacement(
  l: D3HudLayout,
  hintW: number,
  finger: { tip: number; bodyW: number; bodyH: number; gap: number; dy: number },
  badges: readonly R[],
  swingDx = 12,
): { hint: { cx: number; cy: number }; finger: { x: number; y: number } } | null {
  if (!l.hint) return null;
  const cx = l.hint.x + l.hint.w / 2, cy = l.hint.y + l.hint.h / 2;
  const obstacles: R[] = [l.skills[0], l.skills[1], ...badges];
  const halfW = Math.max(finger.tip, finger.bodyW / 2) + Math.abs(swingDx);
  const clear = (fx: number, fy: number): boolean => {
    const box: R = { x: fx - halfW, y: fy - finger.tip, w: halfW * 2, h: finger.tip + Math.max(finger.tip, finger.bodyH) };
    return obstacles.every(o => !overlaps(box, o));
  };
  const leftX = cx - finger.gap - hintW / 2, rightX = cx + finger.gap + hintW / 2, sideY = cy + finger.dy;
  if (clear(leftX, sideY)) return { hint: { cx, cy }, finger: { x: leftX, y: sideY } };
  if (clear(rightX, sideY)) return { hint: { cx, cy }, finger: { x: rightX, y: sideY } };
  return { hint: { cx, cy }, finger: { x: cx, y: cy - finger.bodyH - 2 } };
}
