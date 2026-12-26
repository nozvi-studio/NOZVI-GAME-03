// ANIM-CAT-R4 the static board heads of a skin: a run shows them while, or when, the live rig is missing. Pure: no Phaser.
import type { ImageEntry, SvgEntry } from '../assets/manifest';
import { CAPY_SIZES, headKey, headSvg, skinExpressions, svgDataUrl } from './capyRig';
import { isStillsSkin, type SkinId } from './skins';
import { stillFallbackUrls, stillKey, stillUrls } from './skinStills';

/** ART-003 one drawing per expression; SKA-W1-R13 / R14 a stills skin has three pictures, each with its fallback files. */
export function boardHeads(skin: SkinId): (ImageEntry | SvgEntry)[] {
  if (isStillsSkin(skin)) {
    return stillUrls(skin).map(({ file, url }) => ({ kind: 'image', key: stillKey(skin, file), url, fallbacks: stillFallbackUrls(skin, file).slice(1), kb: 20 }));
  }
  return skinExpressions(skin).map(e =>
    ({ kind: 'svg', key: headKey(skin, e, 'board'), url: svgDataUrl(headSvg(skin, e)), width: CAPY_SIZES.board, height: CAPY_SIZES.board, kb: 2 }));
}
