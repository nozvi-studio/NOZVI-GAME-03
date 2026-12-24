// D3-R26/R28 Direction A stacked swipe-rail hand pose: centred opaque glide from -travel/2 to +travel/2, brief fade at loop ends, static under reduced motion.
import type { MotionD3Balance } from '../config/gameBalance';
import { clamp01, cubicOut } from '../motion/curves';
const PH = { inEnd: 0.06, pressEnd: 0.16, travelEnd: 0.76, holdEnd: 0.92, outEnd: 0.97 } as const;
const END_ALPHA = 0.45;

export function fingerPose(t: number, reduced: boolean, c: Pick<MotionD3Balance, 'hintLoopMs' | 'hintTravelPx'>):
  { dx: number; alpha: number; press: boolean } {
  if (reduced) return { dx: 0, alpha: 1, press: false };
  const half = c.hintTravelPx / 2;
  const u = (((t % c.hintLoopMs) + c.hintLoopMs) % c.hintLoopMs) / c.hintLoopMs;
  if (u < PH.inEnd) {
    const k = clamp01(u / PH.inEnd);
    return { dx: -half, alpha: END_ALPHA + (1 - END_ALPHA) * k, press: false };
  }
  if (u < PH.pressEnd) return { dx: -half, alpha: 1, press: true };
  if (u < PH.travelEnd) {
    const k = cubicOut(clamp01((u - PH.pressEnd) / (PH.travelEnd - PH.pressEnd)));
    return { dx: -half + c.hintTravelPx * k, alpha: 1, press: true };
  }
  if (u < PH.holdEnd) return { dx: half, alpha: 1, press: false };
  if (u < PH.outEnd) {
    const k = clamp01((u - PH.holdEnd) / (PH.outEnd - PH.holdEnd));
    return { dx: half, alpha: 1 - (1 - END_ALPHA) * k, press: false };
  }
  const k = clamp01((u - PH.outEnd) / (1 - PH.outEnd));
  return { dx: half - c.hintTravelPx * k, alpha: END_ALPHA, press: false };
}
/** D3-R26 C3: touch devices, only where the hint text has a slot, only while the run waits; META3-R15 off when Show Hints is off. */
export const fingerShown = (touch: boolean, hasHintSlot: boolean, waiting: boolean, hintsOn = true): boolean => hintsOn && touch && hasHintSlot && waiting;
