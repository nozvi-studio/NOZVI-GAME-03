// ONB-R23 the double-tap hint of the second run: when it shows and how it moves. Pure, no Phaser.
import type { FlowStatus } from '../flow/runFlow';
import { clamp01, lerp, sineInOut } from '../motion/curves';
import { doubleTapSlot, type SkillRowView } from './skillRowModel';

/** ONB-R23 only while a double tap on the left half would cast now (HUD-SKILL-R5), on a moving snake, never beside the swipe hint. */
export function castHintShown(skillCast: boolean, status: FlowStatus, row: SkillRowView | null,
  touch: boolean, hintsOn: boolean, dpad: boolean): boolean {
  if (skillCast || status !== 'playing' || !row?.visible || !touch || !hintsOn || dpad) return false;
  const cell = row.cells[doubleTapSlot(0, row)];
  return cell.kind === 'skill' && cell.view.state === 'ready';
}

/** `lift` is how far the hand is off the glass, D3 px along its own axis. */
export interface CastHintPose {
  glow: number; lift: number; handScale: number;
  ringScale: number; ringAlpha: number; ring2Scale: number; ring2Alpha: number;
}

/** Times as shares of the loop, from the keyframes of the mockup (d4/onboarding/guide.html). */
const GLOW = { low: 0.55, peak: 0.25 } as const;
const PRESS = { down: 0.07, second: 0.14, lift: 12, scale: 0.9 } as const;
const RING = { from: 0.05, full: 0.08, to: 0.3, alpha: 0.95, small: 0.2, big: 1.25, secondMs: 210 } as const;

const phase = (ms: number, loopMs: number): number => (((ms % loopMs) + loopMs) % loopMs) / loopMs;
const ease = (u: number, from: number, to: number): number => sineInOut((u - from) / (to - from));

/** 1 while the finger is down. */
function press(u: number): number {
  const d = PRESS.down;
  if (u >= 4 * d) return 0;
  const v = u % PRESS.second;
  return v < d ? ease(v, 0, d) : 1 - ease(v, d, 2 * d);
}
const ringScale = (u: number): number => lerp(RING.small, RING.big, ease(u, RING.from, RING.to));
function ringAlpha(u: number): number {
  if (u < RING.from || u >= RING.to) return 0;
  return RING.alpha * (u < RING.full ? ease(u, RING.from, RING.full) : 1 - clamp01(ease(u, RING.full, RING.to)));
}

export function castHintPose(now: number, loopMs: number): CastHintPose {
  const u = phase(now, loopMs), u2 = phase(now - RING.secondMs, loopMs), p = press(u);
  const glow = u < GLOW.peak ? ease(u, 0, GLOW.peak) : 1 - ease(u, GLOW.peak, 1);
  return {
    glow: lerp(GLOW.low, 1, glow),
    lift: PRESS.lift * (1 - p),
    handScale: lerp(1, PRESS.scale, p),
    ringScale: ringScale(u), ringAlpha: ringAlpha(u),
    ring2Scale: ringScale(u2), ring2Alpha: now < RING.secondMs ? 0 : ringAlpha(u2),
  };
}
