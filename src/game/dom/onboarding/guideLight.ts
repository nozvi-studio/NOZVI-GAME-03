// ONB-R16 the light of the guide: the hole in the dim, the bubble and the tapping hand, kept on the target. No Phaser.
import type { MotionClock } from '../clock';
import { el } from '../screens/screenParts';
import type { LightSpec } from './guideTypes';

export interface GuideLight {
  start(spec: LightSpec, dimmed: boolean): void;
  stop(): void;
  /** The element that reacts: the target, once the light stands. */
  target(): HTMLElement | null;
}

export interface GuideLightOpts {
  /** The design-px layer of the guide: the measures are taken against it. */
  stage: HTMLElement;
  clock: MotionClock;
  /** The focus may go to the target. */
  mayFocus(): boolean;
}

const EDGE = 12;
const BUBBLE_GAP = 16;
/** Below "Skip": a bubble that would start higher goes under its target. */
const BUBBLE_MIN_TOP = 96;
const TIP_INSET = 24;
const HAND_REACH_X = 70;
const HAND_REACH_Y = 58;
const HAND_MAX_OFFSET = 44;
/** The fallbacks are the design size, for a stage without layout. */
const STAGE_W = 360;
const STAGE_H = 780;

const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

export function createGuideLight(o: GuideLightOpts): GuideLight {
  const { stage, clock } = o;
  const hole = el('div', 'd4-guide-hole is-wide', { 'data-qa': 'guide-hole', 'aria-hidden': 'true' });
  const say = el('div', 'd4-guide-say', { role: 'status' });
  const hand = el('div', 'd4-guide-hand', { 'data-qa': 'guide-hand', 'aria-hidden': 'true' });
  hand.appendChild(el('i'));
  hole.hidden = true;
  hand.hidden = true;
  stage.append(hole, say, hand);

  let spec: LightSpec | null = null;
  let bubble: HTMLElement | null = null;
  let timer: number | null = null;
  let raf: number | null = null;
  let closing = false;
  let stands = false;
  let focused: HTMLElement | null = null;
  // what is written now: the hole, the stage it was measured in and the size of the bubble
  let x = NaN, y = NaN, w = NaN, h = NaN, stageW = NaN, stageH = NaN, bubbleW = NaN, bubbleH = NaN;

  const forget = (): void => { x = NaN; bubbleW = NaN; };
  const hideWords = (): void => {
    bubble?.remove();
    hand.hidden = true;
    bubbleW = NaN;
  };
  // the target is not there: the screen stays dimmed, without a hole
  const lose = (): void => {
    if (hole.hidden && stage.classList.contains('is-dim')) return;
    stage.classList.add('is-dim');
    hole.hidden = true;
    hideWords();
    forget();
  };

  const placeHole = (round: boolean): void => {
    stage.classList.remove('is-dim');
    hole.hidden = false;
    hole.classList.remove('is-wide');
    hole.style.left = `${x}px`;
    hole.style.top = `${y}px`;
    hole.style.width = `${w}px`;
    hole.style.height = `${h}px`;
    hole.style.borderRadius = round ? '50%' : `${h / 2}px`;
  };

  // above the hole when there is room, else under it; the tip stays on the middle of the target
  const placeBubble = (): void => {
    if (!bubble) return;
    const cx = x + w / 2;
    const left = clamp(cx, EDGE + bubbleW / 2, stageW - EDGE - bubbleW / 2);
    const above = y - BUBBLE_GAP - bubbleH;
    const under = above < BUBBLE_MIN_TOP;
    const top = under ? clamp(y + h + BUBBLE_GAP, EDGE, stageH - EDGE - bubbleH) : above;
    const reach = Math.max(0, bubbleW / 2 - TIP_INSET);
    bubble.classList.toggle('is-under', under);
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
    bubble.style.setProperty('--tip', `${clamp(cx - left, -reach, reach)}px`);
  };

  // the finger points at the target from below right, or from below left near the right edge
  const placeHand = (): void => {
    const cx = x + w / 2, cy = y + h / 2;
    const off = Math.min(w * 0.3, HAND_MAX_OFFSET);
    const mirrored = cx + off + HAND_REACH_X > stageW;
    const low = cy + HAND_REACH_Y > stageH;
    hand.classList.toggle('is-mirrored', mirrored);
    hand.style.left = `${mirrored ? cx - off : cx + off}px`;
    hand.style.top = `${Math.min(cy, stageH - HAND_REACH_Y)}px`;
    hand.style.setProperty('--r', low ? '-50deg' : '-35deg');
  };

  const words = (node: HTMLElement): void => {
    if (!bubble) return;
    if (!bubble.isConnected) say.appendChild(bubble);
    const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
    if (hand.hidden || bw !== bubbleW || bh !== bubbleH) {
      bubbleW = bw;
      bubbleH = bh;
      hand.hidden = false;
      placeBubble();
      placeHand();
    }
    if (node !== focused && o.mayFocus()) {
      focused = node;
      node.focus({ preventScroll: true, focusVisible: false } as FocusOptions); // the light shows it; no keyboard ring stays on PUSH
    }
  };

  const paint = (): void => {
    if (!spec || !closing) return;
    const node = spec.target();
    const r = node?.getBoundingClientRect();
    if (!node || !r || (r.width <= 0 && r.height <= 0)) {
      lose();
      return;
    }
    const b = stage.getBoundingClientRect();
    const sw = stage.offsetWidth || STAGE_W, sh = stage.offsetHeight || STAGE_H;
    const k = b.width > 0 ? b.width / sw : 1; // on-screen px -> design px (the stage is scaled)
    const round = spec.shape === 'round';
    const pad = spec.size;
    const nw = round ? pad : r.width / k + 2 * pad;
    const nh = round ? pad : r.height / k + 2 * pad;
    const nx = (r.left - b.left + r.width / 2) / k - nw / 2;
    const ny = (r.top - b.top + r.height / 2) / k - nh / 2;
    if (nx !== x || ny !== y || nw !== w || nh !== h || sw !== stageW || sh !== stageH) {
      x = nx;
      y = ny;
      w = nw;
      h = nh;
      stageW = sw;
      stageH = sh;
      bubbleW = NaN; // bubble and hand follow
      placeHole(round);
    }
    if (stands) words(node);
  };

  const frame = (): void => {
    raf = clock.raf(frame);
    paint();
  };

  const stand = (): void => {
    stands = true;
    hole.style.transitionDuration = '0ms'; // from here on it follows the target at once
    paint();
  };
  const narrow = (): void => {
    closing = true;
    hole.style.transitionDuration = `${spec!.narrowMs}ms`;
    timer = clock.setTimeout(stand, spec!.narrowMs);
    paint();
  };

  const stop = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    if (raf !== null) clock.cancelRaf(raf);
    timer = null;
    raf = null;
    spec = null;
    closing = false;
    stands = false;
    focused = null;
    hideWords();
    bubble = null;
    hole.hidden = true;
    forget();
    stage.classList.remove('is-dim');
  };

  // wide open, or shut below the screen when it is dimmed already (so it does not flash bright in between)
  const rest = (dimmed: boolean): void => {
    hole.style.transitionDuration = '0ms';
    hole.classList.toggle('is-wide', !dimmed);
    hole.style.left = `${(stage.offsetWidth || STAGE_W) / 2}px`;
    hole.style.top = `${(stage.offsetHeight || STAGE_H) + 120}px`;
    hole.style.width = '0px';
    hole.style.height = '0px';
    hole.hidden = false;
    void hole.offsetWidth; // the transition starts from here
  };

  const makeBubble = (s: LightSpec): HTMLElement => {
    const box = el('div', 'd4-guide-bubble', { 'data-qa': 'guide-bubble' });
    if (s.picture) box.appendChild(el('img', 'd4-guide-pic', { src: s.picture, alt: '' }));
    box.append(s.text);
    return box;
  };

  return {
    start(next, dimmed): void {
      stop();
      spec = next;
      bubble = makeBubble(next);
      rest(dimmed);
      timer = clock.setTimeout(narrow, next.delayMs);
      raf = clock.raf(frame);
    },
    stop,
    target: () => (stands && spec ? spec.target() : null),
  };
}
