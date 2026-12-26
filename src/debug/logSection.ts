// MEC-003-R21 DBG-R9 the run log export: to the clipboard, or into a text box when that refuses.
import { el } from '../game/dom/screens/screenParts';
import { button, note, section } from './panelKit';
import { exportText } from './strings';

/** Where the log goes; the clipboard by default. */
export type ExportLog = (json: string) => Promise<void>;
const toClipboard: ExportLog = json => {
  const board = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
  return board?.writeText ? board.writeText(json) : Promise.reject(new Error('no clipboard'));
};

export function logSection(read: () => string | undefined, exportLog: ExportLog = toClipboard): HTMLElement {
  const text = exportText();
  const out = el('div');
  const box = (json: string): void => {
    const area = el('textarea', 'dbg-log', { readonly: '' });
    area.value = json;
    out.replaceChildren(area);
    area.focus();
    area.select();
  };
  return section('Log', button('export', text.button, () => {
    const json = read();
    if (json !== undefined) void exportLog(json).then(() => out.replaceChildren(note(text.done, 'export-done')), () => box(json));
  }), out);
}
