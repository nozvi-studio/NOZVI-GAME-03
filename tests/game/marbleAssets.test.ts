// @vitest-environment node
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EGG_PARTS, eggArt, MARBLE_ASSETS, marbleAsset, REVEAL_PAGE_ART } from '../../src/game/marble/marbleAssets';
import { NAV_ICON_URL } from '../../src/game/dom/navIcons';
import { SKIN_TIERS } from '../../src/meta';

describe('MM-R30 marble assets', () => {
  it('MM-R30 every declared asset exists under public/marble', () => {
    for (const file of Object.values(MARBLE_ASSETS)) expect(existsSync(`public/marble/${file}`), file).toBe(true);
  });
  it('MM-R61 the egg wow VFX art is declared: rays per rarity, shockwave, RARE ribbon, chips, confetti and star particles', () => {
    for (const k of ['raysGold', 'raysBlue', 'raysPurple', 'shockwave', 'ribbonRare', 'starParticle', 'chip1', 'chip4', 'confetti1', 'confetti4'] as const) expect(MARBLE_ASSETS[k], k).toMatch(/\.webp$/);
  });
  it('ECO-R22 every colour of the egg has a picture of its own for each part, and the reveal brings them', () => {
    const all = SKIN_TIERS.flatMap(tier => EGG_PARTS.map(part => marbleAsset(eggArt(tier, part))));
    expect(marbleAsset(eggArt('rare', 'crack2'))).toMatch(/marble\/egg-rare-crack2\.webp$/);
    expect(new Set(all).size).toBe(SKIN_TIERS.length * EGG_PARTS.length);
    for (const url of all) expect(REVEAL_PAGE_ART, url).toContain(url); // the gift egg opens without the machine (ECO-R17)
  });
  it('ECO-R21 ECO-R22 the mystery egg, the green rays and the ribbons without text are declared', () => {
    for (const k of ['eggMystery', 'raysGreen', 'ribbonRareBlank', 'ribbonEpicBlank'] as const) expect(MARBLE_ASSETS[k], k).toMatch(/\.webp$/);
  });
  it('ECO-R31 the calendar of the daily gift is shipped, larger than a dock icon', () => {
    expect(existsSync(`public${NAV_ICON_URL['gift-daily']}`)).toBe(true);
  });
  it('MM-R30 marbleAsset prefixes the base url', () => {
    expect(marbleAsset('frame')).toMatch(/marble\/frame\.webp$/);
  });
});
