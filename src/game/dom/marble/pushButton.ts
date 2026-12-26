// MM-R4 / MM-R70 the PUSH button: its picture and states, the press gesture, squash, bounce, ripple and the stream of a hold.
import type { PushState } from '../../flow/marbleView';
import { marbleAsset } from '../../marble/marbleAssets';
import { PUSH_CRADLE } from '../../marble/marbleLayout';
import type { MotionClock } from '../clock';
import { attachPushGesture } from '../screens/pushGesture';
import { el } from '../screens/screenParts';
import { image, place, type MarbleCfg } from './marbleDom';

/** I18N-R9 PUSH labels longer than 6 letters (de SCHIEBEN, pt EMPURRAR, fr POUSSER) get the compact pill so it stays on the button face. */
const PUSH_LABEL_MAX = 6;
export const pushLabelIsLong = (label: string): boolean => [...label].length > PUSH_LABEL_MAX;

export interface PushButtonOpts {
  label: string;
  clock: MotionClock;
  cfg: MarbleCfg;
  reduced(): boolean;
  /** The press would fire, so the button may give way under the finger. */
  canSquash(): boolean;
  /** A held button may go on (no dialog and no egg in the way). */
  canRepeat(): boolean;
  /** MM-R71 the batch is fired: a held button stops, the next batch needs a new press. */
  atLimit(): boolean;
  affordable(): boolean;
  /** `repeat`: a step of the held stream, not a press. */
  onFire(repeat: boolean): void;
  /** The pointer went down or away: the screen says what the button shows now. */
  onPressChange(pressed: boolean): void;
}

export interface PushButton {
  readonly el: HTMLButtonElement;
  show(state: PushState, locked: boolean, flying: boolean): void;
  ripple(): void;
  /** MM-R71 a tap at the limit: the button shakes lightly. */
  shake(): void;
  /** Ends a press or a hold and its stream. */
  stop(): void;
  dispose(): void;
}

function buttonElement(label: string): { button: HTMLButtonElement; picture: HTMLImageElement } {
  const button = el('button', 'mm-layer mm-push', { type: 'button', 'data-qa': 'marble-push', 'aria-label': label });
  const picture = image('push', 'mm-push-image');
  const text = el('span', 'mm-push-label', { 'aria-hidden': 'true' });
  text.textContent = label;
  text.classList.toggle('is-long', pushLabelIsLong(label));
  button.append(picture, text);
  const [x, y] = PUSH_CRADLE.center;
  const [w, h] = PUSH_CRADLE.size;
  place(button, x - w / 2, y - h / 2, w, h);
  return { button, picture };
}

// MM-R4 squash on press, bounce on release; none of it under Reduced Motion. Its listeners go on before the gesture's.
function squashAndBounce(button: HTMLElement, o: PushButtonOpts): () => void {
  let bounceTimer: number | null = null;
  const stopTimer = (): void => {
    if (bounceTimer !== null) o.clock.clearTimeout(bounceTimer);
    bounceTimer = null;
  };
  const down = (): void => {
    if (!o.reduced() && o.canSquash()) button.classList.add('is-squash');
    o.onPressChange(true);
  };
  const release = (): void => {
    if (!button.classList.contains('is-squash')) return;
    button.classList.remove('is-squash');
    button.classList.add('is-bounce');
    stopTimer();
    bounceTimer = o.clock.setTimeout(() => {
      bounceTimer = null;
      button.classList.remove('is-bounce');
    }, o.cfg.pushBounceMs);
  };
  const up = (): void => {
    release();
    o.onPressChange(false);
  };
  const blur = (): void => o.onPressChange(false);
  const listeners: [string, () => void][] = [
    ['pointerdown', down], ['pointerup', up], ['pointercancel', up], ['pointerleave', up], ['blur', blur],
  ];
  for (const [type, fn] of listeners) button.addEventListener(type, fn);
  return () => {
    stopTimer();
    for (const [type, fn] of listeners) button.removeEventListener(type, fn);
  };
}

