// ECO-R4..R6, R16, R17 eggs: colour and prize. Pure; the caller owns the RNG and pays for the egg.
import type { EconomyConfig, EconomyState, ShardTier } from './economyState';
import type { ShotRng } from './marbleMachine';
import { addPack, openSkins, targetOf, type ShardGain } from './shards';
import { DEFAULT_SKIN, SKIN_TIERS, type SkinState, type SkinTier, type SkinsConfig } from './skins';

/** `complete` = a green egg with every Common owned (ECO-R5), `full` = no room for the "?" shards (ECO-R6). */
export type EggPrize = { kind: 'skin'; skinId: string } | { kind: 'shards'; gain: ShardGain }
  | { kind: 'wild'; amount: number; total: number } | { kind: 'coins'; amount: number; reason: 'complete' | 'full' };
/** `rolled` is the drawn colour, `colour` the one the egg shows after ECO-R5 and R16. */
export interface EggResult { rolled: SkinTier; colour: SkinTier; prize: EggPrize }
export type EggSource = 'machine' | 'gift';
type Opened = { state: EconomyState; egg: EggResult };

const PERCENT = 100;
/** ECO-R4 the weight of each colour; a colour without a skin to win is left out. The odds sheet and the draw both read this. */
export function eggWeights(skins: SkinsConfig, cfg: EconomyConfig): Record<SkinTier, number> {
  const weight = (tier: SkinTier): number => skins.list.some(k => k.tier === tier && k.id !== DEFAULT_SKIN) ? cfg.eggWeights[tier] : 0;
  return { common: weight('common'), rare: weight('rare'), epic: weight('epic') };
}
/** ECO-R3 nothing but the starter skin is owned: every egg of the machine is green. */
export const onlyStarter = (s: SkinState): boolean => s.ownedSkins.every(id => id === DEFAULT_SKIN);
/** ECO-R3, R4 the odds this player has now, in percent; without a player those of the catalogue. */
export function eggOdds(skins: SkinsConfig, cfg: EconomyConfig, s?: SkinState): Record<SkinTier, number> {
  if (s && onlyStarter(s)) return { common: PERCENT, rare: 0, epic: 0 };
  const w = eggWeights(skins, cfg), total = SKIN_TIERS.reduce((n, tier) => n + w[tier], 0);
  return { common: PERCENT * w.common / total, rare: PERCENT * w.rare / total, epic: PERCENT * w.epic / total };
}

// ECO-R5 a complete purple becomes gold while gold is open; ECO-R16 so does a complete green of the gift, by way of purple.
function finalColour(s: EconomyState, rolled: SkinTier, from: EggSource, skins: SkinsConfig): SkinTier {
  const open = (tier: SkinTier): boolean => openSkins(s, skins, tier).length > 0;
  if (rolled === 'epic') return 'epic';
  if (rolled === 'common' && (from === 'machine' || open('common'))) return 'common';
  return open('rare') || !open('epic') ? 'rare' : 'epic';
}

function greenPrize(s: EconomyState, cfg: EconomyConfig, skins: SkinsConfig, rng: ShotRng): { state: EconomyState; prize: EggPrize } {
  const open = openSkins(s, skins, 'common');
  if (open.length === 0) {
    const amount = cfg.eggCoins.common;
    return { state: { ...s, coins: s.coins + amount }, prize: { kind: 'coins', amount, reason: 'complete' } };
  }
  const skinId = open[rng.int(open.length)] as string;
  return { state: { ...s, ownedSkins: [...s.ownedSkins, skinId] }, prize: { kind: 'skin', skinId } };
}

function shardPrize(s: EconomyState, tier: ShardTier, cfg: EconomyConfig, skins: SkinsConfig): { state: EconomyState; prize: EggPrize } {
  const target = targetOf(s, skins, tier); // ECO-R9
  if (target !== null) {
    const { state, gain } = addPack(s, target, cfg, skins);
    return { state, prize: { kind: 'shards', gain } };
  }
  const amount = cfg.eggWild[tier], total = s.wild + amount;
  if (total <= cfg.shards.wildMax) return { state: { ...s, wild: total }, prize: { kind: 'wild', amount, total } };
  const coins = cfg.eggCoins[tier]; // ECO-R6
  return { state: { ...s, coins: s.coins + coins }, prize: { kind: 'coins', amount: coins, reason: 'full' } };
}

/** ECO-R5, R16 opens an egg of the rolled colour. Marbles, the guarantee and `giftEggs` are the caller's. */
export function openEgg(
  s: EconomyState, rolled: SkinTier, from: EggSource, cfg: EconomyConfig, skins: SkinsConfig, rng: ShotRng,
): Opened {
  const colour = finalColour(s, rolled, from, skins);
  const { state, prize } = colour === 'common' ? greenPrize(s, cfg, skins, rng) : shardPrize(s, colour, cfg, skins);
  return { state, egg: { rolled, colour, prize } };
}

const GIFT_ROLL: SkinTier = 'common'; // ECO-R16 the egg of day 7 starts green
/** ECO-R16 the colour a waiting egg shows now; it can change until the egg is opened. */
export const giftEggColour = (s: EconomyState, skins: SkinsConfig): SkinTier => finalColour(s, GIFT_ROLL, 'gift', skins);

/** ECO-R17 opens one waiting egg; marbles and the guarantee stay as they are. */
export function openGiftEgg(
  s: EconomyState, cfg: EconomyConfig, skins: SkinsConfig, rng: ShotRng,
): ({ ok: true } & Opened) | { ok: false; reason: 'eggs' } {
  if (s.giftEggs < 1) return { ok: false, reason: 'eggs' };
  return { ok: true, ...openEgg({ ...s, giftEggs: s.giftEggs - 1 }, GIFT_ROLL, 'gift', cfg, skins, rng) };
}
