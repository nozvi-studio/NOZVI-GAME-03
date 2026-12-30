// ECO-R21 the draw over the egg pocket: the mystery egg jumps out, runs through the colours it can have, stops on the drawn one and says
// its name; then it shrinks to its waiting place. The result was saved before (ECO-R7). Styles: marbleTotal.css.
import type { SkinTier } from '../../../meta';
import { eggArt } from '../../marble/marbleAssets';
import type { MotionClock } from '../clock';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import { image, setSrc, type MarbleCfg } from './marbleDom';

export interface DrawStep { tier: SkinTier; ms: number }

/** Some full rounds, then on to `result`; every step is longer than the one before. */
export function drawSteps(colours: readonly SkinTier[], result: SkinTier, cfg: MarbleCfg): DrawStep[] {
  const at = Math.max(0, colours.indexOf(result)), last = colours.length * cfg.drawTurns + at;
  return Array.from({ length: last + 1 }, (_, i) => ({
    tier: i === last ? result : colours[i % colours.length]!, ms: cfg.drawStepMs + i * i * cfg.drawStepGrowMs,
  }));
}

const drawMs = (steps: readonly DrawStep[], cfg: MarbleCfg): number =>
  cfg.drawJumpMs + steps.reduce((n, step) => n + step.ms, 0) + cfg.drawNameMs + cfg.drawSettleMs;

export interface EggDrawOpts {
  clock: MotionClock;
  cfg: MarbleCfg;
  t: UiBridge['t'];
  /** ECO-R4 what an egg can be now. */
  colours: readonly SkinTier[];
  result: SkinTier;
  /** "EGG HIT!" until the colour is known. */
  words: HTMLElement;
  /** Stands at the pocket; the egg, its glow and the colour of the moment belong to it. */
  node: HTMLElement;
  /** The egg goes back to its waiting place now. */
  onSettle(): void;
  onDone(): void;
}

export interface EggDraw {
  /** How long it still takes. */
  leftMs(): number;
  /** Stops where it is; `onDone` does not run. */
  stop(): void;
}

export const showTier = (node: HTMLElement, tier: SkinTier): void => {
  node.classList.remove('is-tier-common', 'is-tier-rare', 'is-tier-epic');
  node.classList.add(`is-tier-${tier}`);
};

export function startEggDraw({ clock, cfg, t, colours, result, words, node, onSettle, onDone }: EggDrawOpts): EggDraw {
  const steps = drawSteps(colours, result, cfg), startAt = clock.now(), endAt = startAt + drawMs(steps, cfg);
  const egg = image('eggMystery', 'mm-egg-draw-art');
  egg.dataset.qa = 'marble-egg-draw';
  node.append(el('div', 'mm-egg-draw-glow'), egg);
  node.style.setProperty('--mm-draw-jump-ms', `${cfg.drawJumpMs}ms`);
  node.style.setProperty('--mm-draw-settle-ms', `${cfg.drawSettleMs}ms`);
  let timer: number | null = null;
  let dueAt = startAt; // the steps keep to the plan: late timers do not add up, and the first egg opens when the show is over
  const later = (run: () => void, ms: number): void => {
    dueAt += ms;
    timer = clock.setTimeout(() => { timer = null; run(); }, Math.max(0, dueAt - clock.now()));
  };
  const settle = (): void => {
    node.classList.add('is-settling');
    onSettle();
    later(onDone, cfg.drawSettleMs);
  };
  const stopped = (): void => {
    words.textContent = t(`marble.egg.${result}`);
    words.classList.add('is-name', `is-tier-${result}`);
    node.classList.remove('is-step-a', 'is-step-b');
    node.classList.add('is-drawn');
    later(settle, cfg.drawNameMs);
  };
  const step = (i: number): void => {
    const { tier, ms } = steps[i]!;
    setSrc(egg, eggArt(tier, 'whole'));
    showTier(node, tier);
    node.classList.toggle('is-step-a', i % 2 === 0); // two animation names, so each squash starts again without a layout read
    node.classList.toggle('is-step-b', i % 2 === 1);
    later(i + 1 < steps.length ? () => step(i + 1) : stopped, ms);
  };
  later(() => step(0), cfg.drawJumpMs);
  return {
    leftMs: () => (timer === null ? 0 : Math.max(0, endAt - clock.now())),
    stop: () => {
      if (timer !== null) clock.clearTimeout(timer);
      timer = null;
    },
  };
}
