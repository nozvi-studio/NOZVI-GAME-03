// META-BG-R2 ASSET-R7 turns the live menu background on and off for the DOM screens. No Phaser import: main.ts passes the scene calls in.

export interface MetaBgScenes {
  /** False on the Canvas renderer: the static background stays. */
  readonly supported: () => boolean;
  /** True once the scene has drawn its background. */
  readonly ready: () => boolean;
  start(): void;
  wake(): void;
  sleep(): void;
}

export interface MetaBgSwitch {
  /** Returns true when the live background is showing now. */
  set(active: boolean): boolean;
  /** The scene was started and has neither become ready nor failed: the game loop must keep running for it. */
  readonly starting: boolean;
  /** The scene reported ready or failed. */
  settled(): void;
}

export function createMetaBgSwitch(scenes: MetaBgScenes): MetaBgSwitch {
  let launched = false;
  let starting = false;
  return {
    set(active) {
      if (!scenes.supported()) return false;
      if (!active) {
        if (launched) scenes.sleep();
        return false;
      }
      if (!launched) {
        launched = true;
        starting = true;
        scenes.start(); // with every asset loaded the scene is ready before this returns, and its ready event has no listener yet
      }
      if (!scenes.ready()) return false;
      scenes.wake();
      return true;
    },
    get starting() { return starting; },
    settled() { starting = false; },
  };
}
