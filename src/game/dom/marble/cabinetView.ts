// MM-R3 the cabinet: its layers from backdrop to plunger, the pockets, the lit pegs and bumpers, and the wait for the big art.
import { toPct } from '../../flow/marbleView';
import {
  BUMPERS, CANVAS_SIZE, MARBLE_LAYOUT, PEG_POSITIONS, PLUNGER, POCKET_RECTS, RAILS, STAR_LAYER, WINDOW_OUTLINE,
} from '../../marble/marbleLayout';
import type { ReplayFrame } from '../../marble/replayModel';
import type { MotionClock } from '../clock';
import { el } from '../screens/screenParts';
import { coinArt, image, place, setSrc, type MarbleModel } from './marbleDom';

const BUMPER_ART = { mango: ['bumperMango', 'bumperMangoHit'], coconut: ['bumperCoconut', 'bumperCoconutHit'] } as const;

export interface CabinetOpts {
  odds: MarbleModel['odds'];
  clock: MotionClock;
  artWaitMs: number;
}

export interface CabinetView {
  /** Holds the machine and everything below it on the screen. */
  readonly stage: HTMLElement;
  /** Cabinet space: everything placed here uses the canvas coordinates of `marbleLayout`. */
  readonly machine: HTMLElement;
  readonly pockets: readonly HTMLElement[];
  /** MM-R50 the marbles go here: under the star, above the plunger. */
  addBelowStar(node: HTMLElement): void;
  /** One drawn frame: begin, add what every marble in the air lights, show. */
  beginFrame(): void;
  addFrame(f: ReplayFrame): void;
  showFrame(): void;
  /** Nothing lit, the plunger out. */
  rest(): void;
  dispose(): void;
}

function pegLayers(machine: HTMLElement): HTMLImageElement[] {
  const radius = MARBLE_LAYOUT.pegs.radius;
  return PEG_POSITIONS.map(([x, y]) => {
    const peg = image('peg', 'mm-layer mm-peg');
    machine.appendChild(place(peg, x - radius, y - radius, radius * 2, radius * 2));
    return peg;
  });
}

// MM-R51 curved metal rails between the pegs and the frame; the right one is the left one mirrored.
function railLayers(machine: HTMLElement): void {
  for (const rail of RAILS) {
    const img = image('rail', 'mm-layer mm-rail');
    img.dataset.qa = 'marble-rail';
    place(img, rail.art.x, rail.art.y, rail.art.w, rail.art.h);
    if (rail.mirrored) img.style.transform = 'scaleX(-1)';
    machine.appendChild(img);
  }
}

function bumperLayers(machine: HTMLElement): HTMLImageElement[] {
  return BUMPERS.map(({ center: [x, y], radius, kind }) => {
    const bumper = image(BUMPER_ART[kind][0], 'mm-layer mm-bumper');
    machine.appendChild(place(bumper, x - radius, y - radius, radius * 2, radius * 2));
    return bumper;
  });
}

const BIG_POCKET_COINS = 3; // a small pile, placed by the stylesheet

// MM-R7 icon-only pockets; ECO-R21 the egg promises no colour.
function pocketLayers(machine: HTMLElement, odds: CabinetOpts['odds']): HTMLElement[] {
  return POCKET_RECTS.map(({ x, y, w, h }, i) => {
    const pocket = el('div', 'mm-layer mm-pocket', { 'data-qa': `marble-pocket-${i}`, 'aria-hidden': 'true' });
    if (odds[i]?.kind === 'mystery') pocket.appendChild(image('eggMystery', 'mm-pocket-icon'));
    else {
      const isBig = odds[i]?.amount === Math.max(...odds.map(row => row.amount));
      pocket.append(...Array.from({ length: isBig ? BIG_POCKET_COINS : 1 }, () => coinArt()));
      pocket.classList.toggle('is-big', isBig);
    }
    machine.appendChild(place(pocket, x, y, w, h));
    return pocket;
  });
}

