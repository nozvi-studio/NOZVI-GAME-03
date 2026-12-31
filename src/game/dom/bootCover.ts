// ASSET-R7 the loading picture stays up as a cover while Home is built and drawn behind it, then dissolves. Without it the player sees an
// empty screen while Home is built, and a freeze while the phone draws the whole DOM interface for the first time (T21, T22). No Phaser.
import type { MotionClock } from './clock';

export interface BootCoverCfg {
  /** Length of the dissolve. */
  readonly fadeMs: number;
  /** Never cover longer than this, whatever the phone reports. */
  readonly maxMs: number;
}

export interface BootCover {
  /** Copy the canvas as it is now and lay the copy over the page. Call it right after the canvas was drawn. */
  show(canvas: HTMLCanvasElement): void;
  /** Dissolve once `painted` settles, then call `done`. */
  release(painted: Promise<unknown>, done: () => void): void;
}

let uncovered: Promise<void> = Promise.resolve();
let lift = (): void => undefined;

/** ONB-R5 settles when the cover starts to dissolve; at once when none was shown. */
export const bootUncovered = (): Promise<void> => uncovered;

export function createBootCover(clock: MotionClock, cfg: BootCoverCfg): BootCover {
  let el: HTMLElement | null = null;
  return {
    show(canvas) {
      const doc = canvas.ownerDocument;
      const box = canvas.getBoundingClientRect();
      const copy = doc.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      copy.getContext('2d')?.drawImage(canvas, 0, 0);
      Object.assign(copy.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
      el = doc.createElement('div');
      el.className = 'd4-boot-cover';
      el.setAttribute('aria-hidden', 'true');
      el.style.setProperty('--boot-cover-out', `${cfg.fadeMs}ms`);
      el.appendChild(copy);
      doc.body.appendChild(el);
      uncovered = new Promise(over => { lift = over; });
    },
    release(painted, done) {
      const limit = new Promise<void>(over => { clock.setTimeout(over, cfg.maxMs); });
      const out = (): void => {
        el?.classList.add('is-out');
        done();
        lift();
        clock.setTimeout(() => { el?.remove(); el = null; }, cfg.fadeMs);
      };
      void Promise.race([painted, limit]).then(out, out);
    },
  };
}

/** Settles when the browser has really shown the element marked `elementtiming="<name>"`; never where that is not supported. */
export function firstPaintOf(name: string): Promise<void> {
  return new Promise(shown => {
    if (typeof PerformanceObserver === 'undefined' || !PerformanceObserver.supportedEntryTypes.includes('element')) return;
    const observer = new PerformanceObserver(list => {
      if (!list.getEntries().some(e => (e as PerformanceEntry & { identifier?: string }).identifier === name)) return;
      observer.disconnect();
      shown();
    });
    observer.observe({ type: 'element', buffered: true });
  });
}
