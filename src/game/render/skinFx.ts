import type Phaser from 'phaser';
import { TOKENS, toInt } from '../uiTokens';
import type { Particle } from './skinFxModel';

type G = Phaser.GameObjects.Graphics;
const INNER_SHADE = 0.75;   // SKA-W1-R11 coin inner disc: each colour channel x 0.75
const shade = (c: number, k: number): number => (Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k);

// SKA-W1-R11 4-point star (today's spark look: 4 triangles).
function star4(g: G, x: number, y: number, r: number, colour: number, a: number): void {
  g.fillStyle(colour, a);
  g.fillTriangle(x, y - r, x + r * 0.28, y, x - r * 0.28, y).fillTriangle(x, y + r, x + r * 0.28, y, x - r * 0.28, y);
  g.fillTriangle(x - r, y, x, y - r * 0.28, x, y + r * 0.28).fillTriangle(x + r, y, x, y - r * 0.28, x, y + r * 0.28);
}
// SKA-W1-R11 leaf: small ellipse with an edge ring (2 fills).
function leafShape(g: G, x: number, y: number, r: number, colour: number | null, a: number, t: { leaf: number; edge: number }): void {
  g.fillStyle(colour === null ? t.edge : shade(colour, INNER_SHADE), a).fillEllipse(x, y, r * 1.5, r);
  g.fillStyle(colour ?? t.leaf, a).fillEllipse(x, y, r * 1.2, r * 0.7);
}
// SKA-W1-R11 crumb: one rounded square.
function crumb(g: G, x: number, y: number, r: number, colour: number, a: number): void {
  g.fillStyle(colour, a).fillRoundedRect(x - r * 0.5, y - r * 0.5, r, r, r * 0.25);
}
// SKA-W1-R11 bubble: outline circle plus a small highlight (1 fill).
function bubble(g: G, x: number, y: number, r: number, colour: number, a: number): void {
  g.lineStyle(Math.max(1, r * 0.18), colour, a).strokeCircle(x, y, r * 0.6);
  g.fillStyle(0xFFFFFF, a * 0.8).fillCircle(x - r * 0.2, y - r * 0.2, r * 0.14);
}
// SKA-W1-R11 drop: circle with a triangle tip on top (2 fills).
function drop(g: G, x: number, y: number, r: number, colour: number, a: number): void {
  g.fillStyle(colour, a).fillCircle(x, y + r * 0.15, r * 0.45);
  g.fillTriangle(x - r * 0.4, y, x + r * 0.4, y, x, y - r * 0.7);
}
// SKA-W1-R11 coin: disc with a darker inner disc (2 fills).
function coin(g: G, x: number, y: number, r: number, colour: number, a: number): void {
  g.fillStyle(colour, a).fillCircle(x, y, r * 0.6);
  g.fillStyle(shade(colour, INNER_SHADE), a).fillCircle(x, y, r * 0.35);
}

// MEC-011-R22/R23 / SKA-W1-R11 draws the live particles by shape and colour (null colour = token colours); all fade out with age.
export function drawSkinFx(g: G, live: readonly Particle[], now: number, cell: number): void {
  const t = TOKENS.d3.skinFx, spark = toInt(t.spark), tl = { leaf: toInt(t.leaf), edge: toInt(t.leafEdge) };
  for (const p of live) {
    const k = Math.min(1, (now - p.born) / p.life), a = 1 - k, x = (p.x + p.vx * (now - p.born)) * cell, y = (p.y + p.vy * (now - p.born)) * cell, r = p.size * cell;
    const c = p.colour ?? spark;
    switch (p.shape) {
      case 'leaf': leafShape(g, x, y, r, p.colour, a, tl); break;
      case 'crumb': crumb(g, x, y, r, c, a); break;
      case 'bubble': bubble(g, x, y, r, c, a); break;
      case 'drop': drop(g, x, y, r, c, a); break;
      case 'coin': coin(g, x, y, r, c, a); break;
      default: star4(g, x, y, r, c, a); // star4 and the shapes not drawn in wave 1 (ring, glowDot, spark, bat, petal)
    }
  }
}
