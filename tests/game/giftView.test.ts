import { describe, expect, it } from 'vitest';
import { flyingMarbles, giftCard, giftIcon, giftLine } from '../../src/game/flow/giftView';
import type { GiftModel, RunSummary } from '../../src/session';

const steps = [[50, 0], [0, 10], [100, 0], [0, 15], [150, 0], [0, 20]].map(([coins, marbles]) => ({ coins: coins!, marbles: marbles! }));
const model = (o: Partial<GiftModel> = {}): GiftModel =>
  ({ on: true, step: 0, of: 7, today: 'open', eggs: 0, eggColour: 'common', steps, ...o });
const states = (o: Partial<GiftModel>): string => {
  const c = giftCard(model(o));
  return [...c.days.map(d => d.state), c.egg.state].join(' ');
};

describe('ECO-R31 the gift icon on Home', () => {
  it('ECO-R31 tells how many gifts came in this round, with a dot while the gift of today is open', () => {
    expect(giftIcon(model())).toEqual({ picture: 'calendar', progress: { n: 0, of: 7 }, dot: true });
    expect(giftIcon(model({ step: 3 }))).toEqual({ picture: 'calendar', progress: { n: 3, of: 7 }, dot: true });
    expect(giftIcon(model({ step: 4, today: 'done' }))).toEqual({ picture: 'calendar', progress: { n: 4, of: 7 }, dot: false });
  });
  it('ECO-R17 a finished round is 7 / 7 until the next day, with a dot as long as an egg waits', () => {
    expect(giftIcon(model({ today: 'done', eggs: 1 }))).toEqual({ picture: 'calendar', progress: { n: 7, of: 7 }, dot: true });
    expect(giftIcon(model({ today: 'done' }))).toEqual({ picture: 'calendar', progress: { n: 7, of: 7 }, dot: false });
    expect(giftIcon(model({ step: 2, today: 'done', eggs: 1 }))?.dot).toBe(true);
  });
  it('ECO-R18 with the switch off there is no icon; only an egg that was earned stays, without a mark', () => {
    expect(giftIcon(model({ on: false }))).toBeNull();
    expect(giftIcon(model({ on: false, step: 3 }))).toBeNull();
    expect(giftIcon(model({ on: false, step: 3, eggs: 1 }))).toEqual({ picture: 'egg', progress: null, dot: false });
  });
});

describe('ECO-R31 the card of seven days', () => {
  it('ECO-R14 shows what each day holds', () => {
    const { days, egg } = giftCard(model());
    expect(days.map(d => [d.day, ...d.pays.flatMap(p => [p.kind, p.amount])])).toEqual([
      [1, 'coins', 50], [2, 'marbles', 10], [3, 'coins', 100], [4, 'marbles', 15], [5, 'coins', 150], [6, 'marbles', 20]]);
    expect(egg).toEqual({ day: 7, state: 'later', colour: 'common', count: 0 });
  });
  it('ECO-R31 ticks the days that came and lights the one of today', () => {
    expect(states({})).toBe('today later later later later later later');
    expect(states({ step: 3 })).toBe('done done done today later later later');
    expect(states({ step: 4, today: 'done' })).toBe('done done done done later later later');
    expect(states({ step: 6 })).toBe('done done done done done done today');
    expect(states({ step: 6, today: 'done' })).toBe('done done done done done done later');
  });
  it('ECO-R17 a finished round has the egg to open, then seven ticks', () => {
    expect(states({ today: 'done', eggs: 1 })).toBe('done done done done done done wait');
    expect(states({ today: 'done' })).toBe('done done done done done done done');
  });
  it('ECO-R17 an egg of an earlier round waits beside the days of the new one', () => {
    expect(states({ eggs: 2 })).toBe('today later later later later later wait');
    expect(giftCard(model({ eggs: 2, eggColour: 'rare' })).egg).toMatchObject({ count: 2, colour: 'rare' });
  });
  it('ECO-R31 one action: an egg first, then the run of today, then the quiet rest', () => {
    const action = (o: Partial<GiftModel>) => giftCard(model(o)).action;
    expect([action({ eggs: 1 }), action({ eggs: 1, today: 'done' })]).toEqual(['open', 'open']);
    expect([action({}), action({ step: 6 })]).toEqual(['play', 'play']);
    expect([action({ step: 4, today: 'done' }), action({ today: 'done' })]).toEqual(['back', 'back']);
  });
  it('ECO-R18 with the switch off the card holds only the egg', () => {
    expect(giftCard(model({ on: false, step: 3, eggs: 1 }))).toMatchObject({ days: [], egg: { state: 'wait' }, action: 'open' });
  });
});

describe('ECO-R30 the gift on Results', () => {
  const run = (o: Partial<RunSummary>) => ({ gift: null, marblesEarned: 0, ...o });
  it('ECO-R30 one line with what came, or the egg; none without a gift', () => {
    expect(giftLine(null)).toBeNull();
    expect(giftLine({ day: 4, of: 7, kind: 'coins', marbles: 15, coins: 0 }))
      .toEqual({ kind: 'pays', day: 4, of: 7, pays: [{ kind: 'marbles', amount: 15 }] });
    expect(giftLine({ day: 1, of: 7, kind: 'coins', marbles: 0, coins: 50 })).toMatchObject({ pays: [{ kind: 'coins', amount: 50 }] });
    expect(giftLine({ day: 7, of: 7, kind: 'egg' })).toEqual({ kind: 'egg' });
  });
  it('ECO-R30 the marbles of the gift fly with those of the run', () => {
    expect(flyingMarbles(run({ marblesEarned: 3 }))).toBe(3);
    expect(flyingMarbles(run({ marblesEarned: 3, gift: { day: 4, of: 7, kind: 'coins', marbles: 15, coins: 0 } }))).toBe(18);
    expect(flyingMarbles(run({ gift: { day: 2, of: 7, kind: 'coins', marbles: 10, coins: 0 } }))).toBe(10);
    expect(flyingMarbles(run({ marblesEarned: 2, gift: { day: 7, of: 7, kind: 'egg' } }))).toBe(2);
  });
});
