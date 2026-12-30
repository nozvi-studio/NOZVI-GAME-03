// Test-only: what a paid shot brings, for tests that script the results of the marble machine.
import type { EggPrize, EggResult, SkinTier } from '../../src/meta';

export type ShotGives = { pocket: 'coins'; amount: number } | { pocket: 'egg'; egg: EggResult };
export const coinPocket = (amount: number): ShotGives => ({ pocket: 'coins', amount });
export const eggOf = (colour: SkinTier, prize: EggPrize): ShotGives => ({ pocket: 'egg', egg: { rolled: colour, colour, prize } });
/** ECO-R5 a green egg with a new Common; a Rare or Epic skin comes with its last pack. */
export const skinEgg = (skinId = 'ginger', colour: SkinTier = 'common'): ShotGives => eggOf(colour, colour === 'common' ? { kind: 'skin', skinId }
  : { kind: 'shards', gain: { tier: colour, skinId, from: 70, to: 80, need: 80, unlocked: true } });
export const shardEgg = (skinId = 'otter', from = 40): ShotGives =>
  eggOf('rare', { kind: 'shards', gain: { tier: 'rare', skinId, from, to: from + 10, need: 80, unlocked: false } });
export const wildEgg = (amount = 10, total = 30): ShotGives => eggOf('rare', { kind: 'wild', amount, total });
/** ECO-R5 a green egg after the last Common. */
export const coinEgg = (amount = 25): ShotGives => eggOf('common', { kind: 'coins', amount, reason: 'complete' });
