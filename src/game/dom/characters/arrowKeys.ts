// META3-R29 ArrowLeft / ArrowRight step through the skins (not while typing in a field or a listbox).

/** Returns the way to stop listening. */
export function bindArrowKeys(blocked: () => boolean, step: (dir: -1 | 1) => void): () => void {
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const tgt = e.target as Element | null;
    if (tgt?.closest?.('input, textarea, select, [role="listbox"]')) return;
    if (blocked()) return;
    step(e.key === 'ArrowRight' ? 1 : -1);
  };
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}
