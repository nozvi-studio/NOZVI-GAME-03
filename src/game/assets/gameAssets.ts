// Puts the game's one asset store together. Boot calls it once.
import { bundles, type BundleId } from './bundles';
import { createAssetStore, type AssetStore } from './assetStore';
import { createPhaserAssets, type AssetScene } from './phaserAssets';
import { createUploadPacer } from './uploadPacer';

/** `loaderScene` must live as long as the game: its loader runs every download. */
export function installGameAssets(loaderScene: AssetScene, opts: { readonly equippedSkin: string; readonly webgl: boolean }): AssetStore<BundleId> {
  const pacer = createUploadPacer(fn => { requestAnimationFrame(fn); });
  return createAssetStore(bundles(opts.equippedSkin), createPhaserAssets(loaderScene, pacer, { webgl: opts.webgl }));
}
