import type Phaser from 'phaser';
import { BODY_POSES, CAPY_BODY_SIZE, CAPY_SIZES, bodyKey, bodySvg, headKey, headSvg, skinExpressions, svgDataUrl, type CapySize } from './capyRig';
import { isStillsSkin, type SkinId } from './skins';
import { stillFallbackUrls, stillKey, stillUrls } from './skinStills';

// SKA-W1-R13 / R14 stills skins load webp images; a failed file is re-queued with the next fallback URL (still-idle, then portrait.webp), no console error.
function preloadStills(load: Phaser.Loader.LoaderPlugin, skin: SkinId): void {
  const pending = new Map<string, string[]>();
  for (const { file } of stillUrls(skin)) {
    const chain = [...stillFallbackUrls(skin, file)], key = stillKey(skin, file);
    load.image(key, chain[0]!);
    pending.set(key, chain.slice(1));
  }
  const onError = (file: { key: string }): void => {
    const next = pending.get(file.key)?.shift();
    if (next !== undefined) load.image(file.key, next);
  };
  load.on('loaderror', onError);
  load.once('complete', () => { load.off('loaderror', onError); });
}

function preloadHeads(load: Phaser.Loader.LoaderPlugin, skin: SkinId, size: CapySize): void {
  for (const e of skinExpressions(skin)) load.svg(headKey(skin, e, size), svgDataUrl(headSvg(skin, e)), { width: CAPY_SIZES[size], height: CAPY_SIZES[size] });
}

// ART-003 rasterise every expression of the given skins at board size.
export function preloadSkins(load: Phaser.Loader.LoaderPlugin, skins: readonly SkinId[]): void {
  for (const skin of skins) {
    if (isStillsSkin(skin)) preloadStills(load, skin);
    else preloadHeads(load, skin, 'board');
  }
}

/** ASSET-R12 large heads and body poses: only the debug art preview draws them (menus use heroSvg in the DOM). */
export function preloadPreviewArt(load: Phaser.Loader.LoaderPlugin, skins: readonly SkinId[]): void {
  for (const skin of skins) {
    if (isStillsSkin(skin)) continue;
    preloadHeads(load, skin, 'large');
    for (const p of BODY_POSES)
      load.svg(bodyKey(skin, p), svgDataUrl(bodySvg(skin, p)), { width: CAPY_BODY_SIZE.w, height: CAPY_BODY_SIZE.h });
  }
}

// MEC-011 load the board heads of skins that are not in the texture manager yet (Characters screen, equipped skin at boot).
export function ensureSkinTextures(scene: Phaser.Scene, skins: readonly SkinId[], done: () => void): void {
  const missing = skins.filter(s => skinExpressions(s).some(e => !scene.textures.exists(headKey(s, e, 'board'))));
  if (missing.length === 0) { done(); return; }
  preloadSkins(scene.load, missing);
  scene.load.once('complete', done);
  scene.load.start();
}
