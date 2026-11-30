// PAD-R2 (prototype, owner option d) pure double-tap detector: left half of the screen = skill slot 0, right half = slot 1.
// Coordinates are CSS px; `mid` is the canvas centre x in the same space. No Phaser import.
export interface DoubleTapCfg { windowMs: number; tapMaxMs: number; tapMaxMovePx: number; maxGapPx: number; deadZonePx: number }

interface Tap { x: number; y: number; t: number; half: 0 | 1 }

export interface DoubleTap {
  down(x: number, y: number, t: number): void;
  /** Returns the slot to fire when this release completes a double-tap, else null. */
  up(x: number, y: number, t: number, mid: number): 0 | 1 | null;
  cancel(): void;
}

export function createDoubleTap(cfg: DoubleTapCfg): DoubleTap {
  let press: { x: number; y: number; t: number } | null = null;
  let last: Tap | null = null;
  return {
    down(x, y, t) { press = { x, y, t }; },
    up(x, y, t, mid) {
      const p = press; press = null;
      if (!p) return null;
      const isTap = t - p.t <= cfg.tapMaxMs && Math.hypot(x - p.x, y - p.y) <= cfg.tapMaxMovePx;
      if (!isTap || Math.abs(p.x - mid) < cfg.deadZonePx / 2) { last = null; return null; }
      const tap: Tap = { x: p.x, y: p.y, t: p.t, half: p.x < mid ? 0 : 1 };
      const prev = last;
      if (prev && tap.t - prev.t <= cfg.windowMs && tap.half === prev.half && Math.hypot(tap.x - prev.x, tap.y - prev.y) <= cfg.maxGapPx) {
        last = null;
        return tap.half;
      }
      last = tap;
      return null;
    },
    cancel() { press = null; last = null; },
  };
}
