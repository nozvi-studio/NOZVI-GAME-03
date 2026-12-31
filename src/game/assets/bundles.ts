// ASSET-R1 what each bundle holds. Pure: no Phaser. A file of the game is listed here once per bundle that needs it, always under one key.
import { BOARD_ART } from '../art/boardArt/frames';
import { BOARD_RIG_REGISTRY } from '../art/boardRigModel';
import { HAZARD_RIG_REGISTRY } from '../art/hazardRigModel';
import { SNAKE_BURST_KEY, SNAKE_BURST_URL, SNAKE_MANGO_KEY, SNAKE_MANGO_URL, skinRigEntry } from '../art/snakeRigModel';
import { boardHeads } from '../art/boardHeads';
import { SHARD_FRAME_URL } from '../art/shardFrames';
import { svgDataUrl } from '../art/capyRig';
import { BG_AQUA_MARSH_KEY, HUD_ICON_PX, ICON_TONES, hudIconKey, hudIconSvg, runBackdropKey, SWIPE_HAND_KEY, type IconName } from '../hud/hudIcons';
import { HUD_PART, HUD_PART_SCALE, hudPartKey, hudPartSvg, type HudPart } from '../hud/hudArt';
import { SKILL_PARTS, skillPartKey, skillPartUrl, type SkillPart } from '../hud/skillArt';
import { skinAssetUrl } from '../art/skinAssets';
import { BREAK_ART, EGG_PARTS, eggArt, MARBLE_ONLY_ART, marbleAsset, REVEAL_PAGE_ART, REVEAL_RAY_TEXTURES } from '../marble/marbleAssets';
import { INTRO_ART } from './introArt';
import type { AssetEntry, ImageEntry, PageEntry, RigEntry, SvgEntry } from './manifest';

/** `heads` follows the equipped skin (gameAssets.ts); a run needs `heads` and `run`. `reveal` and `marble` come after them (menuArt.ts).
 * `onboarding` is for a new player only (ONB-R26). */
export type BundleId = 'loading' | 'home' | 'heads' | 'run' | 'reveal' | 'marble' | 'onboarding';

export const LOADING_BG = 'loading-bg';
export const LOADING_LOGO = 'loading-logo';
/** META-BG the live marsh behind every menu; its pictures are keyed `marsh-bg:<part>` (see bgLoop.ts).
 * `fx.json` is a copy of the skeleton's own `x-bgfx` block, so the 321 KB skeleton is not downloaded and parsed twice. */
export const MARSH_BG = { key: 'marsh-bg', skeleton: '/bg/marsh-loop/bg.json', atlas: '/bg/marsh-loop/bg.atlas', fx: '/bg/marsh-loop/fx.json' } as const;
/** LOGO-R4 the live Home logo. */
export const LOGO_RIG = { key: 'logo', skeleton: '/rigs/logo/logo.json', atlas: '/rigs/logo/logo.atlas' } as const;

/** Skin rigs weigh 249 to 708 KB; the loading bar uses the middle one instead of a size per skin. */
const SKIN_RIG_KB = 464;

const image = (key: string, url: string, kb: number): ImageEntry => ({ kind: 'image', key, url, kb });
const rig = (r: { readonly key: string; readonly skeleton: string; readonly atlas: string }, kb: number): RigEntry =>
  ({ kind: 'rig', key: r.key, skeleton: r.skeleton, atlas: r.atlas, kb });

/** No loading bar covers these, so they carry no weight. */
const page = (url: string): PageEntry => ({ kind: 'page', key: url, url, kb: 0 });

/** RUN-LOOK-R2 biome and KB of the backdrops; biome 1 shares the marsh picture of the page. */
const RUN_BACKDROPS = [[2, 14], [3, 17], [4, 16], [5, 14], [6, 16]] as const;

const rayTexture = (url: string): ImageEntry => image(url, url, 54);
const mangoRig = rig(BOARD_RIG_REGISTRY.mango, 187);
const mangoProp = image(SNAKE_MANGO_KEY, SNAKE_MANGO_URL, 9);
const burstProp = image(SNAKE_BURST_KEY, SNAKE_BURST_URL, 13);
const marshPicture = image(BG_AQUA_MARSH_KEY, '/bg/aqua-marsh.webp', 21);

/** ONB-R5 ONB-R6 the intro and a common egg's reveal. A file that another bundle makes a texture is the same entry here:
 * the store knows a file by its key, so a page entry would keep the texture from ever being loaded. */
