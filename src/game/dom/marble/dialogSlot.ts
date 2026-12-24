// MM-R25 / MM-R40 one dialog slot: it blocks PUSH, excludes the other dialogs and the reveal, and gives the focus back.
import type { Synth } from '../../audio/synth';
import { DIALOG_OPEN, type DialogRequest } from '../screenEvents';

export interface DialogSlot {
  readonly isOpen: boolean;
  open(request: DialogRequest): void;
  close(): void;
  dispose(): void;
}

export interface DialogSlotOpts {
  /** Where the screen is told to open a dialog of the sender's (DIALOG_OPEN). */
  root: HTMLElement;
  screen: HTMLElement;
  synth: Synth;
  /** Something else holds the screen (the reveal). */
  blocked(): boolean;
  onOpening(): void;
  onChange(): void;
}

export function createDialogSlot({ root, screen, synth, blocked, onOpening, onChange }: DialogSlotOpts): DialogSlot {
  let overlayShown: HTMLElement | null = null;
  let opener: HTMLElement | null = null;
  let disposed = false;
  const close = (): void => {
    overlayShown?.remove();
    overlayShown = null;
    onChange(); // NAV-R10 busy = shot || sheet
    opener?.focus();
  };
  const open = (request: DialogRequest): void => {
    if (disposed || overlayShown || blocked()) return;
    onOpening();
    synth.play('uiTap');
    opener = request.opener;
    const { overlay, first } = request.build(close);
    overlayShown = overlay;
    screen.appendChild(overlay);
    onChange(); // NAV-R10 the dock hides while the dialog is open
    first.focus();
  };
  const onRequest = (e: Event): void => open((e as CustomEvent<DialogRequest>).detail);
  root.addEventListener(DIALOG_OPEN, onRequest);
  return {
    get isOpen() { return overlayShown !== null; },
    open,
    close,
    dispose: () => {
      disposed = true;
      root.removeEventListener(DIALOG_OPEN, onRequest);
      overlayShown?.remove();
      overlayShown = null;
    },
  };
}
