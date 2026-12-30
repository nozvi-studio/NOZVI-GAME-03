// SKA-R15..R18 shared skin profile fixtures; each one passes its tier rules (SKA-R16).
import type { SkinTier } from '../../src/core/skinProfiles';
import type { EconomyConfig, SkinsConfig } from '../../src/meta';
import json from '../../config/balance.json';

const CLIPS = { idleMs: 3000, eatMs: 900, deadMs: 1400, pokeMs: 500, celebrateMs: 700, deniedMs: 500 };
const BODY = { body: '#FFD84A', bodyB: '#FFE07A', head: '#FFD84A', belly: '#FFF3C4', tip: '#FFF3C4', pattern: '#F2A91F', stripe: '#FFFFFF', outline: '#4A2E1B', outlineStorm: '#FFF3C4', wagFreq: 9.5, wagAmpFrac: 0.111, tipBelly: true };
export const COMMON_FIXTURE = { id: 'duck', tier: 'common', rig: { clips: CLIPS }, head: { kind: 'stills' }, body: BODY, halo: 'var(--d4-surface)', marking: 'none', fx: {}, sfx: {}, fidgets: 0 };
export const RARE_FIXTURE = { ...COMMON_FIXTURE, id: 'hamster', tier: 'rare', marking: 'spots', fx: { eat: 'star4', trail: 'crumb' }, fidgets: 1, rig: { clips: { ...CLIPS, fidget1Ms: 1500 } } };
export const EPIC_FIXTURE = {
  ...COMMON_FIXTURE, id: 'koi', tier: 'epic', marking: 'koiPatches',
  fx: { eat: 'star4', trail: 'ring', death: 'petal', eatPop: 'ring', unlock: 'petal' },
  tailTip: { sizeCells: 0.6, swayDeg: 8, swayHz: 1.2, flickDeg: 18, flickMs: 150, droopDeg: 35, droopMs: 300 },
  sfx: { eat: 'skinKoiEat', death: 'skinKoiDeath' }, fidgets: 2, rig: { clips: { ...CLIPS, fidget1Ms: 1500, fidget2Ms: 1800 } },
};
/** SKA-W1-R2 the raw skins.list entry of a balance JSON patch callback. */
export const entryOf = (j: any, id: string): any => j.skins.list.find((s: { id: string }) => s.id === id);

/** SKA-R15 a SkinsConfig in the given order; ids not named in tiers are common. */
export const skinsFixture = (
  order: readonly string[], tiers: Readonly<Record<string, SkinTier>> = {},
  prices: SkinsConfig['prices'] = { common: 300, rare: 800, epic: 2000 },
): SkinsConfig => ({ list: order.map(id => ({ id, tier: tiers[id] ?? 'common' })), prices });
/** The shipped numbers of economy v2 (config/balance.json economy). */
export const SHIPPED_ECONOMY: EconomyConfig = json.economy;
/** The shipped catalogue (config/balance.json skins) as a SkinsConfig. */
export const SHIPPED_SKINS: SkinsConfig = skinsFixture(['snake', 'ginger', 'pup', 'tuxedo', 'capy'], { capy: 'rare' });
