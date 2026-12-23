// MM-R30 marble art published under public/marble (copied from docs/design/marble-machine/v1, owner decisions D1/D2).
export const MARBLE_ASSETS = {
  frame: 'frame.png', frameShadow: 'frame-shadow.webp', backdrop: 'backdrop.png', push: 'push-ready.webp', pushPressed: 'push-pressed-ready.webp', pushDisabled: 'push-disabled.webp', // made from push.png / push-pressed.png by tools/art/stateImages.py
  peg: 'peg.png', pegLit: 'peg-lit.png', rail: 'rail.png',
  bumperMango: 'bumper-mango.png', bumperMangoHit: 'bumper-mango-hit.png',
  bumperCoconut: 'bumper-coconut.png', bumperCoconutHit: 'bumper-coconut-hit.png',
  capsule: 'capsule.png', marble: 'marble.png', star: 'star.png',
  plungerKnob: 'plunger-knob.png', plungerSpring: 'plunger-spring.png', plungerSpringCompressed: 'plunger-spring-compressed.png',
  coinBurst1: 'coin-burst-1.png', coinBurst2: 'coin-burst-2.png', coinBurst3: 'coin-burst-3.png',
  eggWhole: 'egg-whole.png', eggCrack1: 'egg-crack1.png', eggCrack2: 'egg-crack2.png', eggCrack3: 'egg-crack3.png', boom: 'boom.png', twinkle1: 'twinkle-1.png', eggTop: 'egg-top.png', eggBottom: 'egg-bottom.png',
  spark1: 'spark-1.png', spark2: 'spark-2.png', spark3: 'spark-3.png', spark4: 'spark-4.png', sparkle: 'sparkle.png',
  raysGold: 'rays-gold.png', raysBlue: 'rays-blue.png', raysPurple: 'rays-purple.png', shockwave: 'shockwave.png', ribbonRare: 'ribbon-rare.png', starParticle: 'star-particle.png', // MM-R58..R61 egg wow VFX
  chip1: 'chip-1.png', chip2: 'chip-2.png', chip3: 'chip-3.png', chip4: 'chip-4.png', confetti1: 'confetti-1.png', confetti2: 'confetti-2.png', confetti3: 'confetti-3.png', confetti4: 'confetti-4.png',
} as const;

export const marbleAsset = (name: keyof typeof MARBLE_ASSETS): string =>
  `${import.meta.env?.BASE_URL ?? '/'}marble/${MARBLE_ASSETS[name]}`;

/** META3-R47 the reveal's ray fans are also drawn on the canvas (revealBackdrop.ts); their texture key is the URL. */
export const REVEAL_RAY_TEXTURES: readonly string[] = [marbleAsset('raysBlue'), marbleAsset('raysGold'), marbleAsset('raysPurple')];

type MarbleArt = keyof typeof MARBLE_ASSETS;
/** ASSET-R11 what a bought skin's reveal shows on the page too (skinReveal.ts, eggFx.ts); its rays are REVEAL_RAY_TEXTURES. */
const REVEAL_ART: readonly MarbleArt[] = [
  'boom', 'shockwave', 'ribbonRare', 'starParticle', 'twinkle1', 'spark1', 'spark2', 'sparkle',
  'chip1', 'chip2', 'chip3', 'chip4', 'confetti1', 'confetti2', 'confetti3', 'confetti4',
];
export const REVEAL_PAGE_ART: readonly string[] = REVEAL_ART.map(marbleAsset);
/** ASSET-R11 everything else: the machine, the egg and the coins. */
export const MARBLE_ONLY_ART: readonly string[] = (Object.keys(MARBLE_ASSETS) as MarbleArt[]).map(marbleAsset)
  .filter(url => !REVEAL_PAGE_ART.includes(url) && !REVEAL_RAY_TEXTURES.includes(url));
