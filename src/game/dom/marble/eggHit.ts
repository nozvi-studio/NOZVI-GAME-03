// MM-R76 / MM-R89 / ECO-R21 a marble hits the egg pocket: a mystery egg jumps out with rays, stars and words and waits above the pocket.
// Other marbles run on meanwhile and may bring more eggs; when none runs any more their colours are drawn together (eggRow.ts).
import type { SkinTier } from '../../../meta';
import { toPct } from '../../flow/marbleView';
import { eggArt } from '../../marble/marbleAssets';
import { CANVAS_SIZE, POCKET_RECTS } from '../../marble/marbleLayout';
import { el } from '../screens/screenParts';
import { drawEgg } from './eggDraw';
import { startEggRow, type EggRow } from './eggRow';
import { hitWords, nameWords } from './eggWords';
import { image } from './marbleDom';
import type { PocketAnswersOpts } from './pocketAnswers';

/** One egg over a pocket; `order` is the place of its shot in the series: the lowest opens first (MM-R76). */
export interface HitEgg { colour: SkinTier; order: number }

export interface EggHits {
  /** One more egg marble is in this pocket. Its colour stays hidden. */
  wait(slot: number, egg: HitEgg): void;
  /** No marble runs any more: the colours of the waiting eggs are drawn. */
  draw(): void;
  /** Its first egg opens. */
  open(slot: number): void;
  /** How long the draw still takes. */
  showMs(): number;
  dispose(): void;
}

const STARS = 12;
const STAR_REACH_PX = [45, 67, 89];
const FAN_STEP_PX = 17;

function starRing(): HTMLElement[] {
  return Array.from({ length: STARS }, (_, i) => {
    const star = image('twinkleWhite', 'mm-egg-star');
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

// The dark behind the draw. It stays until the reveal has put its own dim over the machine, so the screen never flashes bright between
// the two.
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

interface Hit { node: HTMLElement; egg: HTMLElement; words: HTMLElement; startAt: number; settling: boolean; onOver: (() => void) | null }

// The show of one hit: it removes itself, and a further hit ends it at once and starts its own. It names no colour: rays and stars are white.
function hitShow({ machine, clock, cfg, t }: PocketAnswersOpts) {
  let hit: Hit | null = null;
  let timer: number | null = null;
  const later = (run: () => void, ms: number): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = clock.setTimeout(() => {
      timer = null;
      run();
    }, Math.max(0, ms));
  };
  const clear = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    hit?.node.remove();
    hit = null;
  };
  const end = (): void => {
    const over = hit?.onOver;
    clear();
    over?.();
  };
  return {
    end,
    clear,
    play: (slot: number, waitX: number, eggs: number, onOver: () => void): void => {
      end();
      const node = el('div', 'mm-egg-fx', { 'aria-hidden': 'true', 'data-qa': 'marble-egg-fx' });
      const burst = atPocket(el('div', 'mm-egg-burst'), slot), words = atPocket(el('div', 'mm-egg-words-box'), slot), egg = drawEgg().node;
      node.style.setProperty('--mm-egg-hit-ms', `${cfg.eggHitMs}ms`);
      node.style.setProperty('--mm-draw-jump-ms', `${cfg.drawJumpMs}ms`);
      node.style.setProperty('--mm-draw-settle-ms', `${cfg.drawSettleMs}ms`);
      egg.style.setProperty('--mm-wait-x', `${waitX}px`);
      egg.classList.add('is-out');
      burst.append(image('raysWhite', 'mm-egg-rays'), image('shockwave', 'mm-egg-ring'), ...starRing());
      words.appendChild(hitWords(eggs, t));
      node.append(burst, atPocket(egg, slot), words);
      machine.appendChild(node);
      const now: Hit = hit = { node, egg, words, startAt: clock.now(), settling: false, onOver };
      later(() => {
        now.settling = true;
        node.classList.add('is-settling');
        egg.classList.add('is-settling');
        later(end, cfg.drawSettleMs);
      }, cfg.eggHitMs - cfg.drawSettleMs);
    },
    /** The time until the egg that is out has ended its jump; null when none stands there large. */
    jumpLeftMs: (): number | null => (hit && hit.onOver && !hit.settling ? Math.max(0, hit.startAt + cfg.drawJumpMs - clock.now()) : null),
    /** The row has the egg now: only the rays and stars end here. */
    giveEgg: (): void => {
      if (!hit) return;
      hit.egg.remove();
      hit.words.remove();
      hit.onOver = null;
      later(end, hit.startAt + cfg.eggHitMs - clock.now());
    },
  };
}

// Reduce Motion: only the name of the colour, for a while.
function stillWords({ machine, clock, cfg, t }: PocketAnswersOpts) {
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
    show: (slot: number, colour: SkinTier): void => {
      clear();
      const box = atPocket(el('div', 'mm-egg-words-box'), slot);
      box.appendChild(nameWords(colour, t));
      node = el('div', 'mm-egg-fx', { 'aria-hidden': 'true', 'data-qa': 'marble-egg-fx' });
      node.appendChild(box);
      machine.appendChild(node);
      timer = clock.setTimeout(clear, cfg.eggHitMs);
    },
  };
}

