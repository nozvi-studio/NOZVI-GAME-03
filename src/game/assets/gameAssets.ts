// Puts the game's asset store together. Boot installs it once; whoever starts a run asks `runAssetsOf`.
import { bundles, type BundleId } from './bundles';
import { createAssetStore, type AssetStore } from './assetStore';
import { createPhaserAssets, type AssetScene } from './phaserAssets';
import { createRunAssets, type RunAssets } from './runAssets';
import { createUploadPacer } from './uploadPacer';

const RUN_ASSETS_KEY = 'runAssets';
interface Registry { get(key: string): unknown; set(key: string, value: unknown): unknown }

export interface GameAssetsOptions {
  readonly equippedSkin: string;
  readonly webgl: boolean;
  /** ASSET-R6 files on their way at the same time while the player watches. */
  readonly parallelVisible: number;
  /** ASSET-R8 longest wait of PLAY for the `run` bundle. */
  readonly runWaitMs: number;
  /** MEC-011 see RunAssetsDeps. */
  readonly loadHeads: () => Promise<void>;
}

/** `loaderScene` must live as long as the game: its loader runs every download. */
export function installGameAssets(registry: Registry, loaderScene: AssetScene, opts: GameAssetsOptions): { readonly store: AssetStore<BundleId>; readonly run: RunAssets } {
  const pacer = createUploadPacer(fn => { requestAnimationFrame(fn); });
  const loader = createPhaserAssets(loaderScene, pacer, { webgl: opts.webgl, parallelVisible: opts.parallelVisible });
  const store = createAssetStore(bundles(opts.equippedSkin), loader);
  const run = createRunAssets({
    loadBundle: () => store.ensure('run'), loadHeads: opts.loadHeads, cover: on => { loader.cover(on); },
    waitMs: opts.runWaitMs, wait: ms => new Promise(done => { setTimeout(done, ms); }),
  });
  registry.set(RUN_ASSETS_KEY, run);
  return { store, run };
}

/** Undefined before Boot installed the assets. */
export const runAssetsOf = (registry: Registry | undefined): RunAssets | undefined => registry?.get(RUN_ASSETS_KEY) as RunAssets | undefined;
