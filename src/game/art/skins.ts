// ART-003 skin layer: ids and palettes. A skin changes shapes and colours, never the ART-001 anchors. Pure, no Phaser.
import balanceJson from '../../../config/balance.json';
import { parseSkinList, type SkinMarking, type SkinProfile } from '../../core';
export type { SkinMarking } from '../../core';

// SKA-R15 the skin list is data: ids, tiers and profiles come from config/balance.json skins.list (validated at import).
export const SKIN_PROFILES: readonly SkinProfile[] = parseSkinList(balanceJson.skins.list, 'skins.list');
export const SKIN_IDS: readonly string[] = SKIN_PROFILES.map(p => p.id);
/** SKA-R15 a skin id is any id listed in skins.list (no hardcoded union). */
export type SkinId = string;
/** ART-003 / MEC-011-R5 the default skin; every lookup falls back to it. */
const FALLBACK_SKIN: SkinId = 'snake';
export const isSkinId = (id: string): boolean => SKIN_IDS.includes(id);
const PROFILE_BY_ID = new Map(SKIN_PROFILES.map(p => [p.id, p]));
/** SKA-R15 the profile of a listed skin; unknown ids get the default skin's profile. */
export const skinProfile = (id: SkinId): SkinProfile => PROFILE_BY_ID.get(id) ?? PROFILE_BY_ID.get(FALLBACK_SKIN)!;

export interface SkinPalette {
  outline: string; faceTop: string; faceBottom: string; ears: string; muzzle: string;
  pupil: string; nose: string; blush: string; highlight: string; tongue: string;
  // D4-P2-R1 flat cel shading
  crown: string;
  shade: string;
  innerEar: string;
  leaf: string | null;
  leafVein: string | null;
  stroke: number; innerStroke: number; featureStroke: number;
}

export const SKIN_PALETTES: Readonly<Record<string, SkinPalette>> = {
  capy: {
    outline: '#7A4A26', faceTop: '#D9AE80', faceBottom: '#C79A6B', ears: '#B8895C', muzzle: '#E8CBA8',
    pupil: '#17261B', nose: '#6B3E20', blush: '#FF8FA3', highlight: '#FFFFFF', tongue: '#E5484D',
    crown: '#E8C59E', shade: '#C59565', innerEar: '#EBC2A4', leaf: '#58CC02', leafVein: '#46A302',
    stroke: 2, innerStroke: 1.2, featureStroke: 1.4,
  },
  // Blue family of the light-mode snake (render/palette.ts body 0x2b3a8f = the outline so the head edge merges into the
  // body, belly 0x5468d4 = lower face); the face stays light enough for the dark pupils. "ears" is the limb colour.
  snake: {
    outline: '#2B3A8F', faceTop: '#7F95F0', faceBottom: '#5468D4', ears: '#5468D4', muzzle: '#C3CEFA',
    pupil: '#17261B', nose: '#2B3A8F', blush: '#FF8FA3', highlight: '#FFFFFF', tongue: '#E5484D',
    crown: '#A6B6F7', shade: '#637BE0', innerEar: '#A6B6F7', leaf: null, leafVein: null,
    stroke: 2, innerStroke: 1.2, featureStroke: 1.4,
  },
  ginger: {
    outline: '#A3541C', faceTop: '#FFB866', faceBottom: '#F6A04D', ears: '#F6A04D', muzzle: '#FFF4E3',
    pupil: '#17261B', nose: '#A3541C', blush: '#FF8FA3', highlight: '#FFFFFF', tongue: '#E5484D',
    crown: '#FFD094', shade: '#ED9842', innerEar: '#FFD4DD', leaf: null, leafVein: null,
    stroke: 2, innerStroke: 1.2, featureStroke: 1.4,
  },
  pup: {
    outline: '#8A5A30', faceTop: '#F4D9AE', faceBottom: '#E9C48F', ears: '#A86D3E', muzzle: '#FFF7EA',
    pupil: '#17261B', nose: '#5C3A1E', blush: '#FF8FA3', highlight: '#FFFFFF', tongue: '#E5484D',
    crown: '#FBE8C8', shade: '#E2BC84', innerEar: '#C98E5C', leaf: null, leafVein: null,
    stroke: 2, innerStroke: 1.2, featureStroke: 1.4,
  },
  tuxedo: {
    outline: '#2E3448', faceTop: '#59627A', faceBottom: '#454D63', ears: '#454D63', muzzle: '#FFFFFF',
    pupil: '#0E1118', nose: '#2E3448', blush: '#FF8FA3', highlight: '#FFFFFF', tongue: '#E5484D',
    crown: '#747E99', shade: '#485068', innerEar: '#FFC9D4', leaf: null, leafVein: null,
    stroke: 2, innerStroke: 1.2, featureStroke: 1.4,
  },
};
/** SKA-R15 head palette lookup by id (art data stays in code, keyed by id). */
export const skinPalette = (id: SkinId): SkinPalette =>
  Object.hasOwn(SKIN_PALETTES, id) ? SKIN_PALETTES[id]! : SKIN_PALETTES[FALLBACK_SKIN]!;

