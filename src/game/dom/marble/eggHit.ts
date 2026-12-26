// MM-R76 / MM-R89 a marble hits the Mystery pocket: the egg jumps out and waits above it, with rays, stars and words at every hit.
import { toPct } from '../../flow/marbleView';
import { CANVAS_SIZE, POCKET_RECTS } from '../../marble/marbleLayout';
import { el } from '../screens/screenParts';
import { image } from './marbleDom';
import type { PocketAnswersOpts } from './pocketAnswers';

export interface EggHits {
  /** One more Mystery marble waits in this pocket. */
  wait(slot: number): void;
  /** Its egg opens. */
  open(slot: number): void;
  dispose(): void;
}

const STARS = 12;
const STAR_REACH_PX = [45, 67, 89];

function starRing(): HTMLElement[] {
  return Array.from({ length: STARS }, (_, i) => {
    const star = image('starParticle', 'mm-egg-star');
    const angle = (i * 2 * Math.PI) / STARS + 0.2, reach = STAR_REACH_PX[i % STAR_REACH_PX.length]!;
    star.style.setProperty('--mm-star-x', `${(Math.cos(angle) * reach).toFixed(1)}px`);
    star.style.setProperty('--mm-star-y', `${(Math.sin(angle) * reach).toFixed(1)}px`);
    return star;
  });
}

const atPocket = (node: HTMLElement, slot: number): HTMLElement => {
  const p = POCKET_RECTS[slot]!;
  node.style.left = toPct(p.x + p.w / 2, CANVAS_SIZE.width);
  node.style.top = toPct(p.y + p.h / 2, CANVAS_SIZE.height);
  return node;
};

// The show of one hit: it removes itself, and a further hit starts it again.
function hitShow({ machine, clock, cfg, reduced, t }: PocketAnswersOpts) {
  let node: HTMLElement | null = null;
  let timer: number | null = null;
  const clear = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    node?.remove();
    node = null;
  };
  const play = (slot: number, marbles: number): void => {
    clear();
    node = el('div', 'mm-egg-fx', { 'aria-hidden': 'true', 'data-qa': 'marble-egg-fx' });
    node.style.setProperty('--mm-egg-hit-ms', `${cfg.eggHitMs}ms`);
    if (!reduced()) {
      const burst = atPocket(el('div', 'mm-egg-burst'), slot);
      burst.append(image('raysPurple', 'mm-egg-rays'), image('shockwave', 'mm-egg-ring'), ...starRing());
      node.appendChild(burst);
    }
    const words = el('div', 'mm-egg-words', { 'data-qa': 'marble-egg-words' });
    words.textContent = t('marble.egg.hit');
    if (marbles > 1) {
      const times = el('span', 'mm-egg-times');
      times.textContent = `×${marbles}`;
      words.appendChild(times);
    }
    node.appendChild(words);
    machine.appendChild(node);
    timer = clock.setTimeout(clear, cfg.eggHitMs);
  };
  return { play, clear };
}

export function createEggHits(o: PocketAnswersOpts): EggHits {
  const show = hitShow(o);
  const marks = o.pockets.map(() => ({ el: null as HTMLElement | null, marbles: 0 }));
  const draw = (slot: number, hit: boolean): void => {
    const mark = marks[slot]!;
    mark.el?.remove(); // a new node: the jump starts again without a layout read
    mark.el = null;
    o.pockets[slot]!.classList.toggle('is-waiting', mark.marbles > 0);
    if (mark.marbles === 0) return;
    mark.el = atPocket(el('div', 'mm-egg-wait', { 'aria-hidden': 'true', 'data-qa': 'marble-pocket-mark' }), slot);
    mark.el.classList.toggle('is-first', hit && mark.marbles === 1);
    mark.el.classList.toggle('is-again', hit && mark.marbles > 1);
    mark.el.appendChild(image('eggWhole', 'mm-egg-wait-art'));
    if (mark.marbles > 1) {
      const times = el('span', 'mm-egg-wait-times');
      times.textContent = `×${mark.marbles}`;
      mark.el.appendChild(times);
    }
    o.machine.appendChild(mark.el);
  };
  return {
    wait: slot => {
      const mark = marks[slot];
      if (!mark) return;
      mark.marbles++;
      draw(slot, true);
      show.play(slot, mark.marbles);
    },
    open: slot => {
      const mark = marks[slot];
      if (!mark) return;
      mark.marbles = Math.max(0, mark.marbles - 1);
      show.clear();
      draw(slot, false);
    },
    dispose: show.clear,
  };
}
