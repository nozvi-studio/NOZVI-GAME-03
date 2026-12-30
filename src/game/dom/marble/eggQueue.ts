// MM-R76 the eggs of the Mystery marbles: they wait until no marble runs, then open one after the other in the order of the shots.
import type { OkShot } from '../../flow/marbleView';
import type { MotionClock } from '../clock';
import type { MysteryReveal } from './mysteryReveal';

export interface EggQueue {
  /** An egg is due or open: nothing may be fired. */
  readonly waiting: boolean;
  add(shot: OkShot, order: number): void;
  /** Opens the first egg after `leadMs`. */
  begin(leadMs: number): void;
  dispose(): void;
}

export interface EggQueueOpts {
  clock: MotionClock;
  reveal: MysteryReveal;
  /** Before an egg takes the screen. */
  onOpening(shot: OkShot): void;
  /** Its reveal is closed. */
  onOpened(shot: OkShot): void;
  /** The last one is closed; `shot` is that one. */
  onDone(shot: OkShot): void;
}

export function createEggQueue({ clock, reveal, onOpening, onOpened, onDone }: EggQueueOpts): EggQueue {
  const due: { shot: OkShot; order: number }[] = [];
  let timer: number | null = null;
  let busy = false; // between `begin` and the close of the last egg
  let opened = 0;
  const next = (): void => {
    const egg = due.shift();
    if (!egg) return;
    onOpening(egg.shot);
    opened++;
    // no shot can be added while eggs wait, so the total holds for the whole chain
    reveal.open(egg.shot, { index: opened, total: opened + due.length }, () => {
      onOpened(egg.shot);
      if (due.length > 0) next();
      else {
        busy = false;
        opened = 0;
        onDone(egg.shot);
      }
    });
  };
  return {
    get waiting() { return busy || due.length > 0; },
    add: (shot, order) => {
      due.push({ shot, order });
      due.sort((a, b) => a.order - b.order);
    },
    begin: leadMs => {
      if (busy || due.length === 0) return;
      busy = true;
      if (leadMs <= 0) {
        next();
        return;
      }
      timer = clock.setTimeout(() => {
        timer = null;
        next();
      }, leadMs);
    },
    dispose: () => {
      if (timer !== null) clock.clearTimeout(timer);
      timer = null;
      due.length = 0;
      busy = false;
      opened = 0;
    },
  };
}
