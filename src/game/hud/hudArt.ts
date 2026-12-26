// RUN-LOOK-R4 one recipe for every static HUD part: dark outline, coloured rim, teal glass, hard bottom lip, one highlight.
// Each part is an SVG that the run bundle rasterises once (RUN-LOOK-R11). Sizes in D3 px (360-wide board). Pure: no Phaser.
import { TOKENS } from '../uiTokens';

export type HudPart = 'pauseDisc' | 'pauseBars' | 'playGlyph' | 'levelPill' | 'levelBadge' | 'scorePill' | 'scoreStar'
  | 'socket' | 'socketOff' | 'socketLocked' | 'socketEmpty' | 'socketLit' | 'socketGlow' | 'rail' | 'energyBadge' | 'swipeTrail'
  | 'energyBolt' | 'levelFill' | 'energyFill' | 'energyFillFull';

/** The lip under a part belongs to its height. */
const LIP = 3;
export const HUD_PART: Record<HudPart, { readonly w: number; readonly h: number }> = {
  pauseDisc: { w: 52, h: 52 + LIP }, pauseBars: { w: 22, h: 22 }, playGlyph: { w: 22, h: 22 },
  levelPill: { w: 178, h: 32 + LIP }, levelBadge: { w: 50, h: 50 + LIP },
  scorePill: { w: 82, h: 32 + LIP }, scoreStar: { w: 42, h: 44 },
  socket: { w: 64, h: 62 }, socketOff: { w: 64, h: 62 }, socketLocked: { w: 64, h: 62 }, socketEmpty: { w: 64, h: 62 },
  socketLit: { w: 42, h: 42 }, socketGlow: { w: 84, h: 84 },
  rail: { w: 268, h: 29 + LIP }, energyBadge: { w: 96, h: 33 + LIP },
  energyBolt: { w: 20, h: 25 }, swipeTrail: { w: 84, h: 13 },
  levelFill: { w: 154, h: 20 }, energyFill: { w: 80, h: 17 }, energyFillFull: { w: 80, h: 17 },
};
/** Texture px per D3 px: sharp on a phone with three device px per CSS px. */
export const HUD_PART_SCALE = 3;
export const hudPartKey = (p: HudPart): string => `hud-part-${p}`;

const F = TOKENS.d4run.family;
/** RUN-LOOK-R7 CSS saturate and brightness of a socket without energy. */
const MUTED = { saturate: 0.45, brightness: 0.78 } as const;

const vertical = (id: string, stops: readonly (readonly [number, string])[]): string =>
  `<linearGradient id="${id}" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const GRADIENT = {
  rim: vertical('rim', [[0, F.rim[0]], [0.45, F.rim[1]], [1, F.rim[2]]]),
  railRim: vertical('railRim', [[0, TOKENS.d4run.energy.trackBorder], [0.45, F.rim[1]], [1, F.rim[2]]]),
  gold: vertical('gold', [[0, F.gold[0]], [0.45, F.gold[1]], [1, F.gold[2]]]),
  glass: vertical('glass', [[0, F.glass[0]], [1, F.glass[1]]]),
  juice: vertical('juice', [[0, F.juice[0]], [0.2, F.juice[1]], [0.28, F.juice[2]], [1, F.juice[3]]]),
  power: vertical('power', [[0.16, F.power[0]], [0.26, F.power[1]], [0.78, F.power[2]], [1, F.power[3]]]),
  powerFull: vertical('powerFull', [[0.16, F.powerFull[0]], [0.26, F.powerFull[1]], [0.78, F.powerFull[2]], [1, F.powerFull[3]]]),
  bars: vertical('bars', [[0.7, F.bars[0]], [0.7, F.bars[1]]]),
  disc: `<radialGradient id="disc" cy=".7"><stop stop-color="${F.disc[0]}"/>`
    + `<stop offset="1" stop-color="${F.disc[1]}"/></radialGradient>`,
  cream: `<radialGradient id="cream" cy=".35"><stop stop-color="${F.cream[0]}"/>`
    + `<stop offset="1" stop-color="${F.cream[1]}"/></radialGradient>`,
  lit: `<radialGradient id="lit" cy=".62" r=".8"><stop stop-color="${F.lit[0]}"/><stop offset=".55" stop-color="${F.lit[1]}"/>`
    + `<stop offset="1" stop-color="${F.lit[2]}"/></radialGradient>`,
  glow: `<radialGradient id="glow">${[[0.57, 0.9], [0.69, 0.55], [0.81, 0.18], [0.95, 0]]
    .map(([o, a]) => `<stop offset="${o}" stop-color="${F.glow}" stop-opacity="${a}"/>`).join('')}</radialGradient>`,
  trail: `<linearGradient id="trail"><stop stop-color="${F.trail}" stop-opacity="0"/>`
    + `<stop offset="1" stop-color="${F.trail}"/></linearGradient>`,
} as const;
type Paint = keyof typeof GRADIENT;

const svg = (p: HudPart, paints: readonly Paint[], body: string): string => {
  const { w, h } = HUD_PART[p];
  const defs = paints.map(k => GRADIENT[k]).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>`;
};
const rect = (x: number, y: number, w: number, h: number, r: number, fill: string): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const circle = (x: number, y: number, r: number, fill: string): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

