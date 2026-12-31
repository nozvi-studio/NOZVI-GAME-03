// MEC-003 ONB-R11 the two browser signals that the player is away: a lost focus and a hidden tab.
/** `onHidden` follows `pause` for a hidden tab only. Returns the remover of both listeners. */
export function listenPlayerAway(pause: () => void, onHidden: () => void): () => void {
  const changed = (): void => {
    if (!document.hidden) return;
    pause();
    onHidden();
  };
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', changed);
  return () => {
    window.removeEventListener('blur', pause);
    document.removeEventListener('visibilitychange', changed);
  };
}
