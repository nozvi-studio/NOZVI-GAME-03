// HUD-TOP-R1/R13 + HUD-SKILL-R1/R8 in-run layout in D3 board px (360 wide). Pure, no Phaser.
export const D3_RUN = {
  // RUN-LOOK-R10 `rowY` and `rowGap` (under the skill row) grow from short to tall and then stay.
  short: { h: 640, top: 0, rowY: 64, rowGap: 8 }, tall: { h: 780, top: 22, rowY: 70, rowGap: 14 },
  boardSize: 340, boardGap: 8,
  pause: { x: 10, y: 4, d: 52 },
  // Offsets inside the rect: badge at its left end, then the pill with the fill lane in its glass.
  levelBar: {
    x: 65, aloneX: 38, y: 5, w: 187, h: 50, pillX: 9, pillY: 10, pillH: 32, laneX: 27, laneY: 16, capLabelFont: 9.5, capFont: 21, capFontWide: 19,
    labelRight: 178, maxCenter: 114, quotaFont: 15.5, mangoW: 19, mangoH: 23, mangoGap: 3, font: 16, padX: 6, msgIcon: 16, msgGap: 5, msgMinFont: 14,
  },
  score: { right: 6, y: 12, w: 95, h: 38, pillX: 13, pillY: 3, starX: -2, starY: -2.5, font: 17.5, textX: 64, laneW: 54 },
  skillRow: { side: 4, h: 62, tileW: 64, tile: 62, barY: 15.5, barH: 29, chipW: 96, chipY: 15, chipH: 33, chipFont: 19, costFont: 13, unlockFont: 11 },
  bottom: { pad: 12 },
  hint: { x: 100, w: 160, h: 20, font: 16, stroke: 4, trackW: 142, trackH: 78, trackGap: 8, handW: 60, handH: 75 },
  // DPAD-R1/R2 key size scales with the space under the board (minKey..maxKey); dx / midDy are fractions of the key; block = reserved minimum height; dead = dead-zone radius / key.
  dpad: { minKey: 50, maxKey: 68, dx: 1.08, midDy: 0.92, block: 142, dead: 0.35 },
  // ONB-R23 cast hint. `side`, `tap` and `bubble` (its bottom) are heights below the board:
  // `short` at 640, `tall` (the mockup) from 780 on.
  castHint: {
    tapX: 92, handX: 2, handY: -2, tilt: 20, lift: 12, pivotX: 0.4, ringD: 64, ringMax: 1.25,
    bubbleX: 120, bubbleMaxW: 316, edge: 12, bubbleRight: 348,
    short: { side: 6, tap: 42, handW: 45, handH: 56, bubble: 156, bubbleH: 44 },
    tall: { side: 12, tap: 74, handW: 50, handH: 62, bubble: 208, bubbleH: 52 },
  },
} as const;

// D4-P5-R1/R2 flat Duolingo Modern in-run metrics (360-wide board px).
export const D4_RUN = {
  board: { radius: 14, lip: 4, stroke: 5 },
} as const;

