// MM-R85 / ECO-R24 what the eggs of a series held besides coins: skins, Rare shards, Epic shards and "?", each apart. Pictures instead of
// words, so nothing has to be translated.
import { SHARD_FRAME_URL } from '../../art/shardFrames';
import { NAV_ICON_URL } from '../navIcons';
import { el } from '../screens/screenParts';
import type { SeriesTally } from './seriesModel';

/** A skin is one thing ("×1"), shards are an amount ("+10"). */
const PRIZES = [
  { key: 'skins', src: NAV_ICON_URL.skins, sign: '×' },
  { key: 'rare', src: SHARD_FRAME_URL.rare, sign: '+' },
  { key: 'epic', src: SHARD_FRAME_URL.epic, sign: '+' },
  { key: 'wild', src: SHARD_FRAME_URL.wild, sign: '+' },
] as const;

export interface SeriesPrizes {
  readonly els: readonly HTMLElement[];
  /** Only what is there; null: nothing. */
  show(tally: SeriesTally | null): void;
}

export function createSeriesPrizes(qa: string, cls: string, pictureCls: string): SeriesPrizes {
  const items = PRIZES.map(({ key, src, sign }) => {
    const node = el('span', cls, { 'data-qa': `${qa}-${key}` });
    const text = el('span', 'd4-num');
    node.append(el('img', pictureCls, { src, alt: '', draggable: 'false' }), text);
    node.hidden = true;
    return { key, sign, node, text };
  });
  return {
    els: items.map(it => it.node),
    show: tally => {
      for (const { key, sign, node, text } of items) {
        const n = tally?.[key] ?? 0;
        node.hidden = n <= 0;
        text.textContent = n > 0 ? `${sign}${n}` : '';
      }
    },
  };
}
