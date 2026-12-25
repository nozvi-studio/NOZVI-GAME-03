// P3a-R2 the eaten energy orb: a hop on its cell, a curved flight into the energy bar, a glow where it lands. Pure.
import type { Pt } from './types';

export const PULL_TRAIL = 10;
export interface OrbPullTiming { liftMs: number; pullMs: number; landMs: number }
export interface PullDot extends Pt { scale: number; alpha: number }
export interface PullFrame {
  orb: PullDot | null;
  /** From the orb backwards. */
  trail: PullDot[];
  /** 0..1 after the landing, null before it. */
  land: number | null;
}
/** Sideways bend and lift of the curve, as shares of the screen width. */
const BEND = 1 / 6, LIFT = 1 / 9;
const HOP = 0.45, HOP_MS_PER_LIFT = 1.8, SHRINK = 0.25, STEP = 0.03;
const TRAIL_FROM = 0.02, TRAIL_ALPHA = 0.6, TRAIL_SHRINK = 0.07;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Bends towards the middle of the screen. */
export function pullCurve(k: number, from: Pt, to: Pt, width: number): Pt {
  const u = 1 - k, side = from.x < width / 2 ? 1 : -1;
  const cx = from.x + side * width * BEND, cy = (from.y + to.y) / 2 - width * LIFT;
  return { x: u * u * from.x + 2 * u * k * cx + k * k * to.x, y: u * u * from.y + 2 * u * k * cy + k * k * to.y };
}

export function pullFrame(ms: number, from: Pt, to: Pt, width: number, t: OrbPullTiming): PullFrame {
  if (ms >= t.pullMs) return { orb: null, trail: [], land: clamp01((ms - t.pullMs) / t.landMs) };
  const k = clamp01((ms - t.liftMs) / (t.pullMs - t.liftMs)) ** 2;
  const hop = 1 + HOP * Math.sin(Math.PI * clamp01(ms / (t.liftMs * HOP_MS_PER_LIFT)));
  const trail = k <= TRAIL_FROM ? [] : Array.from({ length: PULL_TRAIL }, (_, i) => ({
    ...pullCurve(clamp01(k - (i + 1) * STEP), from, to, width),
    scale: 1 - (i + 1) * TRAIL_SHRINK, alpha: TRAIL_ALPHA * (1 - (i + 1) / (PULL_TRAIL + 1)),
  }));
  return { orb: { ...pullCurve(k, from, to, width), scale: hop * (1 - SHRINK * k), alpha: 1 }, trail, land: null };
}
