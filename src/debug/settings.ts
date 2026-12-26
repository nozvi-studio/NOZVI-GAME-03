// DBG-R10 what the panel remembers: the FPS line across reloads, the start level until the next one.
import type { KeyValueStore } from '../meta';
import { debugStartLevel } from './flags';

const FPS_KEY = 'mango-snake.debug.fps';

export interface DebugSettings {
  fps: boolean;
  /** Level a run from Home starts at; null = the player's own. */
  startLevel: number | null;
}

export function createSettings(store: KeyValueStore, search: string, maxLevel: number): DebugSettings {
  let fps = store.get(FPS_KEY) === '1';
  return {
    get fps() { return fps; },
    set fps(on) {
      fps = on;
      store.set(FPS_KEY, on ? '1' : '0');
    },
    startLevel: debugStartLevel(search, maxLevel),
  };
}
