// MM-R21 the marble pictures: each is one element moved by transform only, hidden until its first shot.
import { marbleTransform } from '../../flow/marbleView';
import { MARBLE_RADIUS } from '../../marble/marbleLayout';
import type { ReplayFrame } from '../../marble/replayModel';
import { image, place } from './marbleDom';

export interface MarbleBall {
  readonly el: HTMLImageElement;
  draw(f: ReplayFrame): void;
  hide(): void;
}

function createBall(): MarbleBall {
  const el = image('marble', 'mm-layer mm-ball');
  el.dataset.qa = 'marble-ball';
  place(el, 0, 0, 2 * MARBLE_RADIUS, 2 * MARBLE_RADIUS);
  el.hidden = true;
  return {
    el,
    draw: f => {
      el.hidden = !f.visible;
      el.style.transform = marbleTransform(f.marble.x, f.marble.y, MARBLE_RADIUS);
      el.classList.toggle('is-below', !f.aboveFrame);
    },
    hide: () => { el.hidden = true; },
  };
}

export const createMarbleBalls = (count: number): readonly MarbleBall[] => Array.from({ length: count }, createBall);
