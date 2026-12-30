// ECO-R27 the shadow of a locked Rare or Epic is its own progress bar: it fills from the chin up, and "have / need" stands on it.
import { shardLevel, silhouetteTransform } from '../../art/headFit';
import { skinAssetUrl } from '../../art/skinAssets';
import type { CharactersView } from '../../flow/charactersView';
import { countUp } from '../animate';
import type { MotionClock } from '../clock';
import { el } from '../screens/screenParts';
import { shardPiece } from '../shardPiece';
import type { UiBridge } from '../uiBridge';

/** From `ui.shards.avatarFromPx` on the piece wears a part of the avatar. */
const PIECE_PX = 36;

export interface ShardFill {
  /** Both lie over the silhouette of the stage. */
  readonly els: readonly HTMLElement[];
  /** Another skin stands at its level at once; more shards for the same skin rise and count. */
  show(v: CharactersView): void;
  dispose(): void;
}

export function createShardFill(balance: UiBridge['balance'], clock: MotionClock | undefined): ShardFill {
  const riseMs = balance?.ui.chars.shardRiseMs ?? 0, heads = balance?.ui.snakeRig.heads.skins;
  const fill = el('div', 'd4-chars-fill', { 'data-qa': 'chars-fill', 'aria-hidden': 'true' });
  fill.appendChild(el('i'));
  fill.style.setProperty('--rise-ms', `${riseMs}ms`);
  const number = el('div', 'd4-chars-shards', { 'data-qa': 'chars-shards' });
  const piece = el('span', 'd4-chars-shards-piece'), have = el('span'), need = el('span');
  number.append(piece, have, need);
  let shown: { skin: string; have: number } | null = null;
  let stopCount = (): void => {};

  const dress = (skin: string, tier: NonNullable<CharactersView['shards']>['tier']): void => {
    fill.dataset.tier = tier;
    fill.style.setProperty('--fill-shape', `url("${skinAssetUrl(skin, 'portrait')}")`);
    if (heads) fill.style.transform = silhouetteTransform(skin, heads);
    piece.replaceChildren(shardPiece({ tier, skinId: skin, sizePx: PIECE_PX }));
  };
  return {
    els: [fill, number],
    show: v => {
      const { shards, preview: skin } = v;
      fill.hidden = number.hidden = shards === null;
      if (!shards) {
        stopCount();
        shown = null;
        return;
      }
      const from = shown?.skin === skin ? shown.have : null;
      if (from === shards.have) return; // a count that runs goes on
      stopCount();
      if (from === null) dress(skin, shards.tier);
      fill.classList.toggle('is-rising', from !== null);
      fill.style.setProperty('--fill-top', `${shardLevel(skin, shards.have / shards.need).toFixed(2)}%`);
      need.textContent = ` / ${shards.need}`;
      stopCount = countUp(have, from ?? shards.have, shards.have, riseMs, clock);
      shown = { skin, have: shards.have };
    },
    dispose: () => stopCount(),
  };
}
