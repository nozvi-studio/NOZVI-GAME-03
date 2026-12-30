// ECO-R19 / R20 the calendar day behind the screens: checked when a screen opens and when the app is in front again. No Phaser.
import type { Session } from '../../session';

export interface DayWatch {
  /** A screen is about to be drawn: the days are right from here on. */
  opened(): void;
  /** The app is in front again: true when something on a drawn screen depends on a day that has changed. */
  changed(): boolean;
}

export function createDayWatch(session: Pick<Session, 'refreshDays' | 'giftModel'>): DayWatch {
  let shown = '';
  const read = (): string => {
    session.refreshDays();
    return session.giftModel().today;
  };
  return {
    opened() { shown = read(); },
    changed: () => read() !== shown,
  };
}
