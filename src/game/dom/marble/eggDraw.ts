// ECO-R21 the draw of one egg: it runs through the colours it can have, slower and slower, and stops on the drawn one. The result was
// saved before (ECO-R7). Several eggs turn together: eggRow.ts. Styles: marbleTotal.css.
import type { SkinTier } from '../../../meta';
import { eggArt } from '../../marble/marbleAssets';
import type { MotionClock } from '../clock';
import { el } from '../screens/screenParts';
import { image, setSrc, type MarbleCfg } from './marbleDom';

export interface DrawStep { tier: SkinTier; ms: number }

/** Some full rounds, then on to `result`; every step is longer than the one before. The eggs after the first (`place` from 0) turn
 * quickly for `drawStaggerMs` more each, so they stop one after the other. */
export function drawSteps(colours: readonly SkinTier[], result: SkinTier, cfg: MarbleCfg, place = 0): DrawStep[] {
  const at = Math.max(0, colours.indexOf(result)), last = colours.length * cfg.drawTurns + at;
  const quick = Math.round((place * cfg.drawStaggerMs) / (cfg.drawStepMs * colours.length)) * colours.length;
  return Array.from({ length: quick + last + 1 }, (_, i) => {
    const slow = Math.max(0, i - quick);
    return { tier: i === quick + last ? result : colours[i % colours.length]!, ms: cfg.drawStepMs + slow * slow * cfg.drawStepGrowMs };
  });
}

export const stepsMs = (steps: readonly DrawStep[]): number => steps.reduce((n, step) => n + step.ms, 0);

/** A large egg that promises no colour, with its glow; the colour of the moment is a class of the node. */
export function drawEgg(): { node: HTMLElement; art: HTMLImageElement } {
  const node = el('div', 'mm-egg-draw'), art = image('eggMystery', 'mm-egg-draw-art');
  art.dataset.qa = 'marble-egg-draw';
  node.append(el('div', 'mm-egg-draw-glow'), art);
  return { node, art };
}

const showTier = (node: HTMLElement, tier: SkinTier): void => {
  node.classList.remove('is-tier-common', 'is-tier-rare', 'is-tier-epic');
  node.classList.add(`is-tier-${tier}`);
};

export interface EggSpinOpts {
  clock: MotionClock;
  egg: { node: HTMLElement; art: HTMLImageElement };
  steps: readonly DrawStep[];
  onStop(): void;
}

/** Runs the steps from now on; the returned function ends it without `onStop`. */
export function spinEgg({ clock, egg: { node, art }, steps, onStop }: EggSpinOpts): () => void {
  let timer: number | null = null;
  let dueAt = clock.now(); // the steps keep to the plan: late timers do not add up, and the first egg opens when the show is over
  const step = (i: number): void => {
    const now = steps[i];
    if (!now) {
      timer = null;
      node.classList.remove('is-step-a', 'is-step-b');
      node.classList.add('is-drawn');
      onStop();
      return;
    }
    setSrc(art, eggArt(now.tier, 'whole'));
    showTier(node, now.tier);
    node.classList.toggle('is-step-a', i % 2 === 0); // two animation names, so each squash starts again without a layout read
    node.classList.toggle('is-step-b', i % 2 === 1);
    dueAt += now.ms;
    timer = clock.setTimeout(() => step(i + 1), Math.max(0, dueAt - clock.now()));
  };
  step(0);
  return () => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
  };
}
