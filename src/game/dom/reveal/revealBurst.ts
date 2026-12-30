// MM-R52 / MM-R59 what the BOOM does to the DOM: the flash, the egg's halves, and clearing all of it for the final state.
import { BREAK_ART, marbleAsset } from '../../marble/marbleAssets';
import { el } from '../screens/screenParts';
import type { RevealTimers } from './revealTimers';
import type { RevealRun } from './revealTypes';
import { eggPart, type RevealView } from './revealView';

export function addFlash(o: RevealRun, view: RevealView, timers: RevealTimers): void {
  const flash = el('img', 'mm-reveal-boom', {
    src: marbleAsset(BREAK_ART[o.card.colour].boom), alt: '', draggable: 'false', 'aria-hidden': 'true', 'data-qa': 'marble-reveal-boom',
  });
  flash.style.setProperty('--mm-boom-ms', `${o.boomMs}ms`);
  view.spot.appendChild(flash);
  timers.later(() => flash.remove(), o.boomMs);
}

export function removeEgg({ stage }: RevealView): void {
  stage.replaceChildren();
  stage.classList.remove('is-arc');
}

/** The egg splits: the halves fly apart and fade, then are removed. */
export function splitEgg(o: RevealRun, view: RevealView, timers: RevealTimers): void {
  const top = eggPart('mm-reveal-egg-half is-top', o.card.colour, 'top', 'marble-reveal-egg-top');
  const bottom = eggPart('mm-reveal-egg-half is-bottom', o.card.colour, 'bottom', 'marble-reveal-egg-bottom');
  const fade = Math.min(o.splitMs, o.tune.boomPauseMs); // MM-R60 the halves are gone before the silhouette ends
  for (const h of [top, bottom]) h.style.setProperty('--mm-split-ms', `${fade}ms`);
  view.stage.replaceChildren(top, bottom);
  timers.later(() => removeEgg(view), fade);
}

/** MM-R26 nothing transient is left over the final state. */
export function removeCues({ hint, spot, hero }: RevealView): void {
  hint.remove();
  spot.querySelector('.mm-reveal-boom')?.remove();
  hero.classList.remove('is-silhouette');
}
