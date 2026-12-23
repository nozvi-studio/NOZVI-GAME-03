// ASSET-R1 what each bundle holds. Pure: no Phaser. A file of the game is listed here once per bundle that needs it, always under one key.
import { BOARD_RIG_REGISTRY } from '../art/boardRigModel';
import { HAZARD_RIG_REGISTRY } from '../art/hazardRigModel';
import { SNAKE_BURST_KEY, SNAKE_BURST_URL, SNAKE_MANGO_KEY, SNAKE_MANGO_URL, skinRigEntry } from '../art/snakeRigModel';
import { CAPY_SIZES, headKey, headSvg, skinExpressions, svgDataUrl } from '../art/capyRig';
import { stillKey, stillUrls } from '../art/skinStills';
import { isStillsSkin } from '../art/skins';
import { BG_AQUA_MARSH_KEY, HUD_ICON_PX, ICON_TONES, hudIconKey, hudIconSvg, skillArtKey, type IconName } from '../hud/hudIcons';
import { REVEAL_RAY_TEXTURES } from '../marble/marbleAssets';
import type { AssetEntry, ImageEntry, RigEntry, SvgEntry } from './manifest';

export type BundleId = 'loading' | 'home' | 'run';

export const LOADING_BG = 'loading-bg';
export const LOADING_LOGO = 'loading-logo';
/** META-BG the live marsh behind every menu; its pictures are keyed `marsh-bg:<part>` (see bgLoop.ts).
 * `fx.json` is a copy of the skeleton's own `x-bgfx` block, so the 321 KB skeleton is not downloaded and parsed twice. */
export const MARSH_BG = { key: 'marsh-bg', skeleton: '/bg/marsh-loop/bg.json', atlas: '/bg/marsh-loop/bg.atlas', fx: '/bg/marsh-loop/fx.json' } as const;
/** LOGO-R4 the live Home logo. */
export const LOGO_RIG = { key: 'logo', skeleton: '/rigs/logo/logo.json', atlas: '/rigs/logo/logo.atlas' } as const;

/** Skin rigs weigh 384 to 1073 KB; the loading bar uses the middle one instead of a size per skin. */
const SKIN_RIG_KB = 777;

const image = (key: string, url: string, kb: number): ImageEntry => ({ kind: 'image', key, url, kb });
const rig = (r: { readonly key: string; readonly skeleton: string; readonly atlas: string }, kb: number): RigEntry =>
  ({ kind: 'rig', key: r.key, skeleton: r.skeleton, atlas: r.atlas, kb });

const mangoRig = rig(BOARD_RIG_REGISTRY.mango, 390);
const mangoProp = image(SNAKE_MANGO_KEY, SNAKE_MANGO_URL, 46);

function hudIcons(): SvgEntry[] {
  return (Object.keys(ICON_TONES) as IconName[]).flatMap(name => ICON_TONES[name].map(tone =>
    ({ kind: 'svg' as const, key: hudIconKey(name, tone), url: svgDataUrl(hudIconSvg(name, tone)), width: HUD_ICON_PX, height: HUD_ICON_PX, kb: 1 })));
}

function skinRig(skin: string): RigEntry[] {
  const entry = skinRigEntry(skin);
  return entry ? [rig(entry, SKIN_RIG_KB)] : [];
}

/** ANIM-CAT-R4 the static board heads: a run shows them while, or when, the rig is missing. */
function boardHeads(skin: string): (ImageEntry | SvgEntry)[] {
  if (isStillsSkin(skin)) return stillUrls(skin).map(({ file, url }) => image(stillKey(skin, file), url, 20));
  return skinExpressions(skin).map(e => ({ kind: 'svg' as const, key: headKey(skin, e, 'board'), url: svgDataUrl(headSvg(skin, e)), width: CAPY_SIZES.board, height: CAPY_SIZES.board, kb: 2 }));
}

export function bundles(equippedSkin: string): Record<BundleId, readonly AssetEntry[]> {
  return {
    loading: [image(LOADING_BG, 'loading/bg.webp', 36), image(LOADING_LOGO, 'ui/logo/logo.webp', 50), mangoProp, mangoRig],
    home: [
      rig(MARSH_BG, 507),
      { kind: 'json', key: `${MARSH_BG.key}:fx`, url: MARSH_BG.fx, kb: 9 },
      image(`${MARSH_BG.key}:bgTexture`, '/bg/marsh-loop/bg_clean.png', 133),
      image(`${MARSH_BG.key}:firefly`, '/bg/marsh-loop/firefly_glow.png', 2),
      image(`${MARSH_BG.key}:sparkle`, '/bg/marsh-loop/sparkle.png', 2),
      rig(LOGO_RIG, 870),
      ...skinRig(equippedSkin),
      mangoProp,
      image(SNAKE_BURST_KEY, SNAKE_BURST_URL, 45),
      ...REVEAL_RAY_TEXTURES.map(url => image(url, url, 150)), // META3-R47 the reveal's ray fans, drawn by the same scene
    ],
    run: [
      ...hudIcons(), // first: the HUD has no other picture for them (ASSET-R8)
      ...boardHeads(equippedSkin),
      mangoRig, rig(BOARD_RIG_REGISTRY.golden, 436), rig(BOARD_RIG_REGISTRY.orb, 357),
      rig(HAZARD_RIG_REGISTRY.rock, 621), rig(HAZARD_RIG_REGISTRY.fence, 524),
      image(BG_AQUA_MARSH_KEY, '/bg/aqua-marsh.webp', 21),
      ...(['slowmo', 'tailSnip', 'shield', 'mangoRain'] as const).map(id => image(skillArtKey(id), `/skills/${id}.webp`, 7)),
    ],
  };
}
