// MM-R74 / MM-R75 what a series of marbles has paid and what the player has not seen yet. Pure: no DOM.
import type { OkShot } from './shotPlayer';

export type ShotReward = OkShot['reward'];

export interface SeriesModel {
  /** A marble was fired and the series is not closed yet. */
  readonly active: boolean;
  /** Marbles fired in this series. */
  readonly count: number;
  /** All coins of this series, landed or not. */
  readonly coins: number;
  /** MM-R74 coins already paid but still in a marble in the air or in an unopened egg: the counter leaves them out. */
  readonly owed: number;
  /** MM-R75 the reward the mascot answers: a Mystery result beats coins. */
  readonly best: ShotReward | null;
  /** The last accepted reward. */
  readonly last: ShotReward | null;
  /** Returns the place of the shot in the series, from 0. */
  accept(reward: ShotReward): number;
  /** The coins of one marble or egg are on screen now. */
  seen(reward: ShotReward): void;
  close(): void;
}

export const coinsOf = (reward: ShotReward): number => (reward.kind === 'skin' ? 0 : reward.amount);

export function createSeriesModel(): SeriesModel {
  let count = 0;
  let coins = 0;
  let owed = 0;
  let best: ShotReward | null = null;
  let last: ShotReward | null = null;
  return {
    get active() { return count > 0; },
    get count() { return count; },
    get coins() { return coins; },
    get owed() { return owed; },
    get best() { return best; },
    get last() { return last; },
    accept(reward) {
      coins += coinsOf(reward);
      owed += coinsOf(reward);
      last = reward;
      if (!best || reward.kind !== 'coins') best = reward;
      return count++;
    },
    seen(reward) { owed = Math.max(0, owed - coinsOf(reward)); },
    close() {
      count = 0;
      coins = 0;
      best = null;
      last = null;
    },
  };
}
