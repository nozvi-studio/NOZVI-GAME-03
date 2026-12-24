// The one timer set of a reveal: every delayed step of every part goes through it, so a skip or a close drops them all at once.
import type { MotionClock } from '../clock';

export interface RevealTimers {
  later(fn: () => void, ms: number): void;
  clear(): void;
}

export function createRevealTimers(clock: MotionClock): RevealTimers {
  const timers = new Set<number>();
  return {
    later(fn, ms) {
      const id = clock.setTimeout(() => { timers.delete(id); fn(); }, ms);
      timers.add(id);
    },
    clear() {
      for (const id of timers) clock.clearTimeout(id);
      timers.clear();
    },
  };
}
