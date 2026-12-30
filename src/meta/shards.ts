// ECO-R8..R13 shards: packs, the skin they go to, and what coins and "?" shards buy. Pure; every rule returns a new state.
import type { EconomyConfig, EconomyState, ShardTier } from './economyState';
import { laterDay } from './dailyGift';
import { DEFAULT_SKIN, type SkinState, type SkinTier, type SkinsConfig } from './skins';

export interface ShardGain { tier: ShardTier; skinId: string; from: number; to: number; need: number; unlocked: boolean }
/** Why nothing was bought; the checks run in this order. */
export type ShopRefusal = 'unknown' | 'tier' | 'owned' | 'today' | 'coins' | 'wild';
export type ShopResult = { ok: true; state: EconomyState; gain: ShardGain | null } | { ok: false; reason: ShopRefusal };

/** Locked skins of a tier in shop order, never the starter skin: what can still be won. */
export const openSkins = (s: SkinState, skins: SkinsConfig, tier: SkinTier): string[] =>
  skins.list.filter(k => k.tier === tier && k.id !== DEFAULT_SKIN && !s.ownedSkins.includes(k.id)).map(k => k.id);

const tierOf = (skins: SkinsConfig, id: string): SkinTier | null => skins.list.find(k => k.id === id)?.tier ?? null;
const shardsOf = (s: EconomyState, id: string): number => Object.hasOwn(s.shards, id) ? s.shards[id] ?? 0 : 0;
const refuse = (reason: ShopRefusal): { ok: false; reason: ShopRefusal } => ({ ok: false, reason });
const equipped = (s: EconomyState, id: string): EconomyState => ({ ...s, equippedSkin: id });

// ECO-R9 the chosen skin; without a valid choice the one with the most shards, then the first in shop order.
export function targetOf(s: EconomyState, skins: SkinsConfig, tier: ShardTier): string | null {
  const open = openSkins(s, skins, tier), chosen = s.collect[tier];
  if (chosen !== null && open.includes(chosen)) return chosen;
  return open.reduce<string | null>((best, id) => best === null || shardsOf(s, id) > shardsOf(s, best) ? id : best, null);
}

// ECO-R8 one pack for a locked Rare or Epic skin; the last one unlocks it. It does not equip: ECO-R28 is for the buyer.
export function addPack(s: EconomyState, skinId: string, cfg: EconomyConfig, skins: SkinsConfig): { state: EconomyState; gain: ShardGain } {
  const tier = tierOf(skins, skinId);
  if (tier === null || tier === 'common') throw new Error(`addPack: ${skinId} takes no shards`);
  const need = cfg.shards.need[tier], from = shardsOf(s, skinId), to = Math.min(need, from + cfg.shards.pack);
  const unlocked = to >= need;
  const gain: ShardGain = { tier, skinId, from, to, need, unlocked };
  if (!unlocked) return { state: { ...s, shards: { ...s.shards, [skinId]: to } }, gain };
  const { [skinId]: _done, ...shards } = s.shards;
  const collect = s.collect[tier] === skinId ? { ...s.collect, [tier]: null } : s.collect; // ECO-R9
  return { state: { ...s, shards, collect, ownedSkins: [...s.ownedSkins, skinId] }, gain };
}

/** The tier of a locked skin that takes shards, or why it takes none. */
function shardTierOf(s: EconomyState, id: string, skins: SkinsConfig): ShardTier | { ok: false; reason: ShopRefusal } {
  const tier = tierOf(skins, id);
  if (tier === null) return refuse('unknown');
  if (tier === 'common') return refuse('tier');
  return s.ownedSkins.includes(id) ? refuse('owned') : tier;
}
/** ECO-R28 a pack that was paid for: the skin it completes is put on. */
function paidPack(s: EconomyState, id: string, cfg: EconomyConfig, skins: SkinsConfig): ShopResult {
  const { state, gain } = addPack(s, id, cfg, skins);
  return { ok: true, state: gain.unlocked ? equipped(state, id) : state, gain };
}

// ECO-R11 a Common is bought whole and put on (ECO-R28).
export function buyCommon(s: EconomyState, id: string, cfg: EconomyConfig, skins: SkinsConfig): ShopResult {
  const tier = tierOf(skins, id);
  if (tier === null) return refuse('unknown');
  if (tier !== 'common') return refuse('tier');
  if (s.ownedSkins.includes(id)) return refuse('owned');
  if (s.coins < cfg.commonPrice) return refuse('coins');
  return { ok: true, state: equipped({ ...s, coins: s.coins - cfg.commonPrice, ownedSkins: [...s.ownedSkins, id] }, id), gain: null };
}

// ECO-R12 one pack of each tier a day, for the skin on the stage, which also becomes the chosen one.
export function buyPack(s: EconomyState, id: string, today: number, cfg: EconomyConfig, skins: SkinsConfig): ShopResult {
  const tier = shardTierOf(s, id, skins);
  if (typeof tier === 'object') return tier;
  if (!laterDay(s.packDay[tier], today)) return refuse('today');
  const price = cfg.shards.packPrice[tier];
  if (s.coins < price) return refuse('coins');
  const paid: EconomyState = {
    ...s, coins: s.coins - price, packDay: { ...s.packDay, [tier]: today }, collect: { ...s.collect, [tier]: id },
  };
  return paidPack(paid, id, cfg, skins);
}

// ECO-R13 "?" shards become a pack for the skin on the stage; no daily limit, and the chosen skin stays.
export function exchangeWild(s: EconomyState, id: string, cfg: EconomyConfig, skins: SkinsConfig): ShopResult {
  const tier = shardTierOf(s, id, skins);
  if (typeof tier === 'object') return tier;
  const price = cfg.shards.wildPrice[tier];
  if (s.wild < price) return refuse('wild');
  return paidPack({ ...s, wild: s.wild - price }, id, cfg, skins);
}

// ECO-R9, R10 the shards of the other skins stay.
export function setCollect(s: EconomyState, id: string, skins: SkinsConfig): ShopResult {
  const tier = shardTierOf(s, id, skins);
  if (typeof tier === 'object') return tier;
  return { ok: true, state: s.collect[tier] === id ? s : { ...s, collect: { ...s.collect, [tier]: id } }, gain: null };
}
