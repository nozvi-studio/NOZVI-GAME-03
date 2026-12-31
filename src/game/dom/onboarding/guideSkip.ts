// ONB-R19 "Skip" of the guide: the button at the top right and the one question it asks. No Phaser.
import { sheet } from '../overlays/overlayParts';
import { ctaButton, el } from '../screens/screenParts';
import type { GuideLayerOpts } from './guideTypes';

export interface GuideSkip {
  readonly button: HTMLButtonElement;
  /** The dim with the sheet, while it is open. */
  veil(): HTMLElement | null;
  /** The buttons of the open sheet, the big one first. */
  stops(): HTMLElement[];
  /** "Go on": the sheet goes, the focus returns to the button. */
  goOn(): void;
  /** Takes the sheet away without a sound or a focus change. */
  close(): void;
}

type SkipOpts = Pick<GuideLayerOpts, 't' | 'synth' | 'skipNote' | 'onSkip'>;

export function createGuideSkip(parent: HTMLElement, o: SkipOpts): GuideSkip {
  let veil: HTMLElement | null = null;
  let stops: HTMLElement[] = [];
  let skipped = false;

  const button = el('button', 'd4-guide-skip', { type: 'button', 'data-qa': 'guide-skip' });
  button.textContent = o.t('guide.skip');

  const close = (): void => {
    veil?.remove();
    veil = null;
    stops = [];
  };
  const goOn = (): void => {
    if (!veil) return;
    o.synth.play('uiTap');
    close();
    button.focus({ preventScroll: true });
  };
  const leave = (): void => {
    if (skipped) return;
    skipped = true;
    o.synth.play('uiTap');
    o.onSkip();
  };

  const open = (): void => {
    if (veil) return;
    o.synth.play('uiTap');
    veil = el('div', 'd4-guide-veil');
    const box = sheet('guide-sheet');
    box.classList.add('d4-guide-sheet');
    box.setAttribute('aria-label', o.t('guide.skipTitle'));
    const title = el('h2');
    title.textContent = o.t('guide.skipTitle');
    const note = el('p');
    note.textContent = o.skipNote;
    const stay = ctaButton('guide-stay', o.t('guide.stay'), 'green', goOn);
    const quiet = el('button', 'd4-btn d4-btn--neutral d4-guide-leave', { type: 'button', 'data-qa': 'guide-leave' });
    quiet.textContent = o.t('guide.skip');
    quiet.addEventListener('click', leave);
    box.append(title, note, stay, quiet);
    veil.appendChild(box);
    parent.appendChild(veil);
    stops = [stay, quiet];
    stay.focus({ preventScroll: true });
  };
  button.addEventListener('click', open);
  parent.appendChild(button);

  return { button, veil: () => veil, stops: () => stops, goOn, close };
}
