// Pure Home logo rig playback + placement (no Phaser imports). Ported from the Rigby lab study model.
// LOGO-R6 intro once then loop forever; LOGO-R7 tap plays `tap` then restarts loop at t=0; LOGO-R8 reduced motion = still loop frame 0.
import type { DomRectLike } from './snakeRigModel';

export type LogoAnim = 'intro' | 'loop' | 'tap';

export interface LogoTiming {
  readonly introS: number;
  readonly loopS: number;
  readonly tapS: number;
  /** Mix (s) from the current loop pose into `tap`; consumed by the scene, not by the model. */
  readonly tapMixS: number;
}

export interface LogoPlayback {
  readonly anim: LogoAnim;
  readonly time: number;
}

export interface LogoStep {
  readonly state: LogoPlayback;
  readonly switched: boolean;
}

export interface LogoPlacement {
  readonly visible: boolean;
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export function startIntro(): LogoPlayback {
  return { anim: 'intro', time: 0 };
}

/** LOGO-R8 reduced motion: the loop's first frame, held. */
export function startLoopStill(): LogoPlayback {
  return { anim: 'loop', time: 0 };
}

/** LOGO-R7 a tap is accepted only while `loop` plays and never under reduced motion. */
export function requestTap(s: LogoPlayback, reduced: boolean): LogoPlayback | null {
  if (reduced || s.anim !== 'loop') return null;
  return { anim: 'tap', time: 0 };
}

/** LOGO-R6 advance by dt seconds; intro/tap hand over to loop at exactly their end (loop time = remainder). */
export function stepLogo(s: LogoPlayback, dt: number, timing: LogoTiming, reduced: boolean): LogoStep {
  const d = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  if (reduced || d === 0) return { state: s, switched: false };
  const t = s.time + d;
  if (s.anim === 'loop') return { state: { anim: 'loop', time: t % timing.loopS }, switched: false };
  const end = s.anim === 'intro' ? timing.introS : timing.tapS;
  if (t >= end) return { state: { anim: 'loop', time: (t - end) % timing.loopS }, switched: true };
  return { state: { anim: s.anim, time: t }, switched: false };
}

const HIDDEN: LogoPlacement = { visible: false, x: 0, y: 0, scale: 1 };

/** LOGO-R4 map the DOM logo slot (CSS px) to camera px: centre point, scale = slot width in camera px / unitsW. */
export function logoPlacement(
  slot: DomRectLike | null | undefined,
  canvas: DomRectLike | null | undefined,
  camW: number,
  camH: number,
  unitsW: number,
): LogoPlacement {
  if (!slot || !canvas) return HIDDEN;
  if (slot.width <= 0 || slot.height <= 0 || canvas.width <= 0 || canvas.height <= 0 || camW <= 0 || camH <= 0 || unitsW <= 0) {
    return HIDDEN;
  }
  const sx = camW / canvas.width;
  const sy = camH / canvas.height;
  return {
    visible: true,
    x: (slot.left + slot.width * 0.5 - canvas.left) * sx,
    y: (slot.top + slot.height * 0.5 - canvas.top) * sy,
    scale: (slot.width * sx) / unitsW,
  };
}
