// MM-R74 / MM-R75 what a series of marbles has paid and what the player has not seen yet. Pure: no DOM.
import { coinsOf, wonSkin, type OkShot } from '../../flow/marbleView';

/** MM-R80..R86 what the total of a series is made of. */
export interface SeriesTally {
  /** Marbles fired in this series. */
  readonly count: number;
  /** Marbles the player has seen land. */
  readonly landed: number;
  /** Coins the player has seen arrive: the same moment as the counter. */
  readonly shown: number;
  /** New skins whose egg has been opened, also those that came with the last shards. */
  readonly skins: number;
  /** MM-R90 eggs opened, whatever they held. */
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
  /** MM-R75 the shot the mascot answers: an egg beats coins. */
  readonly best: OkShot | null;
  /** The last accepted shot. */
  readonly last: OkShot | null;
  /** Returns the place of the shot in the series, from 0. */
  accept(shot: OkShot): number;
  /** One marble of the series is down. */
  land(): void;
  /** What one marble or egg brought is on screen now. */
  seen(shot: OkShot): void;
  close(): void;
}

export function createSeriesModel(limit: number): SeriesModel {
  let count = 0;
  let coins = 0;
  let owed = 0;
  let landed = 0;
  let shown = 0;
  let skins = 0;
  let eggs = 0;
  let best: OkShot | null = null;
  let last: OkShot | null = null;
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
    accept(shot) {
      coins += coinsOf(shot);
      owed += coinsOf(shot);
      last = shot;
      if (!best || shot.pocket === 'egg') best = shot;
      return count++;
    },
    land() { landed++; },
    seen(shot) {
      owed = Math.max(0, owed - coinsOf(shot));
      shown += coinsOf(shot);
      if (shot.pocket !== 'egg') return;
      eggs++;
      if (wonSkin(shot.egg.prize) !== null) skins++;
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
