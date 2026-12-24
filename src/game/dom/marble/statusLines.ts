// MM-R4 / MM-R40 the two status regions under the cabinet: the result of a landing and the short "no marbles" notice.
import type { MotionClock } from '../clock';
import type { MarbleCfg } from './marbleDom';
import { el } from '../screens/screenParts';

export interface StatusLines {
  readonly el: HTMLElement;
  notify(text: string): void;
  clearNotice(): void;
  /** `srOnly`: said to a screen reader, not drawn. */
  showResult(text: string, srOnly: boolean): void;
  clearResult(): void;
  dispose(): void;
}

export function createStatusLines(clock: MotionClock, cfg: MarbleCfg): StatusLines {
  const result = el('p', 'mm-result', { 'data-qa': 'marble-result', role: 'status' });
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
  };
  const showResult = (text: string, srOnly: boolean): void => {
    result.classList.toggle('d4-sr-only', srOnly);
    result.textContent = text;
  };
  return {
    el: feedback,
    notify: text => {
      stopTimer();
      toast.textContent = text;
      timer = clock.setTimeout(() => {
        timer = null;
        toast.textContent = '';
      }, cfg.toastMs);
    },
    clearNotice,
    showResult,
    clearResult: () => showResult('', false), // a later result line is visible again after a screen-reader-only one
    dispose: stopTimer,
  };
}
