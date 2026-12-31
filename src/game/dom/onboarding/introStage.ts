// ONB-R5 the canvas of the intro: loads the pictures, runs the clock, plays the cues and reports done once. No Phaser.
import { INTRO_ART } from '../../assets/introArt';
import { loadImages } from '../../assets/loadImages';
import type { Synth } from '../../audio/synth';
import { reportLater } from '../../platform/reportLater';
import { watchResize, type ResizeWatch } from '../reveal/resizeWatch';
import { el } from '../screens/screenParts';
import { drawIntro, drawMarsh, type IntroPictures } from './introDraw';
import { INTRO_CUES, INTRO_S, INTRO_SIZE } from './introTime';

/** A longer gap between two frames is a hidden tab or a stall: it must not skip the story. */
const MAX_FRAME_MS = 50;
const MAX_PIXEL_RATIO = 2;
const SKIP_KEYS: readonly string[] = ['Enter', ' ', 'Escape'];

export interface IntroStageOpts {
  host: HTMLElement;
  synth: Pick<Synth, 'play'>;
  onDone(): void;
  /** ONB-R3 only the last picture: no clock, no sounds, no input. */
  still?: boolean;
  /** The story starts when this settles (the loading picture is gone). */
  uncovered?: Promise<unknown>;
  raf?(frame: (at: number) => void): number;
  caf?(id: number): void;
  image?(): HTMLImageElement;
}

export interface IntroStage {
  readonly el: HTMLCanvasElement;
  /** ONB-R6 the egg of the reveal takes the place of the drawn one: only the marsh is left. */
  leave(): void;
  dispose(): void;
}

/** The picture covers a box of this size and stands in its middle. */
export function coverFit(width: number, height: number): { scale: number; x: number; y: number } {
  const scale = Math.max(width / INTRO_SIZE.w, height / INTRO_SIZE.h);
  return { scale, x: (width - INTRO_SIZE.w * scale) / 2, y: (height - INTRO_SIZE.h * scale) / 2 };
}

export function createIntroStage(o: IntroStageOpts): IntroStage {
  const raf = o.raf ?? (frame => window.requestAnimationFrame(frame));
  const caf = o.caf ?? (id => window.cancelAnimationFrame(id));
  const canvas = el('canvas', 'd4-intro-stage', { 'data-qa': 'intro-stage', 'aria-hidden': 'true' });
  o.host.appendChild(canvas);
  const g = canvas.getContext('2d');
  let pictures: IntroPictures | null = null;
  let t = o.still ? INTRO_S : 0;
  let cue = 0;
  let frame = 0;
  let last: number | null = null;
  let done = false;
  let empty = false;
  let disposed = false;
  let watch: ResizeWatch | null = null;

  const halt = (): void => {
    if (frame) caf(frame);
    frame = 0;
  };
  const finish = (): void => {
    if (done || disposed) return;
    done = true;
    halt();
    o.onDone();
  };
  /** A story that cannot be drawn must not hold the player (ONB-R26). */
  const draw = (): void => {
    if (!g || !pictures) return;
    const fit = coverFit(canvas.width, canvas.height);
    try {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(fit.scale, 0, 0, fit.scale, fit.x, fit.y);
      if (empty) drawMarsh(g, pictures);
      else drawIntro(g, pictures, t);
    } catch (error) {
      reportLater(error);
      if (!o.still) finish();
    }
  };
  const size = (): void => {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    canvas.width = Math.round((box.width || INTRO_SIZE.w) * ratio);
    canvas.height = Math.round((box.height || INTRO_SIZE.h) * ratio);
    draw();
  };
  /** The egg flies from where it stands at the end, so a skip shows that picture. */
  const skip = (): void => {
    if (done || disposed) return;
    t = INTRO_S;
    draw();
    finish();
  };
  const tick = (at: number): void => {
    frame = 0;
    t = Math.min(INTRO_S, t + (last === null ? 0 : Math.min(at - last, MAX_FRAME_MS)) / 1000);
    last = at;
    while (cue < INTRO_CUES.length && INTRO_CUES[cue]!.at <= t) {
      const { sound, variant } = INTRO_CUES[cue++]!;
      o.synth.play(sound, variant);
    }
    draw();
    if (t >= INTRO_S) finish();
    else if (!done) frame = raf(tick);
  };
  const onKey = (e: KeyboardEvent): void => {
    if (!SKIP_KEYS.includes(e.key)) return;
    e.preventDefault(); // or the same key presses the egg that takes the focus next
    skip();
  };

  const ready = (loaded: IntroPictures): void => {
    if (disposed) return;
    pictures = loaded;
    draw();
    if (o.still) return;
    void (o.uncovered ?? Promise.resolve()).then(() => { if (!done && !disposed) frame = raf(tick); });
  };
  const failed = (): void => { if (!o.still) finish(); };
  if (!o.still) {
    canvas.addEventListener('click', skip);
    document.addEventListener('keydown', onKey);
  }
  size();
  let stopLoading = (): void => {};
  if (g) stopLoading = loadImages(INTRO_ART, ready, failed, o.image);
  else void Promise.resolve().then(failed); // after the caller has its handle
  watch = watchResize(canvas, () => disposed, size);

  return {
    el: canvas,
    leave() {
      halt();
      empty = true;
      canvas.classList.add('is-behind');
      draw();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      halt();
      stopLoading();
      watch?.stop();
      canvas.removeEventListener('click', skip);
      document.removeEventListener('keydown', onKey);
      canvas.remove();
    },
  };
}
