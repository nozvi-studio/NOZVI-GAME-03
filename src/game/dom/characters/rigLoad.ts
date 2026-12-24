// SKA-R13 load only the focused skin's rig, after previewDebounceMs with no further taps; the static head shows until rigReady.
import type { SkinId } from '../../art/skins';
import type { MotionClock } from '../clock';

export interface RigLoad {
  schedule(id: SkinId): void;
  dispose(): void;
}

export function createRigLoad(timers: MotionClock, delayMs: number, load: (id: SkinId) => void): RigLoad {
  let timer: number | null = null;
  const cancel = (): void => {
    if (timer !== null) timers.clearTimeout(timer);
    timer = null;
  };
  return {
    schedule: id => {
      cancel();
      timer = timers.setTimeout(() => {
        timer = null;
        load(id);
      }, delayMs);
    },
    dispose: cancel,
  };
}
