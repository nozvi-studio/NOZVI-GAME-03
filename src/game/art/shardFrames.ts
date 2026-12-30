// ECO-R23 the plain pieces, one per tier; `wild` is the "?" shard. They come with the art of the reveal (bundles.ts).
import type { ShardTier } from '../../meta';

/** `wild` is the "?" shard: it belongs to no skin and has its own picture. */
export type ShardKind = ShardTier | 'wild';
export const SHARD_FRAME_URL: Readonly<Record<ShardKind, string>> = {
  rare: '/ui/currency/shard-rare.webp', epic: '/ui/currency/shard-epic.webp', wild: '/ui/currency/shard-wild.webp',
};
