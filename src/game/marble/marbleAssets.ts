// MM-R30 marble art published under public/marble (copied from docs/design/marble-machine/v1, owner decisions D1/D2).
export const MARBLE_ASSETS = {
  frame: 'frame.png', backdrop: 'backdrop.png', push: 'push.png', pushPressed: 'push-pressed.png',
  peg: 'peg.png', pegLit: 'peg-lit.png', rail: 'rail.png',
  bumperMango: 'bumper-mango.png', bumperMangoHit: 'bumper-mango-hit.png',
  bumperCoconut: 'bumper-coconut.png', bumperCoconutHit: 'bumper-coconut-hit.png',
  capsule: 'capsule.png', marble: 'marble.png', star: 'star.png',
  plungerKnob: 'plunger-knob.png', plungerSpring: 'plunger-spring.png', plungerSpringCompressed: 'plunger-spring-compressed.png',
  coinBurst1: 'coin-burst-1.png', coinBurst2: 'coin-burst-2.png', coinBurst3: 'coin-burst-3.png',
  eggWhole: 'egg-whole.png', eggCrack1: 'egg-crack1.png', eggCrack2: 'egg-crack2.png', eggCrack3: 'egg-crack3.png', boom: 'boom.png', twinkle1: 'twinkle-1.png', twinkle2: 'twinkle-2.png', eggTop: 'egg-top.png', eggBottom: 'egg-bottom.png', halo: 'halo.png',
  spark1: 'spark-1.png', spark2: 'spark-2.png', spark3: 'spark-3.png', spark4: 'spark-4.png', sparkle: 'sparkle.png',
} as const;

export const marbleAsset = (name: keyof typeof MARBLE_ASSETS): string =>
  `${import.meta.env?.BASE_URL ?? '/'}marble/${MARBLE_ASSETS[name]}`;

let preloaded = false;
// MM-R3 warm the browser cache once so the big frame / backdrop do not pop in on the first open.
export function preloadMarbleAssets(): void {
  if (preloaded) return;
  preloaded = true;
  try {
    for (const name of Object.keys(MARBLE_ASSETS) as (keyof typeof MARBLE_ASSETS)[]) new Image().src = marbleAsset(name);
  } catch { /* preload is best effort */ }
}
