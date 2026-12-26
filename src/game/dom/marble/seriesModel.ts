// MM-R74 / MM-R75 what a series of marbles has paid and what the player has not seen yet. Pure: no DOM.
import type { OkShot } from './shotPlayer';

export type ShotReward = OkShot['reward'];

/** MM-R80..R86 what the total of a series is made of. */
export interface SeriesTally {
  /** Marbles fired in this series. */
  readonly count: number;
  /** Marbles the player has seen land. */
  readonly landed: number;
  /** Coins the player has seen arrive: the same moment as the counter. */
  readonly shown: number;
  /** New skins whose egg has been opened. */
  readonly skins: number;
  /** MM-R90 eggs opened: new skins and duplicates. */
  readonly eggs: number;
}

export interface SeriesModel extends SeriesTally {
  /** A marble was fired and the series is not closed yet. */
  readonly active: boolean;
  /** MM-R71 the batch is fired: no more marbles until this series is over. The only place the limit is applied. */
  readonly full: boolean;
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
  /** One marble of the series is down. */
  land(): void;
  /** The reward of one marble or egg is on screen now. */
  seen(reward: ShotReward): void;
  close(): void;
}

export const coinsOf = (reward: ShotReward): number => (reward.kind === 'skin' ? 0 : reward.amount);

export function createSeriesModel(limit: number): SeriesModel {
  let count = 0;
  let coins = 0;
  let owed = 0;
  let landed = 0;
  let shown = 0;
  let skins = 0;
  let eggs = 0;
  let best: ShotReward | null = null;
  let last: ShotReward | null = null;
  return {
    get active() { return count > 0; },
    get full() { return count >= limit; },
    get count() { return count; },
    get landed() { return landed; },
    get shown() { return shown; },
    get skins() { return skins; },
    get eggs() { return eggs; },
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
    land() { landed++; },
    seen(reward) {
      owed = Math.max(0, owed - coinsOf(reward));
      shown += coinsOf(reward);
      if (reward.kind === 'skin') skins++;
      if (reward.kind !== 'coins') eggs++;
    },
    close() {
      count = 0;
      coins = 0;
      landed = 0;
      shown = 0;
      skins = 0;
      eggs = 0;
      best = null;
      last = null;
    },
  };
}
