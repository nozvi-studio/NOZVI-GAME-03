// MM-R40 / MM-R63 the reveal's keys: Escape, Enter / Space on the dialog, and Tab that never leaves it.
import type { RevealState } from './revealTypes';
import type { RevealView } from './revealView';

export interface RevealKeysDeps {
  view: RevealView;
  state: RevealState;
  /** The number of shards, "?" or coins is up. */
  coinsFlying(): boolean;
  /** What a tap anywhere does. */
  advance(): void;
}

function cycleFocus({ view, state }: RevealKeysDeps, back: boolean): void {
  const { overlay, eggBtn, equipBtn, cont } = view;
  const stops: HTMLElement[] = [];
  if (equipBtn && !equipBtn.classList.contains('is-pending')) stops.push(equipBtn);
  if (cont.classList.contains('is-in')) stops.push(cont);
  if (stops.length > 0) { // MM-R63 Equip <-> "Tap anywhere to continue"
    const at = stops.indexOf(document.activeElement as HTMLElement);
    stops[(at + (back ? stops.length - 1 : 1) + (at < 0 && back ? 1 : 0)) % stops.length]?.focus();
  } else (state.phase !== 'shown' && eggBtn.isConnected ? eggBtn : overlay).focus(); // MM-R55 the egg is the only stop before the BOOM
}

/** The listener lives on the overlay and goes with it. */
export function bindRevealKeys(deps: RevealKeysDeps): void {
  const { view: { overlay }, state, coinsFlying, advance } = deps;
  overlay.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (state.ready || coinsFlying()) advance(); // the pop and fanfare cannot be skipped by accident
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target === overlay) {
      e.preventDefault();
      advance();
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      cycleFocus(deps, e.shiftKey);
    }
  });
}
