// Pure HUD text decisions (no Phaser).
type T = (k: string, v?: Record<string, string | number>) => string;

/** P3b2-R6 HUD header "Level N", star only while the level is a challenge (MEC-003 §8). */
export function levelTitle(s: { level: number; challenge: boolean }, t: T): string {
  // I18N-R2 Challenge titles are complete templates rather than joined translated fragments.
  return t(s.challenge ? 'hud.levelChallenge' : 'hud.levelTitle', { n: s.level });
}

/** P3b2-R6 biome name (1..6), same strings as the biome banner. */
export const biomeName = (biome: number, t: T): string => t(`banner.biome.${biome}`);
