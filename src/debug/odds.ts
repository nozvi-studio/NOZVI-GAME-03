// MM-R54 n real rolls on a copy of the state (marbles never run out), no side effects; expected and observed are percents.
import type { ShotSource } from '../session';
import { oddsTable, rollShot, type MarbleMachineConfig, type MarbleState, type ShotRng, type SkinsConfig } from '../meta';

export interface OddsReport {
  rolls: number; perSlot: { slot: number; expected: number; observed: number }[];
  mystery: { skin: number; duplicate: number; common: number; rare: number }; pityFired: number;
}

const PERCENT = 100;

export function simulateOdds(state: MarbleState, cfg: MarbleMachineConfig, skins: SkinsConfig, n: number, rng: ShotRng,
  roll: ShotSource = rollShot): OddsReport {
  const counts = cfg.slots.map(() => 0);
  const mystery = { skin: 0, duplicate: 0, common: 0, rare: 0 };
  let pityFired = 0;
  let cur: MarbleState = { ...state, marbles: n * cfg.shotCost };
  for (let i = 0; i < n; i++) {
    const forced = cur.pity >= cfg.pityLimit - 1;
    const r = roll(cur, cfg, skins, rng);
    if (!r.ok) break;
    counts[r.slot] = (counts[r.slot] as number) + 1;
    if (r.reward.kind !== 'coins') {
      if (forced) pityFired++;
      if (r.reward.kind === 'skin') mystery.skin++; else mystery.duplicate++;
      mystery[r.reward.rarity]++;
    }
    cur = r.state;
  }
  const share = (i: number): number => n === 0 ? 0 : PERCENT * (counts[i] as number) / n;
  const perSlot = oddsTable(cfg).map(o => ({ slot: o.slot, expected: o.percent, observed: share(o.slot) }));
  return { rolls: n, mystery, pityFired, perSlot };
}
