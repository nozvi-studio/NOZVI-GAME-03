// META3-R46 a bought skin's build-up: the dim at once, a pause, the silhouette alone, a pause, shaking faster and harder, then the BOOM.
import type { RevealTimers } from './revealTimers';
import type { RevealRun, SkinRevealTuning } from './revealTypes';
import { blurIn, type RevealView } from './revealView';

/**
 * META3-R46 the build-up wobble `elapsed` ms in: frequency rises quadratically, amplitude linearly; the phase is the integral of the
 * frequency.
 */
export function buildUpPose(elapsed: number, c: SkinRevealTuning): { x: number; deg: number; hz: number; px: number } {
  const t = Math.max(0, Math.min(elapsed, c.buildUpMs));
  const p = t / c.buildUpMs;
  const dHz = c.shakeEndHz - c.shakeStartHz;
  const cycles = (c.shakeStartHz * t + dHz * t * p * p / 3) / 1000;
  const px = c.shakeStartPx + (c.shakeEndPx - c.shakeStartPx) * p;
  const swing = Math.sin(2 * Math.PI * cycles);
  return { x: px * swing, deg: (c.shakeStartDeg + (c.shakeEndDeg - c.shakeStartDeg) * p) * swing, hz: c.shakeStartHz + dHz * p * p, px };
}

export interface BuildUp {
  /** True from the start until the BOOM, a skip or a dispose. */
  readonly active: boolean;
  start(): void;
  /** Ends the shake and its sound, however the build-up ends; safe to call again, and on a reveal that never built up. */
  stop(): void;
}

export interface BuildUpDeps {
  o: RevealRun;
  view: RevealView;
  timers: RevealTimers;
  /** The shake ran its full time. */
  onDone(): void;
}

export function createBuildUp({ o, view, timers, onDone }: BuildUpDeps): BuildUp {
  const { overlay, hero } = view;
  let active = false;
  let shakeRaf: number | null = null;
  let shakeSound = false; // SKV-R15
  const stop = (): void => {
    if (shakeRaf !== null) o.clock.cancelRaf(shakeRaf);
    shakeRaf = null;
    active = false;
    if (shakeSound) { shakeSound = false; o.onShake?.(false); }
    if (hero) hero.style.transform = '';
  };
  const shake = (): void => {
    const from = o.clock.now();
    shakeSound = true;
    o.onShake?.(true);
    const frame = (): void => {
      const p = buildUpPose(o.clock.now() - from, o.tune);
      if (hero) hero.style.transform = `translateX(${p.x.toFixed(2)}px) rotate(${p.deg.toFixed(2)}deg)`;
      shakeRaf = o.clock.raf(frame);
    };
    frame();
    timers.later(() => { stop(); onDone(); }, o.tune.buildUpMs);
  };
  const start = (): void => {
    active = true;
    overlay.classList.add('is-bought'); // the dim and blur are there on the first frame, the silhouette fades in
    blurIn(view);
    overlay.focus();
    timers.later(() => {
      if (hero) { hero.classList.add('is-silhouette'); hero.hidden = false; }
      timers.later(shake, o.tune.shakePauseMs);
    }, o.tune.introPauseMs);
  };
  return { get active() { return active; }, start, stop };
}
