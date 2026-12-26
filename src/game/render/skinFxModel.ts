import type { FxShape, SkinFxSpec } from '../../core';
import type { GameBalance } from '../config/gameBalance';

type Cfg = GameBalance['juice']['skinFx'];
export interface Particle { x: number; y: number; vx: number; vy: number; born: number; life: number; size: number; shape: FxShape; colour: number | null; slot: 'eat' | 'trail'; rot: number }
export interface SkinFxState { cfg: Cfg; eat: SkinFxSpec | null; trail: SkinFxSpec | null; reduced: boolean; countScale: number; live: Particle[]; lastLeaf: number }

/** SKA-R10 at least one particle while FX are on. */
const MIN_FX_PARTICLES = 1;
/** SKA-R10 particle count after the non-WebGL scale. */
export const scaledCount = (n: number, scale: number): number => Math.max(MIN_FX_PARTICLES, Math.round(n * scale));

// MEC-011-R22..R25 cosmetic particles of a Rare skin, in board cells; positions are cell units, times are ms; SKA-R10 countScale from the fallback matrix.
export function createSkinFx(cfg: Cfg, fx: { eat: SkinFxSpec | null; trail: SkinFxSpec | null }, reduced: boolean, countScale = 1): SkinFxState {
  return { cfg, eat: fx.eat, trail: fx.trail, reduced, countScale, live: [], lastLeaf: Number.NEGATIVE_INFINITY };
}
// MEC-011-R22 gold sparks fly out from the mouth.
export function skinFxEat(s: SkinFxState, now: number, at: { x: number; y: number }, rnd: () => number): void {
  if (s.eat === null || s.reduced) return;
  const spec = s.eat, c = s.cfg.eat, n = scaledCount(c.count, s.countScale);
  for (let i = 0; i < n; i++) {
    const a = (i + rnd()) / n * Math.PI * 2, v = c.spreadCells / c.lifeMs;
    s.live.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, born: now, life: c.lifeMs, size: c.sizeCells * (0.7 + 0.6 * rnd()), shape: spec.shape, colour: spec.colour, slot: 'eat', rot: a });
  }
}
// MEC-011-R23 one leaf per everyMs behind the tail while moving; the oldest leaf is dropped at the cap.
export function skinFxTrail(s: SkinFxState, now: number, tail: { x: number; y: number }, moving: boolean, rnd: () => number): void {
  if (s.trail === null || s.reduced || !moving || now - s.lastLeaf < s.cfg.trail.everyMs) return;
  const spec = s.trail, c = s.cfg.trail; s.lastLeaf = now; // SKA-W1-R11 trail particles carry the trail slot shape and colour
  const leaves = s.live.filter(p => p.slot === 'trail');
  if (leaves.length >= scaledCount(c.max, s.countScale)) s.live.splice(s.live.indexOf(leaves[0]!), 1);
  s.live.push({ x: tail.x, y: tail.y, vx: (rnd() - 0.5) * c.driftCells / c.lifeMs, vy: c.driftCells / c.lifeMs, born: now, life: c.lifeMs, size: c.sizeCells, shape: spec.shape, colour: spec.colour, slot: 'trail', rot: rnd() * Math.PI });
}
// Drops dead particles; the returned array is the live list (do not keep it across frames).
export function skinFxStep(s: SkinFxState, now: number): readonly Particle[] {
  s.live = s.live.filter(p => now - p.born <= p.life);
  return s.live;
}
// GRID-R6 a grow moves every board cell by +k; live particles (cell units) follow so they stay where they were on the board.
export function shiftSkinFx(s: SkinFxState, k: number): void {
  for (const p of s.live) { p.x += k; p.y += k; }
}
