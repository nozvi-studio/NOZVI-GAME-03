// ECO-R21 when no marble runs any more, all waiting eggs come forward, turn together, stop one after the other in the order of the shots,
// each with its name, and go back to their waiting places in their colours. Styles: marbleTotal.css.
import type { SkinTier } from '../../../meta';
import type { MotionClock } from '../clock';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import { drawEgg, drawSteps, spinEgg, stepsMs } from './eggDraw';
import { hitWords, nameWords } from './eggWords';
import type { MarbleCfg } from './marbleDom';
import { WAITING_EGG } from './waitingEgg';

/** Layout px of a large egg; `bottom` and `top` are over the middle of the pocket. As in marbleTotal.css. */
const LARGE_EGG = { width: 100, height: 125, bottom: 32, top: 157 } as const;
const ROW_WIDTH_PX = 300;
const ROW_MAX = 5;
const ROW_GAP_PX = 4;
const WAIT_SCALE = WAITING_EGG.width / LARGE_EGG.width;
/** From the place of a scaled large egg to the waiting place. */
const WAIT_Y = ((LARGE_EGG.bottom + LARGE_EGG.top) / 2) * WAIT_SCALE - WAITING_EGG.rise;

export interface RowEgg {
  colour: SkinTier;
  /** Its waiting place beside the middle of the pocket. */
  waitX: number;
  /** It has just jumped out and is still large. */
  fresh: boolean;
}

export interface EggRowOpts {
  clock: MotionClock;
  cfg: MarbleCfg;
  t: UiBridge['t'];
  /** ECO-R4 what an egg can be now. */
  colours: readonly SkinTier[];
  /** In the order they stop and open. */
  eggs: readonly RowEgg[];
  /** Until the row begins: the last landing is answered first. */
  delayMs: number;
  /** The row takes the eggs over: puts `node` on the machine. */
  onStart(node: HTMLElement): void;
  /** They are back at their waiting places; `node` can go. */
  onDone(): void;
  /** Puts a node over the pocket. */
  atPocket(node: HTMLElement): HTMLElement;
}

export interface EggRow {
  /** How long it still takes. */
  leftMs(): number;
  /** Stops where it is; `onDone` does not run. */
  stop(): void;
}

interface Place { x: number; y: number; scale: number }

/** One row, two from the sixth egg on; the first egg stands at the left. */
export function rowPlaces(count: number): Place[] {
  const perRow = count > ROW_MAX ? Math.ceil(count / 2) : count;
  const scale = Math.min(1, ROW_WIDTH_PX / (perRow * LARGE_EGG.width));
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / perRow), inRow = Math.min(perRow, count - row * perRow), rows = Math.ceil(count / perRow);
    return {
      x: ((i % perRow) - (inRow - 1) / 2) * LARGE_EGG.width * scale,
      y: (row - rows + 1) * (LARGE_EGG.height * scale + ROW_GAP_PX), // the last row stands at the pocket
      scale,
    };
  });
}

function placeEgg(node: HTMLElement, to: Place, { waitX, fresh }: RowEgg): void {
  const from: Place = fresh ? { x: 0, y: 0, scale: 1 } : { x: waitX, y: WAIT_Y, scale: WAIT_SCALE };
  const vars = {
    'row-x': `${to.x}px`, 'row-y': `${to.y}px`, 'row-s': to.scale,
    'from-x': `${from.x}px`, 'from-y': `${from.y}px`, 'from-s': from.scale,
    'wait-x': `${waitX}px`,
  };
  for (const [name, value] of Object.entries(vars)) node.style.setProperty(`--mm-${name}`, String(value));
}

function buildRow({ cfg, eggs, t, atPocket }: EggRowOpts) {
  const node = el('div', 'mm-egg-fx is-row', { 'aria-hidden': 'true', 'data-qa': 'marble-egg-row' });
  node.style.setProperty('--mm-draw-enter-ms', `${cfg.drawEnterMs}ms`);
  node.style.setProperty('--mm-draw-settle-ms', `${cfg.drawSettleMs}ms`);
  const places = rowPlaces(eggs.length), top = places[0]!;
  const spinning = eggs.map((egg, i) => {
    const drawn = drawEgg();
    placeEgg(drawn.node, places[i]!, egg);
    node.appendChild(atPocket(drawn.node));
    return drawn;
  });
  const words = atPocket(el('div', 'mm-egg-words-box'));
  words.style.setProperty('--mm-words-up', `${Math.max(0, LARGE_EGG.top * top.scale - top.y - LARGE_EGG.top)}px`);
  words.appendChild(hitWords(eggs.length, t));
  node.appendChild(words);
  return { node, spinning, words };
}

export function startEggRow(o: EggRowOpts): EggRow {
  const { clock, cfg, eggs, t } = o;
  const steps = eggs.map((egg, place) => drawSteps(o.colours, egg.colour, cfg, place));
  const enterMs = eggs.length === 1 && eggs[0]!.fresh ? 0 : cfg.drawEnterMs; // a single egg turns where it jumped to
  const endAt = clock.now() + o.delayMs + enterMs + Math.max(...steps.map(stepsMs)) + cfg.drawNameMs + cfg.drawSettleMs;
  let timer: number | null = null;
  let spins: (() => void)[] = [];
  let over = false;
  const later = (run: () => void, ms: number): void => {
    timer = clock.setTimeout(() => {
      timer = null;
      run();
    }, ms);
  };
  const begin = (): void => {
    const { node, spinning, words } = buildRow(o);
    if (enterMs > 0) node.classList.add('is-entering');
    o.onStart(node);
    let turning = eggs.length;
    const settle = (): void => {
      node.classList.add('is-settling');
      for (const egg of spinning) egg.node.classList.add('is-settling');
      later(() => {
        over = true;
        o.onDone();
      }, Math.max(0, endAt - clock.now()));
    };
    const stopped = (i: number): void => {
      words.replaceChildren(nameWords(eggs[i]!.colour, t));
      turning--;
      if (turning === 0) later(settle, cfg.drawNameMs);
    };
    const spin = (): void => {
      spins = spinning.map((egg, i) => spinEgg({ clock, egg, steps: steps[i]!, onStop: () => stopped(i) }));
    };
    if (enterMs > 0) later(spin, enterMs);
    else spin();
  };
  if (o.delayMs > 0) later(begin, o.delayMs);
  else begin();
  return {
    leftMs: () => (over ? 0 : Math.max(0, endAt - clock.now())),
    stop: () => {
      if (timer !== null) clock.clearTimeout(timer);
      timer = null;
      for (const end of spins) end();
      spins = [];
      over = true;
    },
  };
}
