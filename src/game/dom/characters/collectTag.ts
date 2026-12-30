// ECO-R9 the tag on the stage: shows whether the eggs collect shards for this skin, and makes it so.
import type { CharactersView } from '../../flow/charactersView';
import { icon } from '../icons';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';

export interface CollectTag {
  readonly el: HTMLButtonElement;
  show(v: CharactersView): void;
}

export function createCollectTag(t: UiBridge['t'], onTap: () => void): CollectTag {
  const tag = el('button', 'd4-chars-collect', { type: 'button', 'data-qa': 'chars-collect' });
  tag.innerHTML = icon('check', { size: 12 });
  const label = el('span');
  tag.appendChild(label);
  tag.addEventListener('pointerdown', e => e.stopPropagation()); // META3-R28 no swipe of the stage begins on it
  tag.addEventListener('click', onTap);
  return {
    el: tag,
    show: ({ shards }) => {
      tag.hidden = shards === null;
      if (!shards) return;
      tag.dataset.tier = shards.tier;
      tag.setAttribute('aria-pressed', String(shards.collected));
      label.textContent = t(shards.collected ? 'characters.collecting' : 'characters.collect');
    },
  };
}
