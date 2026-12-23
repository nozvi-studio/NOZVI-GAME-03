// ASSET-R8 ASSET-R9 brings the in-run assets in behind Home, and lets PLAY wait for that same load.
export interface RunAssetsDeps {
  /** The `run` bundle; every call joins the load that is already running. */
  loadBundle(): Promise<void>;
  /** MEC-011 the board heads of the skin equipped now, when the player changed it after the bundle was put together. */
  loadHeads(): Promise<void>;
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

export function createRunAssets({ loadBundle, loadHeads, cover, waitMs, wait }: RunAssetsDeps): RunAssets {
  return {
    background() { void loadBundle(); },
    async prepare() {
      cover(true);
      await Promise.race([loadBundle().then(loadHeads), wait(waitMs)]);
      cover(false);
    },
  };
}
