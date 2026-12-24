// META3-R52 the get-a-skin sting at the reveal moment, the skin's own voice shortly after: each once per reveal.
import type { RevealTimers } from './revealTimers';
import type { RevealRun } from './revealTypes';

export interface RevealSounds {
  /** The skin is on screen: the sting now, the voice `voiceDelayMs` after the sting (also when a skip asks again). */
  reveal(): void;
  /** SKV-R5 leaving early does not lose the first call. */
  flush(): void;
}

export function createRevealSounds(o: RevealRun, timers: RevealTimers): RevealSounds {
  const skin = o.card.kind === 'skin' ? o.card.skinId : null;
  let got = false;
  let gotAt = 0; // SKV-R4
  let voiced = false;
  const voice = (): void => {
    if (voiced || !skin) return;
    voiced = true;
    o.onSound('skinVoice', skin);
  };
  return {
    reveal() {
      if (!skin) return;
      if (!got) {
        got = true;
        gotAt = o.clock.now();
        o.onSound('skinGet', skin);
      }
      if (!voiced) timers.later(voice, Math.max(0, gotAt + o.tune.voiceDelayMs - o.clock.now()));
    },
    flush() { if (got) voice(); },
  };
}
