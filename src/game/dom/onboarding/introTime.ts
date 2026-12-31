// ONB-R5 the intro as a pure function of time: seconds in, poses out. Lengths in the 360 x 780 picture of the mockup. No DOM.
import type { SfxName } from '../../audio/synthVoice';
import { clamp, gone, INTRO_S, io, lerp, seg, TIMES } from './introBase';
import { clearActors, createIntroFrame, type IntroFrame } from './introFrame';
import { biteScene, chaseScene, meetScene } from './introScenes';

export { INTRO_EGG, INTRO_S, INTRO_SIZE } from './introBase';
export { createIntroFrame, type IntroFrame } from './introFrame';

/** `gainDb`: quieter than the file, for what only fills the story. */
export interface IntroCue { readonly at: number; readonly sound: SfxName; readonly variant?: string; readonly gainDb?: number }
/** A small hop of the egg, a landing after a jump. */
const hop = (at: number): IntroCue => ({ at, sound: 'tick', gainDb: -7 });
const thud = (at: number): IntroCue => ({ at, sound: 'land', gainDb: -6 });
/** In the order of time. No music plays under them (owner 2026-12-31); all are sounds the owner approved elsewhere in the game. */
export const INTRO_CUES: readonly IntroCue[] = [
  { at: .45, sound: 'marbleFly', gainDb: -5 }, // the mango falls
  { at: .95, sound: 'golden' },
  thud(.95),
  { at: 1.16, sound: 'eggTap1', gainDb: -5 }, // the lid lifts
  { at: 1.5, sound: 'skinVoice', variant: 'snake' },
  hop(1.8), hop(2.05),
  { at: 2.3, sound: 'marbleBumper' },
  hop(2.75), hop(3.02),
  { at: 3.24, sound: 'marbleFly', gainDb: -3 }, // the block falls
  hop(3.29),
  { at: 3.5, sound: 'land' },
  { at: 3.68, sound: 'marbleBumper' },
  thud(4.42), hop(4.64), hop(4.91),
  { at: 5.08, sound: 'marbleBumper' },
  thud(5.66), hop(5.72), hop(5.99), hop(6.26),
  { at: 6.45, sound: 'marbleBumper' },
  { at: TIMES.bite, sound: 'eggTap2', gainDb: -5 }, // the jaws shut
  { at: TIMES.bite + .12, sound: 'eat' },
  { at: 7.3, sound: 'skinShake', gainDb: -5 }, // it grows and trembles
];

/** The ground shakes when the block lands: seconds and px. */
const QUAKE = { at: 3.5, s: .28, px: 7 } as const;
/** The camera starts close, eases off in the first second and is at 1 when the egg is big. */
const ZOOM = { from: 1.3, eased: 1.22, easedAt: 1 } as const;
/** The black at the very start, in seconds. */
const FADE_S = .35;

/** The poses at `t` seconds, written into `frame`. Before 0 is the first moment, after INTRO_S the last. */
export function introFrame(t: number, frame: IntroFrame = createIntroFrame()): IntroFrame {
  const at = clamp(t, 0, INTRO_S);
  const quake = at > QUAKE.at && at < QUAKE.at + QUAKE.s ? (1 - (at - QUAKE.at) / QUAKE.s) * QUAKE.px : 0;
  frame.gone = gone(at);
  frame.quakeX = Math.sin(at * 90) * quake;
  frame.quakeY = Math.cos(at * 77) * quake * .7;
  frame.zoom = lerp(lerp(ZOOM.from, ZOOM.eased, io(seg(at, 0, ZOOM.easedAt))), 1, io(seg(at, TIMES.bite + .2, TIMES.big)));
  frame.glow = seg(at, TIMES.bite, TIMES.big);
  frame.fade = 1 - seg(at, 0, FADE_S);
  clearActors(frame);
  if (at < TIMES.run) meetScene(frame, at);
  else if (at < TIMES.stop + TIMES.settle) chaseScene(frame, at);
  else biteScene(frame, at);
  return frame;
}
