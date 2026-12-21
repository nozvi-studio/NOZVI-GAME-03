// META3-R4 / TI-54 start veil: an opaque DOM cover that hides the synchronous run-build freeze when a run starts from Home. Pure: no Phaser.
import type { MotionClock } from './clock';

export interface RunVeilCfg { fadeInMs: number; fadeOutMs: number; paintFrames: number; maxMs: number }

export interface RunVeil {
  /** Fade the veil in, then call `then` only once it is fully opaque and painted. Ignored while a veil is up. */
  cover(then: () => void): void;
  /** The run start has been handed to Phaser: from now the fallback timer is armed afresh (before this it never drops the veil). */
  started(): void;
  /** The run's first frame is ready: fade the veil out (instant under Reduce Motion). Safe to call any time. */
  release(): void;
  /** Remove the veil at once (error path, leaving the run). */
  drop(): void;
  isUp(): boolean;
}

export function createRunVeil(root: HTMLElement, clock: MotionClock, cfg: RunVeilCfg, reduced: () => boolean): RunVeil {
  let el: HTMLElement | null = null;
  let timers: number[] = [];
  let rafs: number[] = [];
  let begun = true; // false from cover() until started(): the fallback never drops a veil whose run has not begun
  let fallback: number | null = null;
  const clear = (): void => {
    timers.forEach(id => clock.clearTimeout(id));
    rafs.forEach(id => clock.cancelRaf(id));
    timers = [];
    rafs = [];
  };
  const drop = (): void => {
    clear();
    if (fallback !== null) clock.clearTimeout(fallback);
    fallback = null;
    el?.remove();
    el = null;
  };
  const frames = (n: number, cb: () => void): void => {
    if (n <= 0) { cb(); return; }
    rafs.push(clock.raf(() => frames(n - 1, cb)));
  };
  const arm = (): void => {
    if (fallback !== null) clock.clearTimeout(fallback);
    fallback = clock.setTimeout(() => { if (begun) drop(); else arm(); }, cfg.maxMs); // never sticks once started
  };
  return {
    started(): void { begun = true; if (el) arm(); },
    isUp: () => el !== null,
    drop,
    cover(then): void {
      if (el) return;
      begun = false;
      const doc = root.ownerDocument;
      const v = doc.createElement('div');
      v.className = 'd4-run-veil';
      v.setAttribute('aria-hidden', 'true');
      v.setAttribute('data-qa', 'run-veil');
      v.style.setProperty('--run-veil-in', `${cfg.fadeInMs}ms`);
      v.style.setProperty('--run-veil-out', `${cfg.fadeOutMs}ms`);
      root.appendChild(v);
      el = v;
      arm();
      const run = (): void => {
        try { then(); } catch (e) { begun = true; drop(); throw e; }
      };
      if (reduced()) { // no fade: an instant opaque veil still covers the freeze
        v.classList.add('is-opaque', 'is-instant');
        frames(cfg.paintFrames, run);
        return;
      }
      rafs.push(clock.raf(() => { // let the transparent veil paint first so the fade-in actually runs
        v.classList.add('is-opaque');
        timers.push(clock.setTimeout(() => frames(cfg.paintFrames, run), cfg.fadeInMs));
      }));
    },
    release(): void {
      const v = el;
      if (!v || v.classList.contains('is-out')) return;
      if (reduced()) { drop(); return; }
      v.classList.add('is-out'); // drops below the countdown layer so the countdown stays fully visible
      v.classList.remove('is-opaque');
      timers.forEach(id => clock.clearTimeout(id));
      timers = [clock.setTimeout(drop, cfg.fadeOutMs)];
      begun = true;
    },
  };
}
