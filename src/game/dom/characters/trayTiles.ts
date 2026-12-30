// META3-R10 the avatar-only tiles of the tray and the "Soon" card after them.
import { skinAssetUrl } from '../../art/skinAssets';
import { isSkinId, type SkinId } from '../../art/skins';
import type { CharactersView, TokenView } from '../../flow/charactersView';
import type { SkinRarity } from '../../../meta';
import { icon } from '../icons';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';

export interface TrayTiles {
  /** Appends the tiles and the soon card. */
  mount(grid: HTMLElement): void;
  show(tokens: CharactersView['tokens']): void;
  get(id: SkinId): HTMLButtonElement | undefined;
  /** The first tiles of the list, for measuring the strip. */
  all(): HTMLButtonElement[];
  /** The next or previous skin in tile order; none past an end (no wrap-around). */
  neighbour(id: SkinId, dir: -1 | 1): SkinId | undefined;
}

export interface TrayTilesOpts {
  t: UiBridge['t'];
  tokens: CharactersView['tokens'];
  rarityOf: ReadonlyMap<string, SkinRarity>;
  bind(tile: HTMLButtonElement, id: SkinId): void;
}

function createTile(id: SkinId, rarity: SkinRarity | undefined): HTMLButtonElement {
  const btn = el('button', 'd4-tile', { type: 'button', 'data-qa': `chars-token-${id}` });
  // META3-R33 tier border: default + common green, rare purple, epic gold
  btn.classList.add(`is-tier-${rarity === 'rare' || rarity === 'epic' ? rarity : 'common'}`);
  const badge = el('span', 'd4-tile-badge');
  const thumb = el('span', 'd4-tile-thumb');
  thumb.appendChild(el('img', 'd4-tile-img', { alt: '', decoding: 'async', draggable: 'false' }));
  const lock = el('span', 'd4-tile-lock', { 'aria-hidden': 'true' }); // META3-R10 muted lock glyph, shown on locked tiles only
  lock.innerHTML = icon('lock', { size: 12 });
  const bar = el('span', 'd4-tile-bar', { 'aria-hidden': 'true' }); // ECO-R27 shards of a locked Rare or Epic
  const mark = el('span', 'd4-tile-mark', { 'aria-hidden': 'true' }); // ECO-R9 this skin collects
  mark.innerHTML = icon('check', { size: 11 });
  btn.append(badge, thumb, lock, bar, mark);
  return btn;
}

// ECO-R9, R27 the thin bar and the mark; both are said in the label too.
function showShards(t: UiBridge['t'], btn: HTMLButtonElement, { id, shards, collected }: TokenView): void {
  const started = shards !== null && shards.have > 0;
  const bar = btn.querySelector<HTMLElement>('.d4-tile-bar')!;
  bar.hidden = !started;
  if (started) bar.style.setProperty('--have', `${(shards.have / shards.need) * 100}%`);
  btn.classList.toggle('is-collected', collected);
  const said = [t(`skin.${id}.name`)];
  if (started) said.push(`${shards.have} / ${shards.need}`);
  if (collected) said.push(t('characters.collecting'));
  btn.setAttribute('aria-label', said.join(', '));
}

function showTile(btn: HTMLButtonElement, { id, selected, state }: TokenView): void {
  btn.classList.toggle('is-selected', selected);
  btn.setAttribute('aria-pressed', String(selected));
  const badge = btn.querySelector('.d4-tile-badge') as HTMLElement;
  btn.classList.toggle('is-equipped', state === 'equipped');
  btn.classList.toggle('is-owned', state !== 'locked');
  btn.classList.toggle('is-locked', state === 'locked');
  const src = skinAssetUrl(id, state === 'locked' ? 'thumbLocked' : 'thumb'); // HEAD-R3
  const img = btn.querySelector('.d4-tile-img')!;
  if (img.getAttribute('src') !== src) img.setAttribute('src', src);
  badge.className = 'd4-tile-badge is-equipped';
  badge.innerHTML = state === 'equipped' ? icon('check', { size: 11 }) : '';
  badge.style.display = state === 'equipped' ? '' : 'none';
}

export function createTrayTiles({ t, tokens, rarityOf, bind }: TrayTilesOpts): TrayTiles {
  const order: SkinId[] = [];
  const tiles = new Map<SkinId, HTMLButtonElement>();
  for (const tok of tokens) {
    if (!isSkinId(tok.id)) continue;
    const btn = createTile(tok.id, rarityOf.get(tok.id));
    bind(btn, tok.id);
    order.push(tok.id);
    tiles.set(tok.id, btn);
  }
  // META3-R31 a recessed "Soon" card, not a dashed outline
  const soon = el('button', 'd4-tile is-soon', {
    type: 'button', 'data-qa': 'chars-token-soon', 'aria-label': t('characters.soon'), disabled: '',
  });
  soon.textContent = t('characters.soon');
  return {
    mount: grid => grid.append(...tiles.values(), soon),
    show: next => {
      for (const tok of next) {
        if (!isSkinId(tok.id)) continue;
        const btn = tiles.get(tok.id);
        if (!btn) continue;
        showTile(btn, tok);
        showShards(t, btn, tok);
      }
    },
    get: id => tiles.get(id),
    all: () => [...tiles.values()],
    neighbour: (id, dir) => order[order.indexOf(id) + dir],
  };
}
