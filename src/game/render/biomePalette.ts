import { SKIN_BODY, activeSkin, type SkinId } from '../art/skins';
import { TOKENS, toInt } from '../uiTokens';

// D3-R4 / BODY-JELLY-R2 per-biome board look: frame, two-tone checker of one hue, outline set, and per-skin jelly snake palette. Pure: no Phaser.
export interface BoardLook {
  biome: number; frame: number; groundA: number; groundB: number;
  outline: { snake: number; mango: number; rock: number; warn: number };
  snake: { skin: SkinId; body: number; bodyB: number; head: number; belly: number; tip: number; pattern: number; stripe: number };
  edge: number; woodEdge: number; // hazard outlines (= outline.rock)
}
const STORM = 6;

export function mixInt(a: number, b: number, t: number): number {
  const ch = (s: number): number => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
const channel = (v: number): number => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminance = (c: number): number => 0.2126 * channel((c >> 16) & 255) + 0.7152 * channel((c >> 8) & 255) + 0.0722 * channel(c & 255);
export function contrastRatio(a: number, b: number): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// MEC-011-R4 / BODY-JELLY-R2 / Mystic Art Direction deep-rich 6-biome boards; luminous outlines keep >= 3:1 on all cells.
export function boardLook(biome: number, skin: SkinId = activeSkin()): BoardLook {
  const n = Math.min(STORM, Math.max(1, Math.round(biome)));
  const d4run = TOKENS.d4run;
  const cells = d4run.cells[n - 1]!, frameHex = d4run.frame[n - 1]!;
  const o = TOKENS.d3.outlineStorm, s = SKIN_BODY[skin];
  const outline = { snake: toInt(s.outlineStorm), mango: toInt(o.mango), rock: toInt(o.rock), warn: toInt(o.warn) };
  return { biome: n, frame: toInt(frameHex), groundA: toInt(cells[0]), groundB: toInt(cells[1]), outline,
    snake: { skin, body: toInt(s.body), bodyB: toInt(s.bodyB), head: toInt(s.head), belly: toInt(s.belly), tip: toInt(s.tip), pattern: toInt(s.pattern), stripe: toInt(s.stripe) },
    edge: outline.rock, woodEdge: outline.rock };
}
/** D3-R2 outline colour each hazard family draws with in a biome; every entry keeps >= 3:1 on both cells of all biomes. */
export const HAZARD_EDGES: Record<'fence' | 'hedge' | 'mud' | 'ice' | 'stone' | 'coconut' | 'bomb' | 'npc' | 'spike' | 'gate' | 'shrink', (l: BoardLook) => number> = {
  fence: l => l.woodEdge, hedge: l => l.edge, mud: l => l.woodEdge, ice: l => l.edge, stone: l => l.edge, coconut: l => l.edge,
  bomb: l => l.outline.warn, npc: l => l.edge, spike: l => l.edge, gate: l => l.edge, shrink: l => l.outline.warn,
};
export const DEFAULT_LOOK: BoardLook = boardLook(1, 'snake');
