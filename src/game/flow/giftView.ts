// ECO-R14, R17, R18, R30, R31 the daily gift on Home and on Results: every state as plain data. Pure: no DOM, no Phaser.
import type { SkinTier } from '../../meta';
import type { GiftModel, RunSummary } from '../../session';

/** 'calendar' = the seven days; 'egg' = only an egg is left to open (the switch is off). */
export interface GiftIcon { picture: 'calendar' | 'egg'; progress: { n: number; of: number } | null; dot: boolean }
export interface GiftPay { kind: 'coins' | 'marbles'; amount: number }
/** 'today': the next finished run brings it. 'wait': an egg to open. */
export type GiftDayState = 'done' | 'today' | 'wait' | 'later';
export interface GiftCard {
  days: { day: number; state: GiftDayState; pays: GiftPay[] }[];
  egg: { day: number; state: GiftDayState; colour: SkinTier; count: number };
  action: 'open' | 'play' | 'back';
}
export type GiftLine = { kind: 'pays'; day: number; of: number; pays: GiftPay[] } | { kind: 'egg' };

const paysOf = ({ coins, marbles }: { coins: number; marbles: number }): GiftPay[] =>
  [{ kind: 'coins' as const, amount: coins }, { kind: 'marbles' as const, amount: marbles }].filter(p => p.amount > 0);

/** After the egg of the last day the model starts again at 0; for the rest of that day the round is shown as finished. */
const given = (m: GiftModel): number => (m.step === 0 && m.today === 'done' ? m.of : m.step);

// ECO-R31; ECO-R18 off: no gift and no mark, but an egg that was earned can still be reached
export function giftIcon(m: GiftModel): GiftIcon | null {
  if (!m.on) return m.eggs > 0 ? { picture: 'egg', progress: null, dot: false } : null;
  return { picture: 'calendar', progress: { n: given(m), of: m.of }, dot: m.today === 'open' || m.eggs > 0 };
}

export function giftCard(m: GiftModel): GiftCard {
  const came = given(m);
  const stateOf = (day: number): GiftDayState => {
    if (day <= came) return 'done';
    return day === came + 1 && m.today === 'open' ? 'today' : 'later';
  };
  const days = m.steps.map((step, i) => ({ day: i + 1, state: stateOf(i + 1), pays: paysOf(step) }));
  return {
    days: m.on ? days : [],
    egg: { day: m.of, state: m.eggs > 0 ? 'wait' : stateOf(m.of), colour: m.eggColour, count: m.eggs },
    action: m.eggs > 0 ? 'open' : m.today === 'open' ? 'play' : 'back',
  };
}

export function giftLine(gift: RunSummary['gift']): GiftLine | null {
  if (gift === null) return null;
  return gift.kind === 'egg' ? { kind: 'egg' } : { kind: 'pays', day: gift.day, of: gift.of, pays: paysOf(gift) };
}

/** ECO-R30, RES-MF-R1 the marbles a run brings to the counter: its own and those of its gift. */
export const flyingMarbles = (s: Pick<RunSummary, 'gift' | 'marblesEarned'>): number =>
  s.marblesEarned + (s.gift?.kind === 'coins' ? s.gift.marbles : 0);
