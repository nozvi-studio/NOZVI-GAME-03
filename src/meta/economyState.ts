// ECO-R33 what economy v2 saves, and its repair at loading. Pure. The rules: dailyGift.ts, shards.ts, eggs.ts, economyShot.ts.
import type { MarbleState } from './marbleMachine';
import type { SkinTier, SkinsConfig } from './skins';

/** The tiers a player collects with shards. */
export const SHARD_TIERS = ['rare', 'epic'] as const;
export type ShardTier = (typeof SHARD_TIERS)[number];
export interface EconomyFields {
  /** ECO-R1 mangoes that did not make a whole marble yet. */
  mangoCarry: number;
  /** ECO-R8 shards per locked Rare or Epic skin; no entry = 0. */
  shards: Readonly<Record<string, number>>;
  /** ECO-R9 the skins whose shards were bought last: eggs go on with them. */
  collect: Readonly<Record<ShardTier, string | null>>;
  /** ECO-R6 the shared stock of "?" shards. */
  wild: number;
  /** ECO-R12 day number of the last pack bought. */
  packDay: Readonly<Record<ShardTier, number>>;
  /** ECO-R14 gifts already given in this round, and the day of the last one. */
  giftStep: number; giftDay: number;
  /** ECO-R17 eggs of day 7 that wait in the machine. */
  giftEggs: number;
}
/** The config section `economy`. Meta imports only itself (ARCHITECTURE), so this mirrors EconomyBalance of src/core/economyBalance.ts. */
export interface EconomyConfig {
  readonly mangoesPerMarble: number; readonly welcomeMarbles: number; readonly welcomePity: number;
  readonly eggWeights: Readonly<Record<SkinTier, number>>; readonly eggCoins: Readonly<Record<SkinTier, number>>;
  readonly eggWild: Readonly<Record<ShardTier, number>>; readonly commonPrice: number;
  readonly shards: {
    readonly pack: number; readonly need: Readonly<Record<ShardTier, number>>; readonly packPrice: Readonly<Record<ShardTier, number>>;
    readonly wildPrice: Readonly<Record<ShardTier, number>>; readonly wildMax: number;
  };
  readonly dailyGift: { readonly steps: readonly { readonly coins: number; readonly marbles: number }[] };
}
/** Everything the rules of economy v2 read and change. */
export interface EconomyState extends MarbleState, EconomyFields {}

// ECO-R33 each call owns its nested values.
export const defaultEconomy = (): EconomyFields => ({
  mangoCarry: 0, shards: {}, collect: { rare: null, epic: null }, wild: 0, packDay: { rare: 0, epic: 0 },
  giftStep: 0, giftDay: 0, giftEggs: 0,
});

const record = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? v as Record<string, unknown> : {};
const whole = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(v))) : 0;
/** A step of a cycle: outside of 0..size - 1 it starts again. */
const step = (v: unknown, size: number): number => whole(v) < size ? whole(v) : 0;

// ECO-R33 load-time repair, field by field. A damaged amount never completes a skin: it is capped one pack below the full amount.
export function sanitizeEconomy(
  raw: Record<string, unknown>, ownedSkins: readonly string[], cfg: EconomyConfig, skins: SkinsConfig,
): EconomyFields {
  const { pack, need, wildMax } = cfg.shards;
  const packs = (v: unknown, max: number): number => Math.min(max, Math.floor(whole(v) / pack) * pack);
  const locked = (id: string): boolean => !ownedSkins.includes(id);
  const given = record(raw.shards), chosen = record(raw.collect), days = record(raw.packDay);
  const shards: Record<string, number> = {};
  for (const { id, tier } of skins.list) {
    if (tier === 'common' || !locked(id)) continue;
    const n = packs(given[id], need[tier] - pack);
    if (n > 0) shards[id] = n;
  }
  const choice = (tier: ShardTier): string | null =>
    skins.list.find(s => s.id === chosen[tier] && s.tier === tier && locked(s.id))?.id ?? null;
  return {
    mangoCarry: step(raw.mangoCarry, cfg.mangoesPerMarble), shards, collect: { rare: choice('rare'), epic: choice('epic') },
    wild: packs(raw.wild, wildMax), packDay: { rare: whole(days.rare), epic: whole(days.epic) },
    giftStep: step(raw.giftStep, cfg.dailyGift.steps.length + 1), giftDay: whole(raw.giftDay), giftEggs: whole(raw.giftEggs),
  };
}
