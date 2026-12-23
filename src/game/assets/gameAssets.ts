// Puts the game's asset store together. Boot installs it once; whoever starts a run asks `runAssetsOf`.
import { boardHeads } from '../art/boardHeads';
import { onActiveSkinChange } from '../art/skins';
import { bundles, type BundleId } from './bundles';
import { createAssetStore, type AssetStore } from './assetStore';
import { createPhaserAssets, type AssetScene } from './phaserAssets';
import { createMenuArt, type MenuArt } from './menuArt';
import { createRunAssets, type RunAssets } from './runAssets';
import { createUploadPacer } from './uploadPacer';

/** Phaser key of the scene whose loader the store uses (AssetLoaderScene). */
export const ASSET_LOADER_KEY = 'AssetLoader';
const RUN_ASSETS_KEY = 'runAssets';
const MENU_ART_KEY = 'menuArt';
interface Registry { get(key: string): unknown; set(key: string, value: unknown): unknown }

export interface GameAssetsOptions {
  readonly equippedSkin: string;
  readonly webgl: boolean;
  /** ASSET-R6 files on their way at the same time while the player watches. */
  readonly parallelVisible: number;
  /** ASSET-R8 longest wait of PLAY for the `run` bundle. */
  readonly runWaitMs: number;
}

/** `loaderScene` must live as long as the game. */
export function installGameAssets(registry: Registry, loaderScene: AssetScene, opts: GameAssetsOptions): { readonly store: AssetStore<BundleId>; readonly run: RunAssets; readonly menu: MenuArt } {
  const pacer = createUploadPacer(fn => { requestAnimationFrame(fn); });
  const loader = createPhaserAssets(loaderScene, pacer, { webgl: opts.webgl, parallelVisible: opts.parallelVisible });
  const store = createAssetStore(bundles(opts.equippedSkin), loader);
  const loadRun = (): Promise<unknown> => Promise.all([store.ensure('heads'), store.ensure('run')]);
  const menu = createMenuArt({ run: loadRun, reveal: () => store.ensure('reveal'), marble: () => store.ensure('marble') });
  const run = createRunAssets({
    load: loadRun, cover: on => { loader.cover(on); },
    waitMs: opts.runWaitMs, wait: ms => new Promise(done => { setTimeout(done, ms); }),
  });
  // MEC-011 a new skin brings its heads while the player is still in the menu.
  onActiveSkinChange(skin => { store.define('heads', boardHeads(skin)); void store.ensure('heads'); });
  registry.set(RUN_ASSETS_KEY, run);
  registry.set(MENU_ART_KEY, menu);
  return { store, run, menu };
}

/** Undefined before Boot installed the assets. */
export const runAssetsOf = (registry: Registry | undefined): RunAssets | undefined => registry?.get(RUN_ASSETS_KEY) as RunAssets | undefined;
export const menuArtOf = (registry: Registry | undefined): MenuArt | undefined => registry?.get(MENU_ART_KEY) as MenuArt | undefined;
