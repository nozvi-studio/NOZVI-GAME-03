// MM-R73 a row of dots by the button: one filled dot per marble that runs. Decorative, hidden when nothing runs.
import { el } from '../screens/screenParts';

export interface RunningDots {
  readonly el: HTMLElement;
  show(running: number): void;
}

export function createRunningDots(count: number): RunningDots {
  const row = el('div', 'mm-layer mm-dots', { 'aria-hidden': 'true', 'data-qa': 'marble-dots' });
  const dots = Array.from({ length: count }, () => el('i', 'mm-dot'));
  row.append(...dots);
  row.hidden = true;
  let shown = 0;
  return {
    el: row,
    show: running => {
      if (running === shown) return;
      shown = running;
      row.hidden = running === 0;
      for (let i = 0; i < dots.length; i++) dots[i]!.classList.toggle('is-on', i < running);
    },
  };
}
