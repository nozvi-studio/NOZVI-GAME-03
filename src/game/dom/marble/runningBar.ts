// MM-R73 / MM-R88 the bar under the machine: one marble picture per marble that runs, and beside them the running total.
import { marbleAsset } from '../../marble/marbleAssets';
import { el } from '../screens/screenParts';

export interface RunningBar {
  readonly el: HTMLElement;
  /** Marbles in the air. */
  show(running: number): void;
  /** The total has something to say (seriesTotal.ts); the bar stands as long as one of its two parts does. */
  totalShown(on: boolean): void;
}

export function createRunningBar(count: number, total: HTMLElement): RunningBar {
  const bar = el('div', 'mm-run', { 'aria-hidden': 'true', 'data-qa': 'marble-run' });
  bar.style.setProperty('--mm-marble-art', `url("${marbleAsset('marble')}")`);
  const row = el('div', 'mm-dots', { 'data-qa': 'marble-dots' });
  const dots = Array.from({ length: count }, () => el('i', 'mm-dot'));
  row.append(...dots);
  bar.append(row, total);
  row.hidden = true;
  bar.hidden = true;
  let shown = 0;
  let hasTotal = false;
  const refresh = (): void => { bar.hidden = shown === 0 && !hasTotal; };
  return {
    el: bar,
    show: running => {
      if (running === shown) return;
      shown = running;
      row.hidden = running === 0;
      if (running !== 1) bar.classList.toggle('is-series', running > 1); // one left of a series keeps the place of the total
      for (let i = 0; i < dots.length; i++) dots[i]!.classList.toggle('is-on', i < running);
      refresh();
    },
    totalShown: on => {
      hasTotal = on;
      refresh();
    },
  };
}
