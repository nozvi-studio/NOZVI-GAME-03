// MEC-010 marble machine outcome rules. Pure: no Phaser, no storage, no clock; the caller owns the RNG.
import { DEFAULT_SKIN, skinRarity } from './skins';
import type { SkinsConfig, SkinState } from './skins';

export type MarbleSlotKind = 'coins' | 'mystery';
export interface MarbleSlot { kind: MarbleSlotKind; amount: number; weight: number }
export interface MarbleMachineConfig {
  slots: readonly MarbleSlot[]; weightTotal: number; pityLimit: number; shotCost: number;
  rarityWeights: { common: number; rare: number }; duplicateCoins: { common: number; rare: number }; debugMarbles: number;
}
/** The skin state plus the two numbers the machine owns. */
export interface MarbleState extends SkinState { marbles: number; pity: number }
export type WonRarity = 'common' | 'rare';
export type ShotReward =
  | { kind: 'coins'; amount: number }
  | { kind: 'skin'; skinId: string; rarity: WonRarity }
  | { kind: 'duplicate'; rarity: WonRarity; amount: number };
export type ShotResult = { ok: true; slot: number; reward: ShotReward; state: MarbleState } | { ok: false; reason: 'marbles' };
/** The only randomness the rules need; the core `Rng` satisfies it. */
export interface ShotRng { int(n: number): number }

function pickWeighted(weights: readonly number[], total: number, rng: ShotRng): number {
  let r = rng.int(total);
  for (let i = 0; i < weights.length; i++) { r -= weights[i] as number; if (r < 0) return i; }
  return weights.length - 1;
}

// MEC-010-R10..R12 one shot: pay a marble, pick the slot (pity forces Mystery), resolve the reward, return the next state.
export function rollShot(state: MarbleState, cfg: MarbleMachineConfig, skins: SkinsConfig, rng: ShotRng): ShotResult {
  if (state.marbles < cfg.shotCost) return { ok: false, reason: 'marbles' };
  const mystery = cfg.slots.findIndex(s => s.kind === 'mystery');
  const forced = state.pity >= cfg.pityLimit - 1;
  const slot = forced ? mystery : pickWeighted(cfg.slots.map(s => s.weight), cfg.weightTotal, rng);
  const marbles = state.marbles - cfg.shotCost;
  const chosen = cfg.slots[slot] as MarbleSlot;
  if (chosen.kind === 'coins') {
    return { ok: true, slot, reward: { kind: 'coins', amount: chosen.amount },
      state: { ...state, marbles, coins: state.coins + chosen.amount, pity: state.pity + 1 } };
  }
  const { common, rare } = cfg.rarityWeights;
  const rarity: WonRarity = pickWeighted([common, rare], common + rare, rng) === 0 ? 'common' : 'rare';
  const pool = skins.order.filter(id => id !== DEFAULT_SKIN && skinRarity(skins, id) === rarity && !state.ownedSkins.includes(id));
  if (pool.length === 0) { // every skin of this rarity is owned: coins instead, the guarantee still counts as paid
    const amount = cfg.duplicateCoins[rarity];
    return { ok: true, slot, reward: { kind: 'duplicate', rarity, amount }, state: { ...state, marbles, coins: state.coins + amount, pity: 0 } };
  }
  const skinId = pool[rng.int(pool.length)] as string;
  return { ok: true, slot, reward: { kind: 'skin', skinId, rarity },
    state: { ...state, marbles, ownedSkins: [...state.ownedSkins, skinId], pity: 0 } };
}

export interface OddsRow { slot: number; kind: MarbleSlotKind; amount: number; percent: number }
const PERCENT = 100;
// MEC-010-R6 the public odds table is derived from the same config the roll uses.
export const oddsTable = (cfg: MarbleMachineConfig): OddsRow[] =>
  cfg.slots.map((s, slot) => ({ slot, kind: s.kind, amount: s.amount, percent: PERCENT * s.weight / cfg.weightTotal }));
export function rarityOdds(cfg: MarbleMachineConfig): { common: number; rare: number } {
  const total = cfg.rarityWeights.common + cfg.rarityWeights.rare;
  return { common: PERCENT * cfg.rarityWeights.common / total, rare: PERCENT * cfg.rarityWeights.rare / total };
}
