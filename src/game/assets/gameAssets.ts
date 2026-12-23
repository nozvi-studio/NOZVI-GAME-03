// The game's one asset store, kept in the Phaser registry. Boot installs it; everything else asks `gameAssets(scene)`.
import { bundles, type BundleId } from './bundles';
import { createAssetStore, type AssetStore } from './assetStore';
import { createPhaserAssets, type AssetScene } from './phaserAssets';
import { createUploadPacer } from './uploadPacer';

const REGISTRY_KEY = 'assets';
interface Registry { get(key: string): unknown; set(key: string, value: unknown): unknown }

/** `loaderScene` must live as long as the game: its loader runs every download. */
export function installGameAssets(registry: Registry, loaderScene: AssetScene, opts: { readonly equippedSkin: string; readonly webgl: boolean }): AssetStore<BundleId> {
  const pacer = createUploadPacer(fn => { requestAnimationFrame(fn); });
  const store = createAssetStore(bundles(opts.equippedSkin), createPhaserAssets(loaderScene, pacer, { webgl: opts.webgl }));
  registry.set(REGISTRY_KEY, store);
  return store;
}
