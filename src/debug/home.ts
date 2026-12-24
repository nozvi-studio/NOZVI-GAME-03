// MEC-003-R21 DBG-R9 the run log export on Home: a pill in the top bar, a toast, and a text box when the clipboard refuses.
import { el } from '../game/dom/screens/screenParts';
import { SCREEN_MOUNTED, type ScreenEventDetail } from '../game/dom/screenEvents';
import type { UiBridge } from '../game/dom/uiBridge';
import { exportText } from './strings';

export interface HomeToolDeps {
  root: HTMLElement;
  bridge(): UiBridge | undefined;
  /** Where the log goes; the clipboard by default. */
  exportLog?: (json: string) => Promise<void>;
}

function addExport(screen: HTMLElement, deps: HomeToolDeps): void {
  const text = exportText();
  let fallbackBox: HTMLTextAreaElement | null = null;
  const button = el('button', 'd4-btn d4-btn--neutral d4-debug-pill', {
    type: 'button', 'data-qa': 'home-export', 'aria-label': text.button,
  });
  button.textContent = text.button;
  const showDone = (): void => {
    const toast = el('div', 'd4-chip d4-chip--green d4-home-export-toast', { 'data-qa': 'home-export-done' });
    toast.textContent = text.done;
    screen.appendChild(toast);
  };
  button.addEventListener('click', () => {
    const json = deps.bridge()?.session.exportLog();
    if (json === undefined) return;
    const fallback = (): void => {
      fallbackBox?.remove();
      fallbackBox = el('textarea');
      fallbackBox.value = json;
      fallbackBox.readOnly = true;
      fallbackBox.addEventListener('blur', () => { fallbackBox?.remove(); fallbackBox = null; });
      screen.appendChild(fallbackBox);
      fallbackBox.focus();
      fallbackBox.select();
    };
    if (deps.exportLog) void deps.exportLog(json).then(showDone, fallback);
    else if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(json).then(showDone, fallback);
    }
    else fallback();
  });
  screen.querySelector('.d4-home-top')?.appendChild(button);
}

export function attachHomeTools(deps: HomeToolDeps): () => void {
  const onMounted = (e: Event): void => {
    const { id, el: view } = (e as CustomEvent<ScreenEventDetail>).detail;
    const screen = id === 'home' ? view.querySelector<HTMLElement>('.d4-home') : null;
    if (screen) addExport(screen, deps);
  };
  deps.root.addEventListener(SCREEN_MOUNTED, onMounted);
  return () => deps.root.removeEventListener(SCREEN_MOUNTED, onMounted);
}
