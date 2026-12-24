// MM-R74 / MM-R76 what each pocket says: "+N" rising for the marbles that land in it, "?" while a Mystery waits there.
import { toPct } from '../../flow/marbleView';
import { CANVAS_SIZE, POCKET_RECTS } from '../../marble/marbleLayout';
import type { MotionClock } from '../clock';
import type { UiBridge } from '../uiBridge';
import { el } from '../screens/screenParts';
import type { MarbleCfg } from './marbleDom';

export interface PocketAnswers {
  /** One marble paid `amount` in this pocket. */
  plus(slot: number, amount: number): void;
  /** MM-R76 one more Mystery marble waits in this pocket. */
  wait(slot: number): void;
  /** Its egg opens. */
  open(slot: number): void;
  dispose(): void;
}

export interface PocketAnswersOpts {
  machine: HTMLElement;
  pockets: readonly HTMLElement[];
  clock: MotionClock;
  cfg: MarbleCfg;
  t: UiBridge['t'];
}

interface Plus {
  el: HTMLElement;
  value: HTMLElement;
  times: HTMLElement;
  slot: number;
  amount: number;
  marbles: number;
  atMs: number;
  timer: number | null;
}

function createPlus({ machine, cfg }: PocketAnswersOpts): Plus {
  const node = el('div', 'mm-layer mm-plus', { 'aria-hidden': 'true', 'data-qa': 'marble-plus' });
  const value = el('span', 'mm-plus-value');
  const times = el('span', 'mm-plus-times');
  node.append(value, times);
  node.style.setProperty('--mm-rise-ms', `${cfg.plusRiseMs}ms`);
  node.hidden = true;
  machine.appendChild(node);
  return { el: node, value, times, slot: -1, amount: 0, marbles: 0, atMs: -Infinity, timer: null };
}

// MM-R74 a fixed pool: the oldest "+N" is taken when all are in use.
function plusPool(o: PocketAnswersOpts): Pick<PocketAnswers, 'plus' | 'dispose'> {
  const { clock, cfg, t } = o;
  const pool = Array.from({ length: cfg.maxInFlight }, () => createPlus(o));
  let next = 0;
  const hide = (p: Plus): void => {
    if (p.timer !== null) clock.clearTimeout(p.timer);
    p.timer = null;
    p.el.hidden = true;
  };
  const show = (p: Plus): void => {
    const pocket = POCKET_RECTS[p.slot]!;
    p.value.textContent = t('marble.reveal.plus', { n: p.amount });
    p.times.textContent = p.marbles > 1 ? `×${p.marbles}` : '';
    p.el.style.left = toPct(pocket.x + pocket.w / 2, CANVAS_SIZE.width);
    p.el.style.top = toPct(pocket.y, CANVAS_SIZE.height);
    p.el.dataset.marbles = String(p.marbles);
    // two animation names, so the rise starts again without a layout read
    const again = p.el.classList.contains('is-rise-a');
    p.el.classList.toggle('is-rise-a', !again);
    p.el.classList.toggle('is-rise-b', again);
    p.el.hidden = false;
    if (p.timer !== null) clock.clearTimeout(p.timer);
    p.timer = clock.setTimeout(() => hide(p), cfg.plusRiseMs);
  };
  return {
    plus: (slot, amount) => {
      if (!POCKET_RECTS[slot]) return;
      const now = clock.now();
      const near = pool.find(p => p.timer !== null && p.slot === slot && p.amount === amount && now - p.atMs <= cfg.mergeMs);
      const p = near ?? pool[next]!;
      if (!near) {
        next = (next + 1) % pool.length;
        p.marbles = 0;
      }
      Object.assign(p, { slot, amount, marbles: p.marbles + 1, atMs: now });
      show(p);
    },
    dispose: () => pool.forEach(hide),
  };
}

// MM-R76 the pocket keeps a "?" (with a count for more than one) until its egg opens.
function waitingMarks({ pockets }: PocketAnswersOpts): Pick<PocketAnswers, 'wait' | 'open'> {
  const marks = pockets.map(() => ({ el: null as HTMLElement | null, marbles: 0 }));
  const draw = (slot: number): void => {
    const mark = marks[slot]!, pocket = pockets[slot]!;
    pocket.classList.toggle('is-waiting', mark.marbles > 0);
    if (mark.marbles === 0) {
      mark.el?.remove();
      mark.el = null;
      return;
    }
    if (!mark.el) {
      mark.el = el('span', 'mm-pocket-mark', { 'data-qa': 'marble-pocket-mark' });
      pocket.appendChild(mark.el);
    }
    mark.el.textContent = mark.marbles > 1 ? `?×${mark.marbles}` : '?';
  };
  const change = (slot: number, by: number): void => {
    const mark = marks[slot];
    if (!mark) return;
    mark.marbles = Math.max(0, mark.marbles + by);
    draw(slot);
  };
  return { wait: slot => change(slot, 1), open: slot => change(slot, -1) };
}

export function createPocketAnswers(o: PocketAnswersOpts): PocketAnswers {
  return { ...plusPool(o), ...waitingMarks(o) };
}