/** Lip, outline, rim, inner outline, glass. */
function pill(w: number, h: number, rim: 'rim' | 'gold'): string {
  const r = h / 2, ring = (inset: number, fill: string): string => rect(inset, inset, w - 2 * inset, h - 2 * inset, r - inset, fill);
  return rect(0, LIP, w, h, r, F.lip) + ring(0, F.outline) + ring(1.8, `url(#${rim})`) + ring(5, F.outline) + ring(6, 'url(#glass)');
}
function disc(x: number, y: number, r: number, rim: 'rim' | 'gold', face: 'disc' | 'cream'): string {
  return circle(x, y + LIP, r, F.lip) + circle(x, y, r, F.outline) + circle(x, y, r - 1.8, `url(#${rim})`)
    + circle(x, y, r - 5, F.outline) + circle(x, y, r - 6, `url(#${face})`);
}
/** Thin light along the level lane, on the glass and on the fill. */
const streak = (x: number, y: number): string => `<rect x="${x}" y="${y}" width="128" height="2.6" rx="1.3" fill="${F.shine}" opacity=".28"/>`;
const gloss = (x: number, y: number, r: number): string =>
  `<path d="M${x - r * 0.82} ${y - r * 0.18}A${r * 0.84} ${r * 0.84} 0 0 1 ${x - r * 0.05} ${y - r * 0.84}" fill="none" `
  + `stroke="${F.shine}" stroke-opacity=".75" stroke-width="2.4" stroke-linecap="round"/>`;