function ripples(button: HTMLElement, o: PushButtonOpts): { add(): void; dispose(): void } {
  const timers = new Set<number>();
  return {
    add: () => {
      if (o.reduced()) return;
      const ring = el('span', 'mm-push-ripple', { 'data-qa': 'marble-push-ripple', 'aria-hidden': 'true' });
      ring.style.setProperty('--mm-ripple-ms', `${o.cfg.pushRippleMs}ms`);
      button.appendChild(ring);
      const id = o.clock.setTimeout(() => {
        timers.delete(id);
        ring.remove();
      }, o.cfg.pushRippleMs);
      timers.add(id);
    },
    dispose: () => {
      for (const id of timers) o.clock.clearTimeout(id);
      timers.clear();
    },
  };
}

// MM-R71 the light shake of a tap at the limit. Two class names, so a further tap starts it again without a layout read.
function fullShake(button: HTMLElement, o: PushButtonOpts): { play(): void; dispose(): void } {
  let timer: number | null = null;
  const stopTimer = (): void => {
    if (timer !== null) o.clock.clearTimeout(timer);
    timer = null;
  };
  return {
    play: () => {
      const again = button.classList.contains('is-full-a');
      button.classList.toggle('is-full-a', !again);
      button.classList.toggle('is-full-b', again);
      stopTimer();
      timer = o.clock.setTimeout(() => {
        timer = null;
        button.classList.remove('is-full-a', 'is-full-b');
      }, o.cfg.fullShakeMs);
    },
    dispose: stopTimer,
  };
}

// MM-R70 a held button fires every `holdRepeatMs` (MM-R45 / MM-R78 slower under Reduce Motion); at the limit it stops.
function holdStream(o: PushButtonOpts, held: () => boolean, end: () => void): { start(): void; stop(): void } {
  let timer: number | null = null;
  const stop = (): void => {
    if (timer !== null) o.clock.clearTimeout(timer);
    timer = null;
  };
  const step = (): void => {
    timer = null;
    if (!held()) return;
    if (!o.canRepeat() || !o.affordable() || o.atLimit()) {
      end();
      return;
    }
    o.onFire(true);
    if (held()) start();
  };
  const start = (): void => {
    stop();
    timer = o.clock.setTimeout(step, o.reduced() ? o.cfg.autoFireGapReducedMs : o.cfg.holdRepeatMs);
  };
  return { start, stop };
}

export function createPushButton(o: PushButtonOpts): PushButton {
  const { button, picture } = buttonElement(o.label);
  const disposeSquash = squashAndBounce(button, o);
  const ripple = ripples(button, o);
  const shake = fullShake(button, o);
  let disposed = false;
  const stream = holdStream(o, () => !disposed && gesture.held, () => gesture.cancel());
  const onHold = (): void => {
    o.onFire(false);
    if (gesture.held) stream.start();
  };
  const gesture = attachPushGesture(button, {
    clock: o.clock, holdMs: o.cfg.holdMs, onTap: () => o.onFire(false), onHold, onRelease: stream.stop,
  });
  return {
    el: button,
    show: (state, locked, flying) => {
      button.dataset.state = state;
      button.setAttribute('aria-disabled', String(state === 'disabled' || locked));
      picture.src = marbleAsset(state === 'pressed' ? 'pushPressed' : state === 'disabled' ? 'pushDisabled' : 'push');
      if (flying) button.dataset.flight = 'true';
      else delete button.dataset.flight;
    },
    ripple: ripple.add,
    shake: shake.play,
    stop: () => {
      gesture.cancel();
      stream.stop();
    },
    dispose: () => {
      disposed = true;
      stream.stop();
      gesture.dispose();
      disposeSquash();
      ripple.dispose();
      shake.dispose();
    },
  };
}
