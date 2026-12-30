// ECO-R23 the one component for a shard: the frame of its tier with a part of the avatar of its skin. No skin needs a picture of its own.
import balance from '../../../config/balance.json';
import type { ShardTier } from '../../meta';
import type { SkinId } from '../art/skins';
import { skinPortraitUrl } from './heroStage';
import { el } from './screens/screenParts';
import { composeShard } from '../assets/shardCanvas';

/** `wild` is the "?" shard: it belongs to no skin and has its own picture. */
export type ShardKind = ShardTier | 'wild';
/** The plain pieces, also in place of a picture that is not ready. */
export const SHARD_FRAME_URL: Readonly<Record<ShardKind, string>> = {
  rare: '/ui/currency/shard-rare.webp', epic: '/ui/currency/shard-epic.webp', wild: '/ui/currency/shard-wild.webp',
};
const ART = balance.ui.shards;

interface Picture { url: string | null; loading: Promise<string> }
const pictures = new Map<string, Picture>();

/** The picture of a tier and a skin, drawn once. When it cannot be drawn: the plain frame, and the next call tries again. */
export function shardPicture(tier: ShardKind, skinId: SkinId | null): Promise<string> {
  const frame = SHARD_FRAME_URL[tier];
  if (tier === 'wild' || skinId === null) return Promise.resolve(frame);
  const key = `${tier}:${skinId}`, known = pictures.get(key);
  if (known) return known.loading;
  const picture: Picture = { url: null, loading: composeShard(frame, skinPortraitUrl(skinId), ART).then(
    url => { picture.url = url; return url; },
    () => { pictures.delete(key); return frame; },
  ) };
  pictures.set(key, picture);
  return picture.loading;
}

/** A piece `sizePx` wide. Decoration: the number or text beside it says what it is. */
export function shardPiece({ tier, skinId, sizePx }: { tier: ShardKind; skinId: SkinId | null; sizePx: number }): HTMLElement {
  const piece = el('span', 'd4-shard', { 'aria-hidden': 'true', 'data-tier': tier });
  piece.style.width = piece.style.height = `${sizePx}px`;
  const plain = tier === 'wild' || skinId === null || sizePx < ART.avatarFromPx;
  const ready = plain ? null : pictures.get(`${tier}:${skinId}`)?.url ?? null;
  const img = el('img', undefined, { src: ready ?? SHARD_FRAME_URL[tier], alt: '', draggable: 'false' });
  piece.appendChild(img);
  if (!plain && ready === null) void shardPicture(tier, skinId).then(url => { if (img.getAttribute('src') !== url) img.src = url; });
  return piece;
}
