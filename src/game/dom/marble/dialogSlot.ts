// MM-R25 / MM-R40 one dialog slot: it blocks PUSH, excludes the other dialogs and the reveal, and gives the focus back.
import type { Synth } from '../../audio/synth';

export interface DialogRequest {
  /** Gets the focus back when the dialog closes. */
  opener: HTMLElement;
  build(close: () => void): { overlay: HTMLElement; first: HTMLElement };
}

export interface DialogSlot {
  readonly isOpen: boolean;
  open(request: DialogRequest): void;
  close(): void;
  dispose(): void;
}

export interface DialogSlotOpts {
  screen: HTMLElement;
  synth: Synth;
  /** Something else holds the screen (the reveal). */
  blocked(): boolean;
  onOpening(): void;
  onChange(): void;
}

export function createDialogSlot({ screen, synth, blocked, onOpening, onChange }: DialogSlotOpts): DialogSlot {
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
  return {
    get isOpen() { return overlayShown !== null; },
    open,
    close,
    dispose: () => {
      disposed = true;
      overlayShown?.remove();
      overlayShown = null;
    },
  };
}
