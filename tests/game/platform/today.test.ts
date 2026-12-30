import { describe, expect, it } from 'vitest';
import { dayNumber } from '../../../src/game/platform/today';

/** What a phone in Berlin shows at this moment, whatever the zone of this machine. */
function berlin(iso: string): Date {
  const d = new Date(iso);
  const part = (type: 'year' | 'month' | 'day'): number =>
    Number(new Intl.DateTimeFormat('en', { timeZone: 'Europe/Berlin', [type]: 'numeric' }).format(d));
  return Object.assign(d, { getFullYear: () => part('year'), getMonth: () => part('month') - 1, getDate: () => part('day') });
}

describe('ECO-R19 day number', () => {
  it('ECO-R19 one minute before and after midnight are two days', () => {
    expect(dayNumber(new Date(2026, 11, 30, 0, 1)) - dayNumber(new Date(2026, 11, 29, 23, 59))).toBe(1);
    expect(dayNumber(new Date(2026, 11, 30, 23, 59))).toBe(dayNumber(new Date(2026, 11, 30, 0, 1)));
  });
  it('ECO-R19 it is a whole number that goes up by one every day, over new year too', () => {
    const first = dayNumber(new Date(2026, 0, 1, 12));
    expect(Number.isInteger(first)).toBe(true);
    for (let i = 0; i < 800; i++) expect(dayNumber(new Date(2026, 0, 1 + i, i % 24))).toBe(first + i);
  });
  it('ECO-R19 the short and the long day of summer time count as one day each', () => {
    const spring = ['2026-03-28T22:59:00Z', '2026-03-28T23:01:00Z', '2026-03-29T21:59:00Z', '2026-03-29T22:01:00Z']
      .map(s => dayNumber(berlin(s)));
    expect(spring.map(n => n - spring[0]!)).toEqual([0, 1, 1, 2]);
    const autumn = ['2026-10-24T21:59:00Z', '2026-10-24T22:01:00Z', '2026-10-25T22:59:00Z', '2026-10-25T23:01:00Z']
      .map(s => dayNumber(berlin(s)));
    expect(autumn.map(n => n - autumn[0]!)).toEqual([0, 1, 1, 2]);
  });
});
