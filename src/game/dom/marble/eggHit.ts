// MM-R76 / MM-R89 / ECO-R21 a marble hits the egg pocket: the egg jumps out with rays, stars and words, its colour is drawn (eggDraw.ts),
// and it waits above the pocket in that colour. Other marbles run on meanwhile.
import type { SkinTier } from '../../../meta';
import { toPct } from '../../flow/marbleView';
import { eggArt } from '../../marble/marbleAssets';
import { CANVAS_SIZE, POCKET_RECTS } from '../../marble/marbleLayout';
import { el } from '../screens/screenParts';
import { startEggDraw, type EggDraw } from './eggDraw';
import { image } from './marbleDom';
import type { PocketAnswersOpts } from './pocketAnswers';

/** One egg over a pocket; `order` is the place of its shot in the series: the lowest opens first (MM-R76). */
export interface HitEgg { colour: SkinTier; order: number }

export interface EggHits {
  /** One more egg marble is in this pocket; `alone`: no other marble runs, so the machine may go dark behind it. */
  wait(slot: number, egg: HitEgg, alone: boolean): void;
  /** Its first egg opens. */
  open(slot: number): void;
  /** How long the show of the last hit still takes. */
  showMs(): number;
  dispose(): void;
}

const STARS = 12;
const STAR_REACH_PX = [45, 67, 89];
const FAN_STEP_PX = 17;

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

/** The first to open stands in the middle, the others beside it in turn: right, left, further right ... */
const fanX = (rank: number): number => (rank % 2 === 1 ? 1 : -1) * Math.ceil(rank / 2) * FAN_STEP_PX;

interface Hit { slot: number; egg: HitEgg; marbles: number; alone: boolean; restX: number }

/** "EGG HIT!", or the name of the colour at once where nothing moves; "×2" from the second egg of a pocket. */
function hitWords({ marbles, egg }: Hit, still: boolean, t: PocketAnswersOpts['t']): HTMLElement {
  const words = el('div', 'mm-egg-words', { 'data-qa': 'marble-egg-words' });
  words.textContent = t(still ? `marble.egg.${egg.colour}` : 'marble.egg.hit');
  if (still) words.classList.add('is-name', `is-tier-${egg.colour}`);
  if (marbles > 1) {
    const times = el('span', 'mm-egg-times');
    times.textContent = `×${marbles}`;
    words.appendChild(times);
  }
  return words;
}

// The dark behind the egg of a marble that runs alone. It stays until the reveal has put its own dim over the machine, so the screen
// never flashes bright between the two.
function eggShade({ machine, clock, cfg }: PocketAnswersOpts) {
  let node: HTMLElement | null = null;
  let timer: number | null = null;
  const clear = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    node?.remove();
    node = null;
  };
  return {
    clear,
    show: () => {
      clear();
      node = el('div', 'mm-egg-shade', { 'aria-hidden': 'true', 'data-qa': 'marble-egg-shade' });
      machine.appendChild(node);
    },
    /** The reveal opens. */
    handOver: () => {
      if (node && timer === null) timer = clock.setTimeout(clear, cfg.landDimMs);
    },
  };
}

// The show of one hit: it removes itself, and a further hit ends it at once and starts its own.
function hitShow(o: PocketAnswersOpts) {
  const { machine, clock, cfg, reduced, t, colours } = o, shade = eggShade(o);
  let node: HTMLElement | null = null;
  let timer: number | null = null; // Reduce Motion: only the words, for a while
  let draw: EggDraw | null = null;
  let onOver: (() => void) | null = null;
  const clear = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    draw?.stop();
    draw = null;
    node?.remove();
    node = null;
    onOver = null;
  };
  const end = (): void => {
    const over = onOver;
    clear();
    over?.();
  };
  const play = (hit: Hit, over: () => void): void => {
    end();
    onOver = over;
    const words = hitWords(hit, reduced(), t), box = atPocket(el('div', 'mm-egg-words-box'), hit.slot);
    box.appendChild(words);
    node = el('div', 'mm-egg-fx', { 'aria-hidden': 'true', 'data-qa': 'marble-egg-fx' });
    node.style.setProperty('--mm-egg-hit-ms', `${cfg.eggHitMs}ms`);
    machine.appendChild(node);
    if (reduced()) {
      node.appendChild(box);
      timer = clock.setTimeout(clear, cfg.eggHitMs);
      over();
      return;
    }
    const show = node, burst = atPocket(el('div', 'mm-egg-burst'), hit.slot), egg = atPocket(el('div', 'mm-egg-draw'), hit.slot);
    if (hit.alone) shade.show();
    burst.append(image('raysPurple', 'mm-egg-rays'), image('shockwave', 'mm-egg-ring'), ...starRing());
    egg.style.setProperty('--mm-draw-x', `${hit.restX}px`);
    show.append(burst, egg, box);
    draw = startEggDraw({
      clock, cfg, t, colours: colours(), result: hit.egg.colour, words, node: egg,
      onSettle: () => show.classList.add('is-settling'), onDone: end,
    });
  };
  return { play, end, shade, dispose: () => { clear(); shade.clear(); }, leftMs: () => draw?.leftMs() ?? 0 };
}

export function createEggHits(o: PocketAnswersOpts): EggHits {
  const show = hitShow(o);
  const marks = o.pockets.map(() => ({ el: null as HTMLElement | null, eggs: [] as HitEgg[] }));
  let drawn: HitEgg | null = null; // still in its show: not at its waiting place yet
  const paint = (slot: number): void => {
    const mark = marks[slot]!, { eggs } = mark;
    mark.el?.remove();
    mark.el = null;
    o.pockets[slot]!.classList.toggle('is-waiting', eggs.length > 0);
    if (eggs.every(egg => egg === drawn)) return;
    const node = mark.el = atPocket(el('div', 'mm-egg-wait', { 'aria-hidden': 'true', 'data-qa': 'marble-pocket-mark' }), slot);
    eggs.forEach((egg, rank) => {
      if (egg === drawn) return;
      const one = el('div', `mm-egg-wait-one is-tier-${egg.colour}`, { 'data-qa': 'marble-waiting-egg' });
      one.style.setProperty('--mm-fan-x', `${fanX(rank)}px`);
      one.style.zIndex = String(eggs.length - rank);
      one.appendChild(image(eggArt(egg.colour, 'whole'), 'mm-egg-wait-art'));
      node.appendChild(one);
    });
    o.machine.appendChild(node);
  };
  return {
    wait: (slot, egg, alone) => {
      const mark = marks[slot];
      if (!mark) return;
      show.end(); // the egg before takes its place
      mark.eggs.push(egg);
      mark.eggs.sort((a, b) => a.order - b.order);
      drawn = egg;
      paint(slot);
      show.play({ slot, egg, alone, marbles: mark.eggs.length, restX: fanX(mark.eggs.indexOf(egg)) }, () => {
        drawn = null;
        paint(slot);
      });
    },
    open: slot => {
      const mark = marks[slot];
      if (!mark) return;
      show.end();
      show.shade.handOver();
      mark.eggs.shift();
      paint(slot);
    },
    showMs: show.leftMs,
    dispose: show.dispose,
  };
}
