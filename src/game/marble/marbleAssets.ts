import { SKIN_TIERS, type SkinTier } from '../../meta';

// MM-R30 marble art published under public/marble (masters in assets/raw/png/marble, owner decisions D1/D2).
export const MARBLE_ASSETS = {
  frame: 'frame.webp', frameShadow: 'frame-shadow.webp', backdrop: 'backdrop.webp', push: 'push-ready.webp', pushPressed: 'push-pressed-ready.webp', pushDisabled: 'push-disabled.webp', // the push-* files are made by tools/art/stateImages.py
  peg: 'peg.webp', pegLit: 'peg-lit.webp', rail: 'rail.webp',
  bumperMango: 'bumper-mango.webp', bumperMangoHit: 'bumper-mango-hit.webp',
  bumperCoconut: 'bumper-coconut.webp', bumperCoconutHit: 'bumper-coconut-hit.webp',
  capsule: 'capsule.webp', marble: 'marble.webp', star: 'star.webp',
  plungerKnob: 'plunger-knob.webp', plungerSpring: 'plunger-spring.webp', plungerSpringCompressed: 'plunger-spring-compressed.webp',
  coinBurst1: 'coin-burst-1.webp', coinBurst2: 'coin-burst-2.webp', coinBurst3: 'coin-burst-3.webp',
  eggWhole: 'egg-whole.webp', eggCrack1: 'egg-crack1.webp', eggCrack2: 'egg-crack2.webp', eggCrack3: 'egg-crack3.webp', boom: 'boom.webp', twinkle1: 'twinkle-1.webp', eggTop: 'egg-top.webp', eggBottom: 'egg-bottom.webp',
  // ECO-R21, R22 the mystery egg promises no colour; the three others are the colours it can become
  eggMystery: 'egg-mystery.webp',
  eggCommonWhole: 'egg-common-whole.webp', eggCommonCrack1: 'egg-common-crack1.webp', eggCommonCrack2: 'egg-common-crack2.webp',
  eggCommonCrack3: 'egg-common-crack3.webp', eggCommonTop: 'egg-common-top.webp', eggCommonBottom: 'egg-common-bottom.webp',
  eggRareWhole: 'egg-rare-whole.webp', eggRareCrack1: 'egg-rare-crack1.webp', eggRareCrack2: 'egg-rare-crack2.webp',
  eggRareCrack3: 'egg-rare-crack3.webp', eggRareTop: 'egg-rare-top.webp', eggRareBottom: 'egg-rare-bottom.webp',
  eggEpicWhole: 'egg-epic-whole.webp', eggEpicCrack1: 'egg-epic-crack1.webp', eggEpicCrack2: 'egg-epic-crack2.webp',
  eggEpicCrack3: 'egg-epic-crack3.webp', eggEpicTop: 'egg-epic-top.webp', eggEpicBottom: 'egg-epic-bottom.webp',
  raysGreen: 'rays-green.webp',
  ribbonRareBlank: 'ribbon-rare-blank.webp', ribbonEpicBlank: 'ribbon-epic-blank.webp', // the name of the tier is written over the ribbon
  spark1: 'spark-1.webp', spark2: 'spark-2.webp', spark3: 'spark-3.webp', spark4: 'spark-4.webp', sparkle: 'sparkle.webp',
  raysGold: 'rays-gold.webp', raysBlue: 'rays-blue.webp', raysPurple: 'rays-purple.webp', shockwave: 'shockwave.webp', ribbonRare: 'ribbon-rare.webp', starParticle: 'star-particle.webp', // MM-R58..R61 egg wow VFX
  chip1: 'chip-1.webp', chip2: 'chip-2.webp', chip3: 'chip-3.webp', chip4: 'chip-4.webp', confetti1: 'confetti-1.webp', confetti2: 'confetti-2.webp', confetti3: 'confetti-3.webp', confetti4: 'confetti-4.webp',
} as const;

export const marbleAsset = (name: keyof typeof MARBLE_ASSETS): string =>
  `${import.meta.env?.BASE_URL ?? '/'}marble/${MARBLE_ASSETS[name]}`;

/** META3-R47 the reveal's ray fans are also drawn on the canvas (revealBackdrop.ts); their texture key is the URL. */
export const REVEAL_RAY_TEXTURES: readonly string[] = [
  marbleAsset('raysBlue'), marbleAsset('raysGreen'), marbleAsset('raysGold'), marbleAsset('raysPurple'),
];

export type MarbleArt = keyof typeof MARBLE_ASSETS;
const capital = <T extends string>(s: T): Capitalize<T> => (s.charAt(0).toUpperCase() + s.slice(1)) as Capitalize<T>;
export const EGG_PARTS = ['whole', 'crack1', 'crack2', 'crack3', 'top', 'bottom'] as const;
export type EggPart = (typeof EGG_PARTS)[number];
/** ECO-R22 the picture of an egg in the colour of its tier. */
export const eggArt = (tier: SkinTier, part: EggPart): MarbleArt => `egg${capital(tier)}${capital(part)}`;

/** ASSET-R11 what a reveal shows on the page too (skinReveal.ts, eggFx.ts); its rays are REVEAL_RAY_TEXTURES.
 * The eggs are here and not with the machine: the egg of the daily gift opens on Home (ECO-R17). */
const REVEAL_ART: readonly MarbleArt[] = [
  ...SKIN_TIERS.flatMap(tier => EGG_PARTS.map(part => eggArt(tier, part))),
  'boom', 'shockwave', 'ribbonRare', 'ribbonRareBlank', 'ribbonEpicBlank', 'starParticle', 'twinkle1', 'spark1', 'spark2', 'sparkle',
  'chip1', 'chip2', 'chip3', 'chip4', 'confetti1', 'confetti2', 'confetti3', 'confetti4',
];
export const REVEAL_PAGE_ART: readonly string[] = REVEAL_ART.map(marbleAsset);
/** ASSET-R11 everything else: the machine and the coins. */
export const MARBLE_ONLY_ART: readonly string[] = (Object.keys(MARBLE_ASSETS) as MarbleArt[]).map(marbleAsset)
  .filter(url => !REVEAL_PAGE_ART.includes(url) && !REVEAL_RAY_TEXTURES.includes(url));