function star(x: number, y: number): string {
  const R = 15.5, r = 9.4;
  const d = 'M' + Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R;
    return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`;
  }).join('L') + 'Z';
  return `<path d="${d}" fill="${F.outline}" stroke="${F.outline}" stroke-width="9.5" stroke-linejoin="round" transform="translate(0 2)"/>`
    + `<path d="${d}" fill="url(#gold)" stroke="url(#gold)" stroke-width="5.5" stroke-linejoin="round"/>`
    + `<ellipse cx="${x - 4}" cy="${y - 6}" rx="1.9" ry="4" transform="rotate(28 ${x - 4} ${y - 6})" fill="${F.sparkle}"/>`
    + `<circle cx="${x - 9}" cy="${y - 0.9}" r="1.5" fill="${F.sparkle}"/>`;
}

const PADLOCK = 'M25.5 25v-5.5a6.5 6.5 0 0 1 13 0V25';
const padlock = (): string =>
  `<path d="${PADLOCK}" fill="none" stroke="${F.outline}" stroke-width="7.5"/>`
  + `<path d="${PADLOCK}" fill="none" stroke="${F.lock[0]}" stroke-width="4"/>`
  + `<rect x="21" y="23" width="22" height="16.5" rx="5" fill="${F.lock[0]}" stroke="${F.outline}" stroke-width="2"/>`
  + `<path d="M24 26.5h11" stroke="${F.lock[1]}" stroke-width="2" stroke-linecap="round"/>`
  + circle(32, 30.5, 2.4, F.outline) + rect(31, 31, 2, 5, 1, F.outline);
const bareSocket = (inside = ''): string => disc(32, 27, 26, 'rim', 'disc') + inside + gloss(32, 27, 21);
/** Round socket with the cream cost plate at its foot. */
const socket = (inside = ''): string => bareSocket(inside)
  + rect(12, 46, 40, 16, 8, F.lip) + rect(12, 44, 40, 16, 8, F.outline) + rect(13.8, 45.8, 36.4, 12.4, 6.2, 'url(#cream)');

/** CSS saturate() then brightness() on every colour of an SVG. */
function muted(source: string): string {
  const s = MUTED.saturate, k = MUTED.brightness;
  const rows = [[0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s], [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s]];
  const channel = (v: number): string => Math.round(Math.min(255, Math.max(0, k * v))).toString(16).padStart(2, '0');
  return source.replace(/#[0-9a-f]{6}/gi, hex => {
    const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return '#' + rows.map(r => channel(r.reduce((sum, v, i) => sum + v * c[i]!, 0))).join('');
  });
}

const BODY: Record<HudPart, () => string> = {
  pauseDisc: () => svg('pauseDisc', ['rim', 'disc'], disc(26, 26, 26, 'rim', 'disc') + gloss(26, 26, 21)),
  pauseBars: () => svg('pauseBars', ['bars'], [2, 13.4].map(x =>
    `<rect x="${x}" y="2" width="7.6" height="18.5" rx="3.4" fill="url(#bars)" stroke="${F.outline}" stroke-width="1.6"/>`).join('')),
  playGlyph: () => svg('playGlyph', ['bars'],
    `<path d="M6 3.5L18.5 11L6 18.5Z" fill="url(#bars)" stroke="${F.outline}" stroke-width="5" `
    + `stroke-linejoin="round" paint-order="stroke"/>`),
  levelPill: () => svg('levelPill', ['rim', 'glass'], pill(178, 32, 'rim') + streak(38, 8.6)),
  levelBadge: () => svg('levelBadge', ['gold', 'cream'], disc(25, 25, 25, 'gold', 'cream')),
  scorePill: () => svg('scorePill', ['rim', 'glass'], pill(82, 32, 'rim')),
  scoreStar: () => svg('scoreStar', ['gold'], star(21, 21)),
  socket: () => svg('socket', ['rim', 'disc', 'cream'], socket()),
  socketOff: () => muted(BODY.socket()),
  socketLocked: () => svg('socketLocked', ['rim', 'disc', 'cream'], socket(padlock())),
  socketEmpty: () => svg('socketEmpty', ['rim', 'disc'], bareSocket(padlock())),
  socketLit: () => svg('socketLit', ['lit'], circle(21, 21, 21, 'url(#lit)')),
  socketGlow: () => svg('socketGlow', ['glow'], circle(42, 42, 42, 'url(#glow)')),
  rail: () => svg('rail', ['railRim', 'glass'], rect(0, LIP, 268, 29, 14.5, F.lip) + rect(0, 0, 268, 29, 14.5, F.outline)
    + rect(1.8, 1.8, 264.4, 25.4, 12.7, 'url(#railRim)') + rect(4.8, 4.8, 258.4, 19.4, 9.7, F.outline)
    + rect(6, 6, 256, 17, 8.5, 'url(#glass)')),
  energyBadge: () => svg('energyBadge', ['gold', 'glass'], pill(96, 33, 'gold')),
  energyBolt: () => svg('energyBolt', ['gold'], `<path d="M13 3L2.5 14.5H9L6 22.5L17 10.5H10.5Z" fill="url(#gold)" `
    + `stroke="${F.outline}" stroke-width="4.5" stroke-linejoin="round" paint-order="stroke"/>`),
  levelFill: () => svg('levelFill', ['juice'], rect(0, 0, 154, 20, 10, 'url(#juice)') + streak(20, 2.6)),
  energyFill: () => svg('energyFill', ['power'], rect(0, 0, 80, 17, 8.5, 'url(#power)')),
  energyFillFull: () => svg('energyFillFull', ['powerFull'], rect(0, 0, 80, 17, 8.5, 'url(#powerFull)')),
  swipeTrail: () => svg('swipeTrail', ['trail'], rect(0, 0, 84, 13, 6.5, 'url(#trail)')),
};
export const hudPartSvg = (p: HudPart): string => BODY[p]();
