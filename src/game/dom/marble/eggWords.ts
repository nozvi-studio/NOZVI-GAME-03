// MM-R89 / ECO-R21 the words over the egg pocket. Each text is a node of its own, so its entrance plays again.
import type { SkinTier } from '../../../meta';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';

/** "EGG HIT!"; "×2" from the second egg on. */
export function hitWords(eggs: number, t: UiBridge['t']): HTMLElement {
  const words = el('div', 'mm-egg-words', { 'data-qa': 'marble-egg-words' });
  words.textContent = t('marble.egg.hit');
  if (eggs > 1) {
    const times = el('span', 'mm-egg-times');
    times.textContent = `×${eggs}`;
    words.appendChild(times);
  }
  return words;
}

/** The colour is written too, so it does not depend on colour vision. */
export function nameWords(colour: SkinTier, t: UiBridge['t']): HTMLElement {
  const words = el('div', `mm-egg-words is-name is-tier-${colour}`, { 'data-qa': 'marble-egg-words' });
  words.textContent = t(`marble.egg.${colour}`);
  return words;
}
