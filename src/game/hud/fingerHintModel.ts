// D3-R26/R28 RUN-LOOK-R9 swipe hint pose: the hand appears, glides from -travel/2 to +travel/2, holds, fades and starts again. Static under Reduce Motion.
import type { MotionD3Balance } from '../config/gameBalance';
import { clamp01, cubicOut } from '../motion/curves';
const PH = { inEnd: 0.06, pressEnd: 0.16, travelEnd: 0.76, holdEnd: 0.92, outEnd: 0.97 } as const;

/** `trail` is the share of the way that is covered (0..1). */
export interface FingerPose { dx: number; alpha: number; press: boolean; trail: number }

export function fingerPose(t: number, reduced: boolean, c: Pick<MotionD3Balance, 'hintLoopMs' | 'hintTravelPx'>): FingerPose {
  if (reduced) return { dx: 0, alpha: 1, press: false, trail: 0 };
  const half = c.hintTravelPx / 2;
  const u = (((t % c.hintLoopMs) + c.hintLoopMs) % c.hintLoopMs) / c.hintLoopMs;
  if (u < PH.inEnd) return { dx: -half, alpha: clamp01(u / PH.inEnd), press: false, trail: 0 };
  if (u < PH.pressEnd) return { dx: -half, alpha: 1, press: true, trail: 0 };
  if (u < PH.travelEnd) {
    const trail = cubicOut(clamp01((u - PH.pressEnd) / (PH.travelEnd - PH.pressEnd)));
    return { dx: -half + c.hintTravelPx * trail, alpha: 1, press: true, trail };
  }
  if (u < PH.holdEnd) return { dx: half, alpha: 1, press: false, trail: 1 };
  if (u < PH.outEnd) return { dx: half, alpha: 1 - clamp01((u - PH.holdEnd) / (PH.outEnd - PH.holdEnd)), press: false, trail: 1 };
  return { dx: -half, alpha: 0, press: false, trail: 0 };
}
/** D3-R26 C3: touch devices, only where the hint text has a slot, only while the run waits; META3-R15 off when Show Hints is off. */
export const fingerShown = (touch: boolean, hasHintSlot: boolean, waiting: boolean, hintsOn = true): boolean => hintsOn && touch && hasHintSlot && waiting;
