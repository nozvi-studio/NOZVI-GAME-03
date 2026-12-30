// @vitest-environment node
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BREAK_ART, EGG_PARTS, eggArt, MARBLE_ASSETS, marbleAsset, REVEAL_PAGE_ART } from '../../src/game/marble/marbleAssets';
import { NAV_ICON_URL } from '../../src/game/dom/navIcons';
import { SKIN_TIERS } from '../../src/meta';

describe('MM-R30 marble assets', () => {
  it('MM-R30 every declared asset exists under public/marble', () => {
    for (const file of Object.values(MARBLE_ASSETS)) expect(existsSync(`public/marble/${file}`), file).toBe(true);
  });
  it('MM-R61 the egg wow VFX art is declared: rays per tier and without a colour, shockwave', () => {
    for (const k of ['raysGold', 'raysGreen', 'raysPurple', 'raysWhite', 'shockwave'] as const) expect(MARBLE_ASSETS[k], k).toMatch(/\.webp$/);
  });
  it('ECO-R22 every colour of the egg has a picture of its own for each part, and the reveal brings them', () => {
    const all = SKIN_TIERS.flatMap(tier => EGG_PARTS.map(part => marbleAsset(eggArt(tier, part))));
    expect(marbleAsset(eggArt('rare', 'crack2'))).toMatch(/marble\/egg-rare-crack2\.webp$/);
    expect(new Set(all).size).toBe(SKIN_TIERS.length * EGG_PARTS.length);
    for (const url of all) expect(REVEAL_PAGE_ART, url).toContain(url); // the gift egg opens without the machine (ECO-R17)
  });
  it('ECO-R22 every colour has its own chips, confetti and star, and the reveal brings them', () => {
    const all = SKIN_TIERS.flatMap(tier => Object.values(BREAK_ART[tier]).flat().map(marbleAsset));
    expect(new Set(all).size).toBe(all.length);
    for (const url of all) expect(REVEAL_PAGE_ART, url).toContain(url);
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
