// ECO-R19 the calendar of the phone. Core, meta and session never read the clock themselves.
const MS_PER_DAY = 86_400_000;

/** ECO-R19 number of the local calendar date. Counted from the date, not from the time: a day of summer time may have 23 or 25 hours. */
export const dayNumber = (d: Date): number => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_PER_DAY);
