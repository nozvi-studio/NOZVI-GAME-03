// ECO-R12, R13, R27 the two buttons of a pack of shards: for coins, and for "?" shards. Pictures and numbers; the label says it in words.
import type { ShardTier } from '../../../meta';
import type { CharactersView } from '../../flow/charactersView';
import { ctaButton, el } from '../screens/screenParts';
import { shardPiece, type ShardKind } from '../shardPiece';
import type { UiBridge } from '../uiBridge';

const PIECE_PX = 22, SMALL_PIECE_PX = 18;

type Shards = NonNullable<CharactersView['shards']>;

const text = (value: string): HTMLElement => {
  const node = el('span');
  node.textContent = value;
  return node;
};
const piece = (tier: ShardKind, sizePx: number): HTMLElement => shardPiece({ tier, skinId: null, sizePx });

/** The coin of the pills. */
export const coinPicture = (): HTMLElement => el('i', 'd4-chars-buy-coin', { 'aria-hidden': 'true' });

const plusPack = (tier: ShardTier, pack: number): HTMLElement[] => [text(`+${pack}`), piece(tier, PIECE_PX)];

/** "+10 (piece) (coin) 600", "+10 (piece) Need 150 more (coin)" or "Back tomorrow". */
export function packButton(t: UiBridge['t'], a: CharactersView['action'], { tier, pack }: Shards, onTap: () => void): HTMLButtonElement {
  const button = ctaButton('chars-action', t('characters.tomorrow'), a.kind === 'buy' ? 'green' : 'flat', onTap);
  button.classList.add('is-pack');
  if (a.kind !== 'buy') button.classList.add('is-need');
  if (a.kind === 'today') return button;
  if (a.kind === 'buy') {
    button.replaceChildren(...plusPack(tier, pack), coinPicture(), text(String(a.price)));
    button.setAttribute('aria-label', t('characters.packBuy', { n: pack, price: a.price }));
    return button;
  }
  const need = text(t('characters.need', { n: a.missing }));
  need.className = 'd4-chars-pack-need';
  button.replaceChildren(...plusPack(tier, pack), need, coinPicture());
  button.setAttribute('aria-label', t('characters.packNeed', { n: pack, missing: a.missing }));
  return button;
}

/** "50 (?) -> 10 (piece)": bright as soon as it can be paid, whatever the coin button beside it says. */
export function exchangeButton(
  t: UiBridge['t'], { price, ready }: NonNullable<CharactersView['exchange']>, { tier, pack }: Shards, onTap: () => void,
): HTMLButtonElement {
  const button = ctaButton('chars-exchange', '', ready ? 'green' : 'flat', onTap);
  button.classList.add('is-pack', ready ? 'is-wild' : 'is-need'); // its own colour, so it is not taken for the coin button
  button.replaceChildren(text(String(price)), piece('wild', SMALL_PIECE_PX), text(`→ ${pack}`), piece(tier, SMALL_PIECE_PX));
  button.setAttribute('aria-label', t('characters.exchange', { price, n: pack }));
  return button;
}
