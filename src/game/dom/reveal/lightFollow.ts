// META3-R43 the light is anchored to the egg's live rect every frame (arc included), to the head box after the BOOM.
import type { MotionClock } from '../clock';
import type { EggFx } from './eggFx';
import { centreIn } from './revealLayout';
import type { RevealTimers } from './revealTimers';
import type { RevealState } from './revealTypes';
import type { RevealView } from './revealView';

// MM-R66 the per-frame light anchoring stops this long after the final state shows (META3-R47: the CSS spins go on)
const FOLLOW_STOP_MS = 3000;

export interface LightFollow {
  /** Moves the light once; the rects are read once. */
  follow(): void;
  /** Follows every frame from now on. */
  start(): void;
  stop(): void;
  /** The final state shows: one last anchoring a while later, then no more frames. */
  calmLater(): void;
}

export interface LightFollowDeps {
  clock: MotionClock;
  view: RevealView;
  state: RevealState;
  timers: RevealTimers;
  fx: EggFx | null;
}

export function createLightFollow({ clock, view, state, timers, fx }: LightFollowDeps): LightFollow {
  const { overlay, spot, eggBtn, hero } = view;
  let followRaf: number | null = null;
  const lit = (): HTMLElement => {
    if (state.phase === 'booming' || state.phase === 'shown') return hero?.querySelector<HTMLElement>('.mm-reveal-portrait') ?? spot;
    return eggBtn.isConnected ? eggBtn : spot;
  };
  const follow = (): void => {
    if (!fx) return;
    const p = centreIn(overlay, lit());
    if (p) fx.anchor(p);
  };
  const stop = (): void => {
    if (followRaf !== null) clock.cancelRaf(followRaf);
    followRaf = null;
  };
  const start = (): void => {
    if (!fx) return;
    follow();
    followRaf = clock.raf(start);
  };
  return { follow, start, stop, calmLater: () => { timers.later(() => { follow(); stop(); }, FOLLOW_STOP_MS); } };
}
