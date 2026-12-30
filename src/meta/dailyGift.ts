// ECO-R1, ECO-R14..R20 what a paying run brings: marbles for mangoes, and the gift of the day. Pure: the caller tells the day number.
import type { EconomyConfig, EconomyState } from './economyState';

/** ECO-R19 the gift and each pack need a day later than the stored one. */
export const laterDay = (stored: number, today: number): boolean => today > stored;

// ECO-R20 a stored day more than one day ahead means the clock had been set forward; one day ahead can be a journey.
const repairDay = (stored: number, today: number): number => stored > today + 1 ? today : stored;
/** ECO-R20 returns the same object when no day has to change. */
export function repairDays(s: EconomyState, today: number): EconomyState {
  const giftDay = repairDay(s.giftDay, today), rare = repairDay(s.packDay.rare, today), epic = repairDay(s.packDay.epic, today);
  if (giftDay === s.giftDay && rare === s.packDay.rare && epic === s.packDay.epic) return s;
  return { ...s, giftDay, packDay: { rare, epic } };
}

/** `day` of `of`; the last day is the egg (ECO-R14). */
export type Gift = { day: number; of: number } & ({ kind: 'coins'; marbles: number; coins: number } | { kind: 'egg' });

// ECO-R14 the first paying run of a day; ECO-R15 days without a run do not count.
function giveGift(s: EconomyState, today: number, cfg: EconomyConfig): { state: EconomyState; gift: Gift } {
  const { steps } = cfg.dailyGift;
  const day = s.giftStep + 1, days = steps.length + 1, step = steps[s.giftStep];
  if (!step)
    return { state: { ...s, giftDay: today, giftStep: 0, giftEggs: s.giftEggs + 1 }, gift: { day, of: days, kind: 'egg' } }; // ECO-R17
  const { marbles, coins } = step;
  return {
    state: { ...s, giftDay: today, giftStep: day, marbles: s.marbles + marbles, coins: s.coins + coins },
    gift: { day, of: days, kind: 'coins', marbles, coins },
  };
}

/** ECO-R1 the marbles of the mangoes; the odd mango is kept. */
export function payRun(s: EconomyState, mangoes: number, today: number, cfg: EconomyConfig): { state: EconomyState; marblesEarned: number } {
  const total = s.mangoCarry + mangoes, marblesEarned = Math.floor(total / cfg.mangoesPerMarble);
  return { marblesEarned, state: { ...repairDays(s, today), marbles: s.marbles + marblesEarned, mangoCarry: total % cfg.mangoesPerMarble } };
}

/** ECO-R1, R14 settles one paying run. `marblesEarned` are the marbles of the mangoes alone, without those of the gift. */
export function settleRun(
  s: EconomyState, mangoes: number, today: number, cfg: EconomyConfig,
): { state: EconomyState; marblesEarned: number; gift: Gift | null } {
  const { state: paid, marblesEarned } = payRun(s, mangoes, today, cfg);
  if (!laterDay(paid.giftDay, today)) return { state: paid, marblesEarned, gift: null };
  return { marblesEarned, ...giveGift(paid, today, cfg) };
}
