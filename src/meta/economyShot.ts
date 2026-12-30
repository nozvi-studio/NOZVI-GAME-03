// ECO-R3, R4 one paid shot of the marble machine under economy v2. It replaces rollShot of marbleMachine.ts when the screens switch over.
import type { EconomyConfig, EconomyState } from './economyState';
import { eggWeights, openEgg, type EggResult } from './eggs';
import { pickWeighted, type MarbleMachineConfig, type MarbleSlot, type ShotRng } from './marbleMachine';
import { DEFAULT_SKIN, SKIN_TIERS, type SkinTier, type SkinsConfig } from './skins';

export type EconomyShot = { ok: false; reason: 'marbles' }
  | { ok: true; slot: number; pocket: 'coins'; amount: number; state: EconomyState }
  | { ok: true; slot: number; pocket: 'egg'; egg: EggResult; state: EconomyState };

// ECO-R3 a player with only the starter skin gets green, without a draw; ECO-R4 everybody else by weight.
function drawColour(s: EconomyState, cfg: EconomyConfig, skins: SkinsConfig, rng: ShotRng): SkinTier {
  if (s.ownedSkins.every(id => id === DEFAULT_SKIN)) return 'common';
  const byTier = eggWeights(skins, cfg), weights = SKIN_TIERS.map(tier => byTier[tier]);
  return SKIN_TIERS[pickWeighted(weights, weights.reduce((a, b) => a + b, 0), rng)] as SkinTier;
}

// ECO-R4 pockets, their odds and the guarantee are those of MEC-010-R10..R12.
export function rollEconomyShot(
  s: EconomyState, machine: MarbleMachineConfig, cfg: EconomyConfig, skins: SkinsConfig, rng: ShotRng,
): EconomyShot {
  if (s.marbles < machine.shotCost) return { ok: false, reason: 'marbles' };
  const forced = s.pity >= machine.pityLimit - 1;
  const slot = forced ? machine.slots.findIndex(p => p.kind === 'mystery')
    : pickWeighted(machine.slots.map(p => p.weight), machine.weightTotal, rng);
  const { kind, amount } = machine.slots[slot] as MarbleSlot;
  const marbles = s.marbles - machine.shotCost;
  if (kind === 'coins')
    return { ok: true, slot, pocket: 'coins', amount, state: { ...s, marbles, coins: s.coins + amount, pity: s.pity + 1 } };
  const { state, egg } = openEgg({ ...s, marbles, pity: 0 }, drawColour(s, cfg, skins, rng), 'machine', cfg, skins, rng);
  return { ok: true, slot, pocket: 'egg', egg, state };
}