export interface R { x: number; y: number; w: number; h: number }
export interface D3HudLayout {
  board: R; pause: R; levelBar: R; score: R;
  skillRow: R; skills: readonly [R, R]; energy: { bar: R; chip: R };
  playArea: R; hintTrack: R | null; hint: R | null;
  dpad: { up: R; left: R; right: R; down: R } | null;
}
const W = 360;
/** 0 on the short canvas, 1 on the tall one, more above it. */
const tallness = (hm: number): number => (hm - D3_RUN.short.h) / (D3_RUN.tall.h - D3_RUN.short.h);
const between = (k: 'top' | 'rowY' | 'rowGap', t: number): number => Math.round(D3_RUN.short[k] + (D3_RUN.tall[k] - D3_RUN.short[k]) * t);
const topOff = (hm: number): number => between('top', tallness(hm));
const rowTop = (hm: number): number => topOff(hm) + between('rowY', Math.min(1, tallness(hm)));
// HUD-SKILL-R1/R8 board rect: under the skill row; the whole top group shifts down on taller canvases.
export function boardRect(hm: number): { x: number; y: number; size: number } {
  const D = D3_RUN, y = rowTop(hm) + D.skillRow.h + between('rowGap', Math.min(1, tallness(hm)));
  const need = D.boardGap + D.dpad.block + D.bottom.pad;
  const size = Math.min(D.boardSize, hm - y - need);
  return { x: (W - size) / 2, y, size };
}
// HUD-TOP-R1/R13 + HUD-SKILL-R1 every in-run rect for a canvas `hm` board px tall, D-pad on or off.
// ONB-R10 without a pause button only the level bar moves, into its place; the `pause` rect is then unused.
export function d3HudLayout(hm: number, dpad: boolean, pauseButton = true): D3HudLayout {
  const D = D3_RUN, T = topOff(hm), b = boardRect(hm), be = b.y + b.size, K = D.skillRow;
  const rowY = rowTop(hm), barX = K.side + K.tileW, barW = W - 2 * barX;
  // DPAD-R1/R2 the cross is centred in the space between the board and the bottom pad; keys grow with that space.
  const P = D.dpad, padTop = be + D.boardGap, avail = hm - D.bottom.pad - padTop;
  const k = Math.max(P.minKey, Math.min(P.maxKey, Math.floor(avail / (1 + 2 * P.midDy)))), mid = k * P.midDy, dx = k * P.dx;
  const top = padTop + Math.max(0, (avail - (k + 2 * mid)) / 2);
  const key = (cx: number, y: number): R => ({ x: cx - k / 2, y, w: k, h: k });
  const H = D.hint, totalHintH = H.trackH + H.trackGap + H.h;
  const zoneTop = be + D.boardGap, zoneBot = hm - D.bottom.pad;
  const trackY = Math.round(zoneTop + (zoneBot - zoneTop - totalHintH) / 2);
  return {
    board: { x: b.x, y: b.y, w: b.size, h: b.size },
    pause: { x: D.pause.x, y: T + D.pause.y, w: D.pause.d, h: D.pause.d },
    levelBar: { x: pauseButton ? D.levelBar.x : D.levelBar.aloneX, y: T + D.levelBar.y, w: D.levelBar.w, h: D.levelBar.h },
    score: { x: W - D.score.right - D.score.w, y: T + D.score.y, w: D.score.w, h: D.score.h },
    skillRow: { x: K.side, y: rowY, w: W - 2 * K.side, h: K.h },
    skills: [{ x: K.side, y: rowY, w: K.tileW, h: K.tile }, { x: W - K.side - K.tileW, y: rowY, w: K.tileW, h: K.tile }],
    energy: {
      bar: { x: barX, y: rowY + K.barY, w: barW, h: K.barH },
      chip: { x: (W - K.chipW) / 2, y: rowY + K.chipY, w: K.chipW, h: K.chipH },
    },
    playArea: { x: 0, y: b.y, w: W, h: hm - b.y },
    hintTrack: dpad ? null : { x: (W - H.trackW) / 2, y: trackY, w: H.trackW, h: H.trackH },
    hint: dpad ? null : { x: H.x, y: trackY + H.trackH + H.trackGap, w: H.w, h: H.h },
    dpad: dpad ? { up: key(W / 2, top), left: key(W / 2 - dx, top + mid), right: key(W / 2 + dx, top + mid), down: key(W / 2, top + 2 * mid) } : null,
  };
}

// D4-P5-R2 / HUD-TOP-R12 RUN-LOOK-R9 the swiping hand stands strictly above the steer-hint text, zero overlap.
export function hintPlacement(
  l: D3HudLayout,
): { track: R; hint: { cx: number; cy: number } } | null {
  if (!l.hint || !l.hintTrack) return null;
  const t = l.hintTrack;
  return {
    track: t,
    hint: { cx: l.hint.x + l.hint.w / 2, cy: l.hint.y + l.hint.h / 2 },
  };
}

/** `hand` is the point its picture hangs from and its size; `handBox` and `ring` are all they ever cover. */
export interface CastHintPlace {
  side: R; tap: { x: number; y: number }; ring: R; handBox: R;
  hand: { x: number; y: number; w: number; h: number }; bubble: { cx: number; y: number; h: number };
}
type CastSize = keyof typeof D3_RUN.castHint.short;

// ONB-R23 the lit left half under the board; rings, hand and bubble keep the mockup's order and move together on a short canvas.
export function castHintPlacement(l: D3HudLayout): CastHintPlace {
  const C = D3_RUN.castHint, hm = l.playArea.y + l.playArea.h, be = l.board.y + l.board.h;
  const t = Math.max(0, Math.min(1, tallness(hm)));
  const at = (k: CastSize): number => Math.round(C.short[k] + (C.tall[k] - C.short[k]) * t);
  const tap = { x: C.tapX, y: be + at('tap') }, hand = { x: tap.x + C.handX, y: tap.y + C.handY, w: at('handW'), h: at('handH') };
  const sin = Math.sin(C.tilt * Math.PI / 180), cos = Math.cos(C.tilt * Math.PI / 180);
  const left = -C.pivotX * hand.w, right = (1 - C.pivotX) * hand.w, d = C.ringD * C.ringMax;
  return {
    side: { x: 0, y: be + at('side'), w: W / 2, h: hm - be - at('side') },
    tap,
    ring: { x: tap.x - d / 2, y: tap.y - d / 2, w: d, h: d },
    hand,
    handBox: { // tilted to the left, pressed down or lifted
      x: hand.x + left * cos, y: hand.y - right * sin,
      w: (right - left) * cos + (hand.h + C.lift) * sin, h: (right - left) * sin + (hand.h + C.lift) * cos,
    },
    bubble: { cx: C.bubbleX, y: be + at('bubble') - at('bubbleH'), h: at('bubbleH') },
  };
}
