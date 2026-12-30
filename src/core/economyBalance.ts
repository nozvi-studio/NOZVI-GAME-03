// src/core/economyBalance.ts — config of the marble machine (MEC-010) and of economy v2 (ECO-R34). Checks only; rules: src/meta.
import { fail, listOf, type Spec } from './validate';

/** MEC-010 marble machine odds, pity and duplicate conversion. */
export interface MarbleMachineBalance {
  slots: { kind: 'coins' | 'mystery'; amount: number; weight: number }[]; weightTotal: number; pityLimit: number; shotCost: number;
  rarityWeights: { common: number; rare: number }; duplicateCoins: { common: number; rare: number };
  marblesPerMango: number; // MEC-009-R1
}
type ShardTier = 'rare' | 'epic';
type EggTier = 'common' | ShardTier;
/** Economy v2. It stands beside the old keys (`marbleMachine`, `skins.prices`) until the screens switch over. */
export interface EconomyBalance {
  mangoesPerMarble: number; welcomeMarbles: number; welcomePity: number;
  eggWeights: Record<EggTier, number>; eggCoins: Record<EggTier, number>; eggWild: Record<ShardTier, number>;
  commonPrice: number;
  shards: {
    pack: number; need: Record<ShardTier, number>; packPrice: Record<ShardTier, number>;
    wildPrice: Record<ShardTier, number>; wildMax: number;
  };
  /** ECO-R14 the gifts before the egg, one per day; the egg comes on the day after the last one. */
  dailyGift: { steps: { coins: number; marbles: number }[] };
}

const MARBLE_SLOTS = 5; // MEC-010-R7 five prize pockets
/** The skin everybody owns, so it is no prize. Core and meta do not import each other: a test keeps it equal to DEFAULT_SKIN of src/meta. */
export const STARTER_SKIN = 'snake';

const slotKind = (v: unknown, path: string): void => {
  if (v !== 'coins' && v !== 'mystery') fail(path, 'must be "coins" or "mystery"');
};
export const MARBLE_MACHINE_SPEC: Spec = {
  slots: listOf({ kind: slotKind, amount: 'int0', weight: 'int+' }), weightTotal: 'int+', pityLimit: 'int+', shotCost: 'int+',
  rarityWeights: { common: 'int0', rare: 'int0' }, duplicateCoins: { common: 'int0', rare: 'int0' },
  marblesPerMango: 'int0', // MEC-009-R1
};
const perShardTier: Spec = { rare: 'int+', epic: 'int+' };
export const ECONOMY_SPEC: Spec = {
  mangoesPerMarble: 'int+', welcomeMarbles: 'int0', welcomePity: 'int0',
  eggWeights: { common: 'int+', rare: 'int0', epic: 'int0' }, // a Common always exists (checkEconomy), so some colour can always be drawn
  eggCoins: { common: 'int0', rare: 'int0', epic: 'int0' }, eggWild: perShardTier,
  commonPrice: 'int+',
  shards: { pack: 'int+', need: perShardTier, packPrice: perShardTier, wildPrice: perShardTier, wildMax: 'int+' },
  dailyGift: { steps: listOf({ coins: 'int0', marbles: 'int0' }) },
};

/** MEC-010-R15 five slots, exactly one Mystery, weights add up to weightTotal, a rolled rarity needs weight. */
export function checkMarbleMachine(mm: MarbleMachineBalance): void {
  if (mm.slots.length !== MARBLE_SLOTS) fail('marbleMachine.slots', `must list ${MARBLE_SLOTS} slots`);
  if (mm.slots.filter(s => s.kind === 'mystery').length !== 1) fail('marbleMachine.slots', 'must contain exactly one mystery slot');
  if (mm.slots.reduce((n, s) => n + s.weight, 0) !== mm.weightTotal)
    fail('marbleMachine.weightTotal', 'must equal the sum of the slot weights');
  if (mm.rarityWeights.common + mm.rarityWeights.rare <= 0) fail('marbleMachine.rarityWeights', 'need a positive total');
}

/** ECO-R34 every amount of shards is a whole number of packs, there is a Common to win, and the welcome marbles reach the guarantee. */
export function checkEconomy(
  e: EconomyBalance, mm: { pityLimit: number; shotCost: number }, list: readonly { id: string; tier: string }[],
): void {
  const { pack, need, wildPrice, wildMax } = e.shards;
  const packs = (path: string, n: number): void => {
    if (n % pack !== 0) fail('economy.' + path, `must be a whole number of packs of ${pack}`);
  };
  for (const tier of ['rare', 'epic'] as const) {
    packs('shards.need.' + tier, need[tier]);
    packs('shards.wildPrice.' + tier, wildPrice[tier]);
    packs('eggWild.' + tier, e.eggWild[tier]);
  }
  packs('shards.wildMax', wildMax);
  if (!list.some(s => s.tier === 'common' && s.id !== STARTER_SKIN)) fail('skins.list', `must hold a Common besides ${STARTER_SKIN}`);
  if (e.welcomePity >= mm.pityLimit) fail('economy.welcomePity', 'must be < marbleMachine.pityLimit');
  // ECO-R2 the shot that finds pityLimit - 1 misses is the guaranteed one, so the welcome shots must fill the rest of the count.
  if (e.welcomePity + Math.floor(e.welcomeMarbles / mm.shotCost) < mm.pityLimit)
    fail('economy.welcomeMarbles', 'must reach the guarantee of the marble machine');
  e.dailyGift.steps.forEach((s, i) => {
    if (s.coins + s.marbles === 0) fail(`economy.dailyGift.steps[${i}]`, 'must hold coins or marbles');
  });
}
