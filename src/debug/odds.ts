// MM-R54 n real rolls on a copy of the state (marbles never run out), no side effects; expected and observed are percents.
import type { ShotSource } from '../session';
import {
  oddsTable, rollEconomyShot,
  type EconomyConfig, type EconomyState, type EggPrize, type MarbleMachineConfig, type ShotRng, type SkinsConfig, type SkinTier,
} from '../meta';

export interface OddsReport {
  rolls: number; perSlot: { slot: number; expected: number; observed: number }[];
  /** Eggs by what they held, and by the colour that was drawn. */
  prizes: Record<EggPrize['kind'], number>; colours: Record<SkinTier, number>; pityFired: number;
}

const PERCENT = 100;

export function simulateOdds(state: EconomyState, machine: MarbleMachineConfig, cfg: EconomyConfig, skins: SkinsConfig, n: number,
  rng: ShotRng, roll: ShotSource = rollEconomyShot): OddsReport {
  const counts = machine.slots.map(() => 0);
  const prizes = { skin: 0, shards: 0, wild: 0, coins: 0 }, colours = { common: 0, rare: 0, epic: 0 };
  let pityFired = 0;
  let cur: EconomyState = { ...state, marbles: n * machine.shotCost };
  for (let i = 0; i < n; i++) {
    const forced = cur.pity >= machine.pityLimit - 1;
    const r = roll(cur, machine, cfg, skins, rng);
    if (!r.ok) break;
    counts[r.slot] = (counts[r.slot] as number) + 1;
    if (r.pocket === 'egg') {
      if (forced) pityFired++;
      prizes[r.egg.prize.kind]++;
      colours[r.egg.rolled]++;
    }
    cur = r.state;
  }
  const share = (i: number): number => n === 0 ? 0 : PERCENT * (counts[i] as number) / n;
  const perSlot = oddsTable(machine).map(o => ({ slot: o.slot, expected: o.percent, observed: share(o.slot) }));
  return { rolls: n, prizes, colours, pityFired, perSlot };
}
