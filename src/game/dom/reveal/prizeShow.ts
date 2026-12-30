// ECO-R23 / MM-R64 what follows the BOOM when no skin comes out: one interface, one object per kind of prize.
import { createPrizeCoins } from './prizeCoins';
import { createPrizePieces } from './prizePieces';
import type { RevealText } from './revealText';
import type { RevealTimers } from './revealTimers';
import type { RevealRun, RevealState } from './revealTypes';
import type { RevealView } from './revealView';

export interface PrizeShow {
  /** The prize is on its way to its counter (a tap skips it). */
  readonly active: boolean;
  start(): void;
  /** The final state without a flight, and the way out of it. */
  settle(): void;
  /** A tap while it is active. */
  skip(): void;
  /** MM-R41 a resize. */
  relayout(): void;
  /** Safe to call twice. */
  dispose(): void;
}

export interface PrizeDeps {
  o: RevealRun;
  view: RevealView;
  state: RevealState;
  timers: RevealTimers;
  text: RevealText;
  leave(ms: number): void;
  /** Jumps to the final state of the whole reveal, which settles the prize. */
  showFinal(): void;
}

const NOTHING: PrizeShow = { active: false, start() {}, settle() {}, skip() {}, relayout() {}, dispose() {} };

export function createPrizeShow(deps: PrizeDeps): PrizeShow {
  const { card } = deps.o;
  if (card.kind === 'skin') return NOTHING;
  return card.kind === 'coins' ? createPrizeCoins(deps, card.amount) : createPrizePieces(deps, card);
}