function onboardingArt(): AssetEntry[] {
  const weighed = (url: string, kb: number): PageEntry => ({ ...page(url), kb });
  const egg = (part: (typeof EGG_PARTS)[number], kb: number): PageEntry => weighed(marbleAsset(eggArt('common', part)), kb);
  const { boom, chips, confetti, stars } = BREAK_ART.common;
  const small = [...chips, ...confetti, ...stars, 'twinkleWhite', 'sparkle'] as const;
  return [
    marshPicture, mangoProp, burstProp,
    weighed(INTRO_ART.fence, 27), weighed(INTRO_ART.rock, 53),
    egg('whole', 33), egg('crack1', 34), egg('crack2', 39), egg('crack3', 46), egg('top', 18), egg('bottom', 33),
    weighed(marbleAsset(boom), 49), weighed(marbleAsset('shockwave'), 20), rayTexture(marbleAsset('raysGreen')),
    ...small.map(name => weighed(marbleAsset(name), name === 'twinkleWhite' || name.startsWith('chip') ? 3 : name === 'sparkle' ? 1 : 2)),
    weighed(skinAssetUrl('snake', 'portrait'), 29),
  ];
}

function hudIcons(): SvgEntry[] {
  return (Object.keys(ICON_TONES) as IconName[]).flatMap(name => ICON_TONES[name].map(tone =>
    ({ kind: 'svg' as const, key: hudIconKey(name, tone), url: svgDataUrl(hudIconSvg(name, tone)), width: HUD_ICON_PX, height: HUD_ICON_PX, kb: 1 })));
}

function hudParts(): SvgEntry[] {
  return (Object.keys(HUD_PART) as HudPart[]).map(p => ({ kind: 'svg', key: hudPartKey(p), url: svgDataUrl(hudPartSvg(p)),
    width: HUD_PART[p].w * HUD_PART_SCALE, height: HUD_PART[p].h * HUD_PART_SCALE, kb: 1 }));
}

function skillParts(): ImageEntry[] {
  return (Object.keys(SKILL_PARTS) as SkillPart[]).flatMap(p => [false, true].map(off =>
    image(skillPartKey(p, off), skillPartUrl(p, off), off ? SKILL_PARTS[p].kbOff : SKILL_PARTS[p].kb)));
}

function skinRig(skin: string): RigEntry[] {
  const entry = skinRigEntry(skin);
  return entry ? [rig(entry, SKIN_RIG_KB)] : [];
}

export function bundles(equippedSkin: string): Record<BundleId, readonly AssetEntry[]> {
  return {
    loading: [image(LOADING_BG, 'loading/bg.webp', 36), image(LOADING_LOGO, 'ui/logo/logo.webp', 50), mangoProp, mangoRig],
    home: [
      rig(MARSH_BG, 362),
      { kind: 'json', key: `${MARSH_BG.key}:fx`, url: MARSH_BG.fx, kb: 9 },
      image(`${MARSH_BG.key}:bgTexture`, '/bg/marsh-loop/bg_clean.webp', 8),
      image(`${MARSH_BG.key}:firefly`, '/bg/marsh-loop/firefly_glow.webp', 2),
      image(`${MARSH_BG.key}:sparkle`, '/bg/marsh-loop/sparkle.webp', 1),
      rig(LOGO_RIG, 478),
      ...skinRig(equippedSkin),
      mangoProp,
      burstProp,
    ],
    heads: boardHeads(equippedSkin),
    run: [
      ...hudIcons(), ...hudParts(),
      mangoRig, rig(BOARD_RIG_REGISTRY.golden, 201), rig(BOARD_RIG_REGISTRY.orb, 187),
      rig(HAZARD_RIG_REGISTRY.rock, 522), rig(HAZARD_RIG_REGISTRY.fence, 492),
      image(BOARD_ART.key, BOARD_ART.url, BOARD_ART.kb), // BOARD-ART-R10
      { kind: 'json', key: BOARD_ART.frames.key, url: BOARD_ART.frames.url, kb: 1 },
      marshPicture,
      ...RUN_BACKDROPS.map(([biome, kb]) => image(runBackdropKey(biome), `/bg/run/biome${biome}.webp`, kb)),
      ...skillParts(),
      image(SWIPE_HAND_KEY, '/ui/swipe-hand.webp', 9),
    ],
    // ASSET-R11 the ray fans are also drawn on the canvas (META3-R47); the rest is page art, the frames of the shards too (ECO-R23).
    reveal: [...REVEAL_RAY_TEXTURES.map(rayTexture), ...[...REVEAL_PAGE_ART, ...Object.values(SHARD_FRAME_URL)].map(page)],
    marble: MARBLE_ONLY_ART.map(page),
    onboarding: onboardingArt(),
  };
}
