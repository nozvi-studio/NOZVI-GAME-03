// ART-003 skin layer: ids and palettes. A skin changes shapes and colours, never the ART-001 anchors. Pure, no Phaser.
import balanceJson from '../../../config/balance.json';
import { parseSkinList, type SkinBodyArt as SkinBodyArtData, type SkinEntry, type SkinFxSpec, type SkinHeadPalette, type SkinMarking } from '../../core';
export type { SkinMarking } from '../../core';

// SKA-R15 the skin list is data: ids, tiers and profiles come from config/balance.json skins.list (validated at import).
export const SKIN_PROFILES: readonly SkinEntry[] = parseSkinList(balanceJson.skins.list, 'skins.list');
export const SKIN_IDS: readonly string[] = SKIN_PROFILES.map(p => p.id);
/** SKA-R15 a skin id is any id listed in skins.list (no hardcoded union). */
export type SkinId = string;
/** ART-003 / MEC-011-R5 the default skin; every lookup falls back to it. */
const FALLBACK_SKIN: SkinId = 'snake';
export const isSkinId = (id: string): boolean => SKIN_IDS.includes(id);
const PROFILE_BY_ID = new Map(SKIN_PROFILES.map(p => [p.id, p]));
/** SKA-R15 the profile of a listed skin; unknown ids get the default skin's profile. */
export const skinProfile = (id: SkinId): SkinEntry => PROFILE_BY_ID.get(id) ?? PROFILE_BY_ID.get(FALLBACK_SKIN)!;

/** SKA-W1-R13 true when the skin's static head is rig-render stills (head.kind "stills"); such ids never reach skinPalette / headLayersSvg. */
export const isStillsSkin = (id: SkinId): boolean => PROFILE_BY_ID.get(id)?.head.kind === 'stills';

/** SKA-W1-R2 the SVG head palette: one skins.list entry's head.palette. */
export type SkinPalette = SkinHeadPalette;

/** SKA-W1-R2 head palettes of the entries whose head is svg, keyed by id (derived from SKIN_PROFILES). */
export const SKIN_PALETTES: Readonly<Record<string, SkinPalette>> = Object.fromEntries(
  SKIN_PROFILES.flatMap(p => p.head.kind === 'svg' ? [[p.id, p.head.palette] as const] : []));
/** SKA-R15 head palette lookup by id (from the skins.list entry); unknown ids get the default skin's palette. */
export const skinPalette = (id: SkinId): SkinPalette => {
  if (import.meta.env?.DEV && isStillsSkin(id)) console.warn(`skinPalette called for stills skin "${id}" (SKA-W1-R13)`);
  return Object.hasOwn(SKIN_PALETTES, id) ? SKIN_PALETTES[id]! : SKIN_PALETTES[FALLBACK_SKIN]!;
};

export interface SkinBodySpec extends SkinBodyArt {
  marking: SkinMarking;
  rare: boolean;
}

/** BODY-JELLY-R2 body art per skin; marking and the rare flag come from the skins.list profile (SKA-R15). */
export type SkinBodyArt = SkinBodyArtData;

/** SKA-W1-R2 MEC-011-R4 BODY-JELLY-R2 in-run D3 jelly body art keyed by id (derived from SKIN_PROFILES). */
export const SKIN_BODY: Readonly<Record<string, SkinBodyArt>> = Object.fromEntries(SKIN_PROFILES.map(p => [p.id, p.body]));

// SKA-R15 merged body spec per listed skin, built once (drawn every frame: no allocation per call).
const BODY_BY_ID = new Map<SkinId, SkinBodySpec>(SKIN_PROFILES.map(p => [p.id, {
  ...p.body, marking: p.marking, rare: p.tier !== 'common',
}]));
/** SKA-R15 body spec lookup by id: art colours + profile marking / rare flag; unknown ids fall back to snake. */
export const skinBody = (id: SkinId): SkinBodySpec => BODY_BY_ID.get(id) ?? BODY_BY_ID.get(FALLBACK_SKIN)!;

// MEC-011-R25 / SKA-R15 presentation effect flags derive from the profile fx (Common skins have none).
const EFFECTS_BY_ID = new Map(SKIN_PROFILES.map(p => [p.id, { eat: p.fx.eat ?? null, trail: p.fx.trail ?? null }]));
export const skinEffects = (id: SkinId): { eat: SkinFxSpec | null; trail: SkinFxSpec | null } => EFFECTS_BY_ID.get(id) ?? EFFECTS_BY_ID.get(FALLBACK_SKIN)!;

/** SKA-W1-R2 Characters stage halo per skin (the entry's halo); unknown ids (and Object prototype keys) fall back to the default skin's halo. */
export const skinHalo = (id: SkinId): string => skinProfile(id).halo;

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
