// ECO-R23 the pill a prize flies to: its picture, whose it is, and a number that grows with every landing.
import { el } from '../screens/screenParts';
import { centreIn } from './revealLayout';
import type { Point } from './revealTypes';

export interface PrizeCounter {
  show(): void;
  set(value: string): void;
  /** One more has landed. */
  pop(): void;
  /** Where the pieces fly to; null without layout. */
  target(): Point | null;
}

export function createPrizeCounter(overlay: HTMLElement, icon: HTMLElement, label: string | null, value: string): PrizeCounter {
  const pill = el('div', 'mm-reveal-counter', { 'aria-hidden': 'true', 'data-qa': 'marble-reveal-counter' });
  const words = el('div', 'mm-reveal-counter-words');
  if (label !== null) {
    const name = el('div', 'mm-reveal-counter-label');
    name.textContent = label;
    words.appendChild(name);
  }
  const number = el('div', 'mm-reveal-counter-value', { 'data-qa': 'marble-reveal-counter-value' });
  number.textContent = value;
  words.appendChild(number);
  pill.append(icon, words);
  overlay.appendChild(pill);
  return {
    show: () => { pill.classList.add('is-on'); },
    set: next => { number.textContent = next; },
    pop: () => { // two animation names, so the bounce starts again without a layout read
      const again = pill.classList.contains('is-pop-a');
      pill.classList.toggle('is-pop-a', !again);
      pill.classList.toggle('is-pop-b', again);
    },
    target: () => centreIn(overlay, icon),
  };
}
