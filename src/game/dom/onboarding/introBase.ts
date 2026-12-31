// ONB-R5 what the poses and the drawing of the intro share: size, times, easing, the path of the camera. The numbers are the mockup's
// (docs/design/mockups/d4/onboarding/intro.html). No DOM.

/** The intro picture in design px; the stage scales it. */
export const INTRO_SIZE = { w: 360, h: 780 } as const;
/** Length in seconds. */
export const INTRO_S = 8;
/** Where the egg stands at the end: the middle of its foot, and its height. */
export const INTRO_EGG = { x: 180, y: 552, h: 300 } as const;
/** The ground line the actors run on. */
export const BASE = 502;
/** Seconds: the chase starts, the camera stops, the jaws shut, the egg is big. The bite scene follows the stop by `settle`. */
export const TIMES = { run: 2.75, stop: 6.15, settle: .3, bite: 6.95, big: 7.75 } as const;

export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
/** How far `t` is between `a` and `b`, 0 to 1. */
export const seg = (t: number, a: number, b: number): number => clamp((t - a) / (b - a));
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const outQ = (k: number): number => 1 - (1 - k) ** 2;
export const inQ = (k: number): number => k * k;
export const io = (k: number): number => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
export const back = (k: number): number => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
export const arc = (k: number): number => 4 * k * (1 - k);

/** Camera speed in px per second, the time it takes to get there and to brake. */
const SPEED = 250, START_S = .4, BRAKE_S = .5;

/** How far the camera has gone, in px. */
export function gone(t: number): number {
  const brakeAt = TIMES.stop - BRAKE_S;
  if (t < TIMES.run) return 0;
  if (t < TIMES.run + START_S) return SPEED * (.5 * (t - TIMES.run) ** 2 / START_S);
  const braking = t > brakeAt ? .5 * (1 - (1 - seg(t, brakeAt, TIMES.stop)) ** 2) * BRAKE_S : 0;
  return SPEED * (Math.min(t, brakeAt) - TIMES.run - START_S / 2 + braking);
}
