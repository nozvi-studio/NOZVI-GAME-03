// MEC-011-R14 the line under the stage: the skin's name and rarity.
import type { CharactersView } from '../../flow/charactersView';
import { el, rarityChipClass } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';

export interface Identity {
  readonly el: HTMLElement;
  show(v: CharactersView): void;
}

export function createIdentity(t: UiBridge['t']): Identity {
  const identity = el('div', 'd4-chars-identity');
  const row = el('div', 'd4-chars-id-row');
  const name = el('span', 'd4-chars-name', { 'data-qa': 'chars-name' });
  const rarity = el('span', 'd4-chip', { 'data-qa': 'chars-rarity' });
  const shards = el('span', 'd4-chip', { 'data-qa': 'chars-shards' }); // ECO-R27 "have / need", plain until the fill of the silhouette
  row.append(name, rarity, shards);
  identity.append(row); // META3-R36 no trait line under the name
  return {
    el: identity,
    show: v => {
      name.textContent = v.locked ? t('characters.unknown') : v.name;
      rarity.className = rarityChipClass(v.rarity);
      rarity.textContent = t(`rarity.${v.rarity}`);
      rarity.hidden = v.rarity === 'default'; // META3-R26 no "Default" chip
      shards.hidden = v.shards === null;
      shards.textContent = v.shards ? `${v.shards.have} / ${v.shards.need}` : '';
    },
  };
}
