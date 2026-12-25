// MM-R21 the marble pictures: each is one element moved by transform only, hidden until its first shot.
import { marbleTransform } from '../../flow/marbleView';
import { MARBLE_RADIUS } from '../../marble/marbleLayout';
import type { ReplayFrame } from '../../marble/replayModel';
import type { MotionClock } from '../clock';
import { image, place } from './marbleDom';

export interface MarbleBall {
  readonly el: HTMLImageElement;
  draw(f: ReplayFrame): void;
  /** MM-R87 it has landed: it sinks into its pocket and is gone after `landSinkMs`. */
  sink(): void;
  hide(): void;
}

function createBall(clock: MotionClock, sinkMs: number): MarbleBall {
  const el = image('marble', 'mm-layer mm-ball');
  el.dataset.qa = 'marble-ball';
  place(el, 0, 0, 2 * MARBLE_RADIUS, 2 * MARBLE_RADIUS);
  el.style.setProperty('--mm-sink-ms', `${sinkMs}ms`);
  el.hidden = true;
  let timer: number | null = null;
  const whole = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    el.classList.remove('is-sinking');
  };
  const hide = (): void => {
    whole();
    el.hidden = true;
  };
  return {
    el,
    draw: f => {
      if (timer !== null) whole();
      el.hidden = !f.visible;
      el.style.transform = marbleTransform(f.marble.x, f.marble.y, MARBLE_RADIUS);
      el.classList.toggle('is-below', !f.aboveFrame);
    },
    sink: () => {
      whole();
      el.classList.add('is-sinking');
      timer = clock.setTimeout(hide, sinkMs);
    },
    hide,
  };
}

export const createMarbleBalls = (count: number, clock: MotionClock, sinkMs: number): readonly MarbleBall[] =>
  Array.from({ length: count }, () => createBall(clock, sinkMs));
