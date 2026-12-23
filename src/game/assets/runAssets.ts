// ASSET-R8 ASSET-R9 brings the in-run assets in behind Home, and lets PLAY wait for that same load.
export interface RunAssetsDeps {
  /** Everything a run draws; every call joins the load that is already running. */
  load(): Promise<unknown>;
  /** Tell the loader that a cover hides the screen. */
  cover(on: boolean): void;
  /** PLAY never waits longer than this; the run then starts on its drawn fallbacks. */
  readonly waitMs: number;
  readonly wait: (ms: number) => Promise<void>;
}

export interface RunAssets {
  /** Start the load while the player looks at the loading screen or a menu. */
  background(): void;
  /** Resolves when a run can start. Call it with the screen covered: the load then runs at full speed. */
  prepare(): Promise<void>;
}

export function createRunAssets({ load, cover, waitMs, wait }: RunAssetsDeps): RunAssets {
  return {
    background() { void load(); },
    async prepare() {
      cover(true);
      try {
        await Promise.race([load(), wait(waitMs)]);
      } finally {
        cover(false);
      }
    },
  };
}