// The eggs that wait over each pocket: a mystery until their colour is drawn.
function waitingEggs({ machine, pockets }: PocketAnswersOpts) {
  const marks = pockets.map(() => ({ el: null as HTMLElement | null, eggs: [] as HitEgg[] }));
  const drawn = new Set<HitEgg>();
  const away = new Set<HitEgg>(); // in a show: not at its waiting place
  const paintSlot = (slot: number): void => {
    const mark = marks[slot]!, { eggs } = mark;
    mark.el?.remove();
    mark.el = null;
    pockets[slot]!.classList.toggle('is-waiting', eggs.length > 0);
    if (eggs.every(egg => away.has(egg))) return;
    const node = mark.el = atPocket(el('div', 'mm-egg-wait', { 'aria-hidden': 'true', 'data-qa': 'marble-pocket-mark' }), slot);
    eggs.forEach((egg, rank) => {
      if (away.has(egg)) return;
      const known = drawn.has(egg);
      const one = el('div', known ? `mm-egg-wait-one is-tier-${egg.colour}` : 'mm-egg-wait-one', { 'data-qa': 'marble-waiting-egg' });
      one.style.setProperty('--mm-fan-x', `${fanX(rank)}px`);
      one.style.zIndex = String(eggs.length - rank);
      one.appendChild(image(known ? eggArt(egg.colour, 'whole') : 'eggMystery', 'mm-egg-wait-art'));
      node.appendChild(one);
    });
    machine.appendChild(node);
  };
  return {
    drawn, away,
    paint: (): void => marks.forEach((_, slot) => paintSlot(slot)),
    at: (slot: number): HitEgg[] | undefined => marks[slot]?.eggs,
    /** Without a colour so far, in the order they open. */
    hidden: () => marks
      .flatMap(({ eggs }, slot) => eggs.map((egg, rank) => ({ egg, slot, waitX: fanX(rank) })))
      .filter(({ egg }) => !drawn.has(egg)).sort((a, b) => a.egg.order - b.egg.order),
  };
}

export function createEggHits(o: PocketAnswersOpts): EggHits {
  const show = hitShow(o), shade = eggShade(o), still = stillWords(o), waiting = waitingEggs(o), { away, drawn, paint } = waiting;
  let row: EggRow | null = null;
  let rowNode: HTMLElement | null = null;
  const endRow = (): void => {
    row?.stop();
    row = null;
    rowNode?.remove();
    rowNode = null;
  };
  const draw = (): void => {
    const eggs = waiting.hidden(), first = eggs[0];
    if (!first || row) return;
    const known = (): void => {
      for (const { egg } of eggs) drawn.add(egg);
      away.clear();
      endRow();
      paint();
    };
    if (o.reduced()) {
      known();
      still.show(first.slot, first.egg.colour);
      return;
    }
    const jumpMs = show.jumpLeftMs();
    if (jumpMs !== null) shade.show();
    row = startEggRow({
      clock: o.clock, cfg: o.cfg, t: o.t, colours: o.colours(), delayMs: jumpMs ?? o.cfg.landSinkMs,
      eggs: eggs.map(({ egg, waitX }) => ({ colour: egg.colour, waitX, fresh: jumpMs !== null && away.has(egg) })),
      atPocket: node => atPocket(node, first.slot),
      onStart: node => {
        show.giveEgg();
        if (jumpMs === null) shade.show();
        for (const { egg } of eggs) away.add(egg);
        paint();
        rowNode = node;
        o.machine.appendChild(node);
      },
      onDone: known,
    });
  };
  return {
    draw,
    wait: (slot, egg) => {
      const eggs = waiting.at(slot);
      if (!eggs) return;
      show.end(); // the egg before takes its place
      eggs.push(egg);
      eggs.sort((a, b) => a.order - b.order);
      if (o.reduced()) {
        paint();
        return;
      }
      away.add(egg);
      paint();
      show.play(slot, fanX(eggs.indexOf(egg)), eggs.length, () => {
        away.delete(egg);
        paint();
      });
    },
    open: slot => {
      const eggs = waiting.at(slot);
      if (!eggs) return;
      show.end();
      endRow();
      away.clear();
      shade.handOver();
      for (const { egg } of waiting.hidden()) drawn.add(egg);
      const opened = eggs.shift();
      if (opened) drawn.delete(opened);
      paint();
    },
    showMs: () => row?.leftMs() ?? 0,
    dispose: () => {
      show.clear();
      endRow();
      still.clear();
      shade.clear();
    },
  };
}