// MM-R3 / MM-R22 plunger spring and knob above the frame, in the spring bay right of the 5th pocket.
function plunger(): { spring: HTMLImageElement; knob: HTMLImageElement; set(compressed: boolean): void } {
  const spring = image('plungerSpring', 'mm-layer mm-plunger');
  spring.dataset.qa = 'marble-plunger-spring';
  const knob = image('plungerKnob', 'mm-layer mm-plunger');
  knob.dataset.qa = 'marble-plunger-knob';
  let shown: boolean | null = null;
  const set = (compressed: boolean): void => {
    if (compressed === shown) return;
    shown = compressed;
    const s = compressed ? PLUNGER.springCompressed : PLUNGER.spring;
    setSrc(spring, compressed ? 'plungerSpringCompressed' : 'plungerSpring');
    place(spring, s.x, s.y, s.w, s.h);
    place(knob, PLUNGER.knob.x, PLUNGER.knob.y + (compressed ? PLUNGER.pressDip : 0), PLUNGER.knob.w, PLUNGER.knob.h);
  };
  set(false);
  return { spring, knob, set };
}

// MM-R3 keep the machine hidden until the big frame and backdrop are decoded, so it does not pop in; a timer bounds the wait.
function artGate(machine: HTMLElement, art: readonly HTMLImageElement[], clock: MotionClock, waitMs: number): () => void {
  let timer: number | null = null;
  const stopTimer = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
  };
  const show = (): void => {
    stopTimer();
    machine.classList.remove('is-loading');
  };
  const ready = (): void => {
    if (art.every(img => img.complete && img.naturalWidth > 0)) show();
  };
  for (const img of art) for (const ev of ['load', 'error']) img.addEventListener(ev, ready);
  timer = clock.setTimeout(show, waitMs);
  ready();
  return () => {
    stopTimer();
    for (const img of art) for (const ev of ['load', 'error']) img.removeEventListener(ev, ready);
  };
}

export function createCabinetView({ odds, clock, artWaitMs }: CabinetOpts): CabinetView {
  const stage = el('div', 'mm-machine-stage');
  const machine = el('div', 'mm-machine');
  stage.appendChild(machine);
  const backdrop = image('backdrop', 'mm-layer mm-backdrop');
  const { width, height } = CANVAS_SIZE;
  backdrop.style.clipPath = `polygon(${WINDOW_OUTLINE.map(([x, y]) => `${toPct(x, width)} ${toPct(y, height)}`).join(',')})`;
  machine.appendChild(backdrop);
  machine.classList.add('is-loading');
  const pegs = pegLayers(machine);
  railLayers(machine);
  const bumpers = bumperLayers(machine);
  const pockets = pocketLayers(machine, odds);
  const frame = image('frame', 'mm-layer mm-frame');
  machine.append(image('frameShadow', 'mm-layer mm-frame-shadow'), frame);
  const { spring, knob, set: setPlunger } = plunger();
  machine.append(spring, knob);
  // MM-R50 the star cut from the frame sits above the lane marble, so the marble passes behind it.
  const star = image('star', 'mm-layer mm-star');
  place(star, STAR_LAYER.x, STAR_LAYER.y, STAR_LAYER.w, STAR_LAYER.h);
  machine.appendChild(star);
  const disposeArt = artGate(machine, [backdrop, frame], clock, artWaitMs);

  // What the frame being built lights: kept between frames so that drawing allocates nothing here.
  const litPegs = new Uint8Array(pegs.length);
  const litBumpers = new Uint8Array(bumpers.length);
  let compressed = false;
  const beginFrame = (): void => {
    litPegs.fill(0);
    litBumpers.fill(0);
    compressed = false;
  };
  const showFrame = (): void => {
    setPlunger(compressed);
    for (let i = 0; i < bumpers.length; i++) setSrc(bumpers[i]!, BUMPER_ART[BUMPERS[i]!.kind][litBumpers[i] ? 1 : 0]);
    for (let i = 0; i < pegs.length; i++) setSrc(pegs[i]!, litPegs[i] ? 'pegLit' : 'peg');
  };
  return {
    stage,
    machine,
    pockets,
    addBelowStar: node => { machine.insertBefore(node, star); },
    beginFrame,
    // MM-R21 lit bumpers and pegs and the plunger of one marble's frame.
    addFrame: f => {
      if (f.springCompressed) compressed = true;
      for (const i of f.litBumpers) litBumpers[i] = 1;
      for (const i of f.litPegs) litPegs[i] = 1;
    },
    showFrame,
    rest: () => {
      beginFrame();
      showFrame();
    },
    dispose: disposeArt,
  };
}
