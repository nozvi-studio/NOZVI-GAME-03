// RES-MF-R3 / ECO-R23 pictures that fly on a curve, one after another: the marbles of Results, the pieces of an egg. The moves are CSS
// (mystic.css, `.d4-mf-x` / `.d4-mf-y`), so nothing runs per frame. The owner of the layer and the timers takes them away.
import type { Point } from './reveal/revealTypes';
import { el } from './screens/screenParts';

export interface CurveFlight {
  /** The pictures live in it; `from` and `to` are its layout px. */
  into: HTMLElement;
  from: Point;
  to: Point;
  count: number;
  flyMs: number;
  staggerMs: number;
  /** How far the curve bulges to the side. */
  arcPx: number;
  qa: string;
  /** A new picture, centred on its own origin by its class. */
  picture(): Node;
  later(run: () => void, ms: number): void;
  /** One has landed and is gone; `left` still follow. */
  onLand(left: number): void;
}

/** One element moves sideways (it bulges, then comes back), the one inside it upwards: together a curve. */
function onCurve({ from, to, flyMs, arcPx, qa, picture }: CurveFlight): HTMLElement {
  const x = el('span', 'd4-mf-x', { 'data-qa': qa });
  const y = el('span', 'd4-mf-y');
  y.appendChild(picture());
  x.appendChild(y);
  x.style.left = `${from.x}px`;
  x.style.top = `${from.y}px`;
  x.style.setProperty('--mf-dx', `${to.x - from.x}px`);
  x.style.setProperty('--mf-bx', `${Math.max(0, to.x - from.x) + arcPx}px`);
  x.style.setProperty('--mf-dy', `${to.y - from.y}px`);
  x.style.setProperty('--mf-ms', `${flyMs}ms`);
  return x;
}

/** The first one leaves now. */
export function flyOnCurve(f: CurveFlight): void {
  const fly = (left: number): void => {
    const node = onCurve(f);
    f.into.appendChild(node);
    f.later(() => { node.remove(); f.onLand(left); }, f.flyMs);
  };
  fly(f.count - 1);
  for (let i = 1; i < f.count; i++) f.later(() => fly(f.count - 1 - i), i * f.staggerMs);
}
