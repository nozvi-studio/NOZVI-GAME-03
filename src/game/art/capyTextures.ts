import type Phaser from 'phaser';
import { BODY_POSES, CAPY_BODY_SIZE, CAPY_SIZES, bodyKey, bodySvg, headKey, headSvg, skinExpressions, svgDataUrl, type CapySize } from './capyRig';
import { isStillsSkin, type SkinId } from './skins';
import { x } from '../lab/x';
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

// ART-003 rasterise every expression (board + large) and body pose of the given skins at load time.
export function preloadSkins(load: Phaser.Loader.LoaderPlugin, skins: readonly SkinId[]): void {
  for (const skin of skins) {
    if (isStillsSkin(skin)) { preloadStills(load, skin); continue; } // SKA-W1-R13 no body-pose textures: the DOM hero (heroSvg) draws jelly body + still head
    for (const e of skinExpressions(skin)) for (const size of (x('trim') ? ['board'] : Object.keys(CAPY_SIZES)) as CapySize[])
      load.svg(headKey(skin, e, size), svgDataUrl(headSvg(skin, e)), { width: CAPY_SIZES[size], height: CAPY_SIZES[size] });
    if (!x('trim')) for (const p of BODY_POSES)
      load.svg(bodyKey(skin, p), svgDataUrl(bodySvg(skin, p)), { width: CAPY_BODY_SIZE.w, height: CAPY_BODY_SIZE.h });
  }
}

// MEC-011 load the head and body textures of skins that are not in the texture manager yet (Characters screen, equipped skin at boot).
export function ensureSkinTextures(scene: Phaser.Scene, skins: readonly SkinId[], done: () => void): void {
  const missing = skins.filter(s => !scene.textures.exists(headKey(s, 'idle', 'board')));
  if (missing.length === 0) { done(); return; }
  preloadSkins(scene.load, missing);
  scene.load.once('complete', done);
  scene.load.start();
}
