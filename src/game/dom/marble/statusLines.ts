// MM-R4 / MM-R40 the two status regions under the cabinet: the result of a series, said only, and the short "no marbles" notice.
import type { MotionClock } from '../clock';
import type { MarbleCfg } from './marbleDom';
import { el } from '../screens/screenParts';

export interface StatusLines {
  readonly el: HTMLElement;
  notify(text: string): void;
  clearNotice(): void;
  /** MM-R80 said to a screen reader; what is drawn is the total of the series (seriesTotal.ts). */
  showResult(text: string): void;
  clearResult(): void;
  dispose(): void;
}

/** `onNotice` tells whether the notice is up. */
export function createStatusLines(clock: MotionClock, cfg: MarbleCfg, onNotice: (up: boolean) => void): StatusLines {
  const result = el('p', 'd4-sr-only', { 'data-qa': 'marble-result', role: 'status' });
  const toast = el('div', 'mm-toast', { 'data-qa': 'marble-toast', role: 'status' });
  const feedback = el('div', 'mm-feedback');
  feedback.append(result, toast);
  let timer: number | null = null;
  const stopTimer = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
  };
  const clearNotice = (): void => {
    stopTimer();
    toast.textContent = '';
    onNotice(false);
  };
  const showResult = (text: string): void => { result.textContent = text; };
  return {
    el: feedback,
    notify: text => {
      stopTimer();
      toast.textContent = text;
      onNotice(true);
      timer = clock.setTimeout(clearNotice, cfg.toastMs);
    },
    clearNotice,
    showResult,
    clearResult: () => showResult(''),
    dispose: stopTimer,
  };
}
