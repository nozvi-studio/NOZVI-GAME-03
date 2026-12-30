import { describe, expect, it } from 'vitest';
import { laterDay, repairDays, settleRun, type EconomyState, type Gift } from '../../src/meta';
import { deepFreeze, frozenState } from '../support/economy';
import { SHIPPED_ECONOMY as cfg } from '../support/skins';

const TODAY = 20817;
const settle = (s: EconomyState, mangoes: number, today = TODAY, giftOn = true) => {
  const r = settleRun(s, mangoes, giftOn, today, cfg);
  return { ...r, state: deepFreeze(r.state) };
};
/** A player who already had today's gift: only the mangoes count. */
const served = (patch: Partial<EconomyState> = {}): EconomyState => frozenState({ giftDay: TODAY, ...patch });

describe('ECO-R1 two mangoes a marble', () => {
  it('ECO-R1 the odd mango waits for the next run', () => {
    const first = settle(served(), 5);
    expect([first.marblesEarned, first.state.mangoCarry, first.state.marbles]).toEqual([2, 1, 2]);
    const second = settle(first.state, 5);
    expect([second.marblesEarned, second.state.mangoCarry, second.state.marbles]).toEqual([3, 0, 5]);
  });
  it('ECO-R1 a run without mangoes keeps the carry and still brings the gift', () => {
    const r = settle(frozenState({ mangoCarry: 1 }), 0);
    expect([r.marblesEarned, r.state.mangoCarry, r.state.marbles, r.gift?.day]).toEqual([0, 1, cfg.dailyGift.marbles, 1]);
  });
});

describe('ECO-R14 daily gift', () => {
  it('ECO-R14 six days of marbles and coins, an egg on day 7, then day 1 again', () => {
    let s = frozenState();
    const gifts: (Gift | null)[] = [];
    for (let i = 0; i < 8; i++) {
      const before = s, r = settle(s, 0, TODAY + i);
      s = r.state;
      gifts.push(r.gift);
      const egg = i === 6;
      expect([s.marbles - before.marbles, s.coins - before.coins, s.giftEggs - before.giftEggs]).toEqual(egg ? [0, 0, 1] : [3, 30, 0]);
      if (egg) expect(s.giftStep).toBe(0);
    }
    expect(gifts.map(g => [g?.day, g?.of, g?.kind])).toEqual([
      [1, 7, 'coins'], [2, 7, 'coins'], [3, 7, 'coins'], [4, 7, 'coins'], [5, 7, 'coins'], [6, 7, 'coins'], [7, 7, 'egg'], [1, 7,
        'coins']]);
    expect(gifts[0]).toEqual({ day: 1, of: 7, kind: 'coins', marbles: 3, coins: 30 });
  });
  it('ECO-R14 the marbles of the run do not include those of the gift', () => {
    const r = settle(frozenState(), 10);
    expect([r.marblesEarned, r.state.marbles]).toEqual([5, 8]);
  });
  it('ECO-R14 the second run of a day brings none', () => {
    const first = settle(frozenState(), 0), second = settle(first.state, 0);
    expect(second.gift).toBeNull();
    expect(second.state).toEqual(first.state);
  });
  it('ECO-R15 a gap of ten days loses nothing', () => {
    const r = settle(frozenState({ giftStep: 3, giftDay: TODAY - 10 }), 0);
    expect(r.gift?.day).toBe(4);
    expect(r.state).toMatchObject({ giftStep: 4, giftDay: TODAY });
  });
  it('ECO-R18 switched off: no gift, the progress stays, and it can still come the same day', () => {
    const s = frozenState({ giftStep: 3, giftDay: TODAY - 1 });
    const off = settle(s, 4, TODAY, false);
    expect(off.gift).toBeNull();
    expect(off.state).toEqual({ ...s, marbles: 2 });
    expect(settle(off.state, 0).gift?.day).toBe(4);
  });
});

describe('ECO-R20 phone clock', () => {
  it('ECO-R19 only a later day counts', () => {
    expect([laterDay(TODAY, TODAY), laterDay(TODAY, TODAY + 1), laterDay(TODAY, TODAY - 1)]).toEqual([false, true, false]);
  });
  it('ECO-R20 a day more than one ahead becomes today', () => {
    const s = frozenState({ giftDay: TODAY + 3, packDay: { rare: TODAY + 2, epic: TODAY + 9 } });
    expect(repairDays(s, TODAY)).toEqual({ ...s, giftDay: TODAY, packDay: { rare: TODAY, epic: TODAY } });
    const one = frozenState({ giftDay: TODAY, packDay: { rare: TODAY, epic: TODAY + 3 } });
    expect(repairDays(one, TODAY).packDay).toEqual({ rare: TODAY, epic: TODAY });
  });
  it('ECO-R20 one day ahead (a flight to the west) stays, and nothing to repair gives the same object', () => {
    const s = frozenState({ giftDay: TODAY + 1, packDay: { rare: TODAY + 1, epic: TODAY - 4 } });
    expect(repairDays(s, TODAY)).toBe(s);
  });
  it('ECO-R20 clock 3 days ahead and back: no second gift today, the next real day works', () => {
    const ahead = settle(frozenState(), 0, TODAY + 3), back = settle(ahead.state, 0, TODAY);
    expect(back.gift).toBeNull();
    expect(settle(back.state, 0, TODAY + 1).gift?.day).toBe(2);
  });
});