export interface SkinBodySpec {
  body: string;
  bodyB: string;
  head: string;
  belly: string;
  tip: string;
  pattern: string;
  stripe: string;
  outline: string;
  outlineStorm: string;
  marking: SkinMarking;
  wagFreq: number;
  wagAmpFrac: number;
  rare: boolean;
  tipBelly: boolean;
}

/** BODY-JELLY-R2 body art per skin; marking and the rare flag come from the skins.list profile (SKA-R15). */
export type SkinBodyArt = Omit<SkinBodySpec, 'marking' | 'rare'>;

// MEC-011-R4 / BODY-JELLY-R2 in-run D3 jelly body colours and per-skin traits (from jelly-d3-all-skins.html).
export const SKIN_BODY: Readonly<Record<string, SkinBodyArt>> = {
  snake: {
    body: '#5468D4', bodyB: '#6378E6', head: '#7F95F0', belly: '#A6B6F7', tip: '#C3CEFA',
    pattern: '#3446A8', stripe: '#FFFFFF', outline: '#2B3A8F', outlineStorm: '#C3CEFA',
    wagFreq: 9.5, wagAmpFrac: 0.111, tipBelly: true,
  },
  ginger: {
    body: '#F6A04D', bodyB: '#F8AB5E', head: '#FFB866', belly: '#FFE2BF', tip: '#FFF4E3',
    pattern: '#C46818', stripe: '#FFFFFF', outline: '#7A3E12', outlineStorm: '#FFE2BF',
    wagFreq: 9.5, wagAmpFrac: 0.111, tipBelly: true,
  },
  pup: {
    body: '#E9C48F', bodyB: '#F0CFA0', head: '#F4D9AE', belly: '#FFF3DC', tip: '#A86D3E',
    pattern: '#A86D3E', stripe: '#FFFFFF', outline: '#6B4423', outlineStorm: '#FFF3DC',
    wagFreq: 14.5, wagAmpFrac: 0.139, tipBelly: true,
  },
  tuxedo: {
    body: '#4A5266', bodyB: '#535C73', head: '#59627A', belly: '#8B95AE', tip: '#FFFFFF',
    pattern: '#2F3647', stripe: '#FFFFFF', outline: '#1B1F2A', outlineStorm: '#E8ECF5',
    wagFreq: 9.5, wagAmpFrac: 0.111, tipBelly: false,
  },
  capy: {
    body: '#C79A6B', bodyB: '#D4A879', head: '#D9AE80', belly: '#F1DCC0', tip: '#F1DCC0',
    pattern: '#FFE66D', stripe: '#FFFFFF', outline: '#4A2E1B', outlineStorm: '#F1DCC0',
    wagFreq: 7.0, wagAmpFrac: 0.111, tipBelly: true,
  },
};

// SKA-R15 merged body spec per listed skin, built once (drawn every frame: no allocation per call).
const BODY_BY_ID = new Map<SkinId, SkinBodySpec>(SKIN_PROFILES.map(p => [p.id, {
  ...(Object.hasOwn(SKIN_BODY, p.id) ? SKIN_BODY[p.id]! : SKIN_BODY[FALLBACK_SKIN]!), marking: p.marking, rare: p.tier !== 'common',
}]));
/** SKA-R15 body spec lookup by id: art colours + profile marking / rare flag; unknown ids fall back to snake. */
export const skinBody = (id: SkinId): SkinBodySpec => BODY_BY_ID.get(id) ?? BODY_BY_ID.get(FALLBACK_SKIN)!;

// MEC-011-R25 / SKA-R15 presentation effect flags derive from the profile fx (Common skins have none).
const EFFECTS_BY_ID = new Map(SKIN_PROFILES.map(p => [p.id, { eat: p.fx.eat !== undefined, trail: p.fx.trail !== undefined }]));
export const skinEffects = (id: SkinId): { eat: boolean; trail: boolean } => EFFECTS_BY_ID.get(id) ?? EFFECTS_BY_ID.get(FALLBACK_SKIN)!;

let current: SkinId = FALLBACK_SKIN;
// ART-003 the one place that says which skin is drawn; set from the save at boot and when the player equips (MEC-011-R9).
export const activeSkin = (): SkinId => current;
const activeListeners = new Set<(id: SkinId) => void>();
/** SKA-R12 the rig loader re-pins on every equip: listeners hear each setActiveSkin (boot load and equip). Returns unsubscribe. */
export function onActiveSkinChange(fn: (id: SkinId) => void): () => void {
  activeListeners.add(fn);
  return () => { activeListeners.delete(fn); };
}
export function setActiveSkin(id: string): void {
  current = isSkinId(id) ? id : FALLBACK_SKIN;
  for (const fn of [...activeListeners]) fn(current);
}
