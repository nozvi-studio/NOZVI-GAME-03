// ECO-R23 shards and "?": the large piece stays, small ones fly on the curve of the Results marbles to a counter that counts per landing.
// Nothing closes by itself, except that the last pack of a skin goes on into the skin (ECO-R8).
import { flyOnCurve } from '../curveFlight';
import { el } from '../screens/screenParts';
import { shardPiece } from '../shardPiece';
import { createPrizeCounter } from './prizeCounter';
import type { PrizeDeps, PrizeShow } from './prizeShow';
import { centreIn } from './revealLayout';
import type { RevealCard } from './revealTypes';

const FLYING_PX = 36;
const COUNTER_PX = 48;
const NO_LAYOUT = { x: 0, y: 0 };
type PieceCard = Extract<RevealCard, { kind: 'shards' | 'wild' }>;

/** What the counter counts, and whose piece it is. */
function countOf(card: PieceCard) {
  if (card.kind === 'wild') {
    return { from: card.total - card.amount, to: card.total, need: card.max, tier: 'wild' as const, skinId: null, unlocked: false };
  }
  return card.gain;
}

export function createPrizePieces({ o, view, state, timers, text, leave, showFinal }: PrizeDeps, card: PieceCard): PrizeShow {
  const { overlay } = view;
  const { from, to, need, tier, skinId, unlocked } = countOf(card);
  const piece = (sizePx: number): HTMLElement => shardPiece({ tier, skinId, sizePx });
  const written = (n: number): string => `${n} / ${need}`;
  const counter = createPrizeCounter(overlay, piece(COUNTER_PX), skinId === null ? null : o.t(`skin.${skinId}.name`), written(from));
  let active = false;
  let layer: HTMLElement | null = null;
  const clearLayer = (): void => { layer?.remove(); layer = null; };
  /** Everything is counted; a tap goes on from here. */
  const finish = (): void => {
    active = false;
    state.ready = true;
    clearLayer();
    counter.show();
    counter.set(written(to));
  };
  const land = (left: number, count: number): void => {
    counter.set(written(to - Math.round((to - from) * left / count)));
    counter.pop();
    o.onPiece?.('land', left);
    if (left > 0) return;
    finish();
    if (unlocked) timers.later(() => leave(o.fx.closeFadeMs), o.fx.unlockHoldMs);
    else text.showContinue();
  };
  const fly = (): void => {
    layer = el('div', 'mm-reveal-pieces', { 'aria-hidden': 'true' });
    overlay.appendChild(layer);
    const count = Math.max(1, Math.min(to - from, o.fx.shardMaxPieces));
    o.onPiece?.('fly', count);
    flyOnCurve({
      into: layer, count, flyMs: o.fx.shardFlyMs, staggerMs: o.fx.shardStaggerMs, arcPx: o.fx.shardArcPx, qa: 'marble-reveal-piece',
      // measured once; nothing reads the layout while they fly
      from: centreIn(overlay, view.prize ?? view.spot) ?? NO_LAYOUT, to: counter.target() ?? NO_LAYOUT,
      picture: () => {
        const small = piece(FLYING_PX);
        small.classList.add('mm-reveal-piece');
        return small;
      },
      later: timers.later, onLand: left => land(left, count),
    });
  };
  return {
    get active() { return active; },
    start() {
      active = true;
      counter.show();
      timers.later(fly, o.fx.prizeHoldMs);
    },
    settle() {
      finish();
      text.showContinue();
    },
    skip() {
      if (!unlocked) { showFinal(); return; } // the new number stays to be read
      timers.clear();
      finish();
      leave(o.fx.skipFadeMs);
    },
    relayout() {},
    dispose: clearLayer,
  };
}
