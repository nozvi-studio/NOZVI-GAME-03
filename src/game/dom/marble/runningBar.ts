// MM-R88 the bar under the machine: the running total. It shows neither the marbles that run nor the limit of a batch (owner 2026-12-30).
import { el } from '../screens/screenParts';

export interface RunningBar {
  readonly el: HTMLElement;
  /** The total has something to say (seriesTotal.ts). */
  totalShown(on: boolean): void;
}

export function createRunningBar(total: HTMLElement): RunningBar {
  const bar = el('div', 'mm-run', { 'aria-hidden': 'true', 'data-qa': 'marble-run' });
  bar.appendChild(total);
  bar.hidden = true;
  return { el: bar, totalShown: on => { bar.hidden = !on; } };
}
