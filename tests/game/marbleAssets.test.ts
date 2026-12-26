// @vitest-environment node
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MARBLE_ASSETS, marbleAsset } from '../../src/game/marble/marbleAssets';

describe('MM-R30 marble assets', () => {
  it('MM-R30 every declared asset exists under public/marble', () => {
    for (const file of Object.values(MARBLE_ASSETS)) expect(existsSync(`public/marble/${file}`), file).toBe(true);
  });
  it('MM-R61 the egg wow VFX art is declared: rays per rarity, shockwave, RARE ribbon, chips, confetti and star particles', () => {
    for (const k of ['raysGold', 'raysBlue', 'raysPurple', 'shockwave', 'ribbonRare', 'starParticle', 'chip1', 'chip4', 'confetti1', 'confetti4'] as const) expect(MARBLE_ASSETS[k], k).toMatch(/\.webp$/);
  });
  it('MM-R30 marbleAsset prefixes the base url', () => {
    expect(marbleAsset('frame')).toMatch(/marble\/frame\.webp$/);
  });
});
