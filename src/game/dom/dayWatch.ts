// ECO-R19 / R20 the calendar day behind the screens: checked when a screen opens and when the app is in front again. No Phaser.
import type { Session } from '../../session';

/** A menu that stays open over midnight is looked at this often. */
export const DAY_CHECK_MS = 60_000;

export interface DayWatch {
  /** A screen is about to be drawn: the days are right from here on. */
  opened(): void;
  /** True when it is another day than on the drawn screen, or something that depends on the day is different. */
  changed(): boolean;
}

export function createDayWatch(session: Pick<Session, 'refreshDays' | 'giftModel' | 'skinsModel'>): DayWatch {
  let shown = '';
  const read = (): string => {
    const day = session.refreshDays(); // the day itself: what was bought on the open screen is not in `shown`
    const { rare, epic } = session.skinsModel().packs;
    return [day, session.giftModel().today, rare.today, epic.today].join();
  };
  return {
    opened() { shown = read(); },
    changed: () => read() !== shown,
  };
}
