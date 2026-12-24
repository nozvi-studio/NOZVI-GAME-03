// src/core/index.ts — the only public entry of src/core
export { parseBalance } from './balance';
export { check, fail, isObj, listOf, namesOf, recordOf } from './validate';
export type { Check, Spec } from './validate';
export { SKIN_TIERS, SIMPLE_MARKINGS, EPIC_MARKINGS, SKIN_FX_SLOTS, SKIN_SFX_SLOTS, FX_SHAPES, TAIL_TIP_FIELDS, TIER_MIN_FIDGETS, MAX_FIDGETS, RIG_CLIP_FIELDS, FIDGET_TIME_FIELDS, parseSkinList, skinTierProblems, RIG_EAT_PROP_KINDS } from './skinProfiles';
export type { SkinTier, SkinMarking, SkinFxSlot, SkinFxSpec, FxShape, SkinSfxSlot, SkinTailTip, SkinFidgets, SkinProfile, SkinEntry, SkinRigClips, SkinRigSpec, SkinHead, SkinHeadPalette, SkinBodyArt, RigEatPropBalance } from './skinProfiles';
export { seedRng, rngFrom } from './rng';
export type { Rng, RngState } from './rng';
export { boardSize, type BoardSize } from './board';
export type { Balance, Pair, RockShapeKey, FenceShapeKey, FenceKind, MazeLayout } from './balance';
export type * from './types';
export { withTerrain } from './fixedTerrain';
export type { TerrainKind } from './fixedTerrain';
export { parseBlueprints, blueprintLayout, checkBlueprint, checkBlueprintIssues, startLane, levelInBiome } from './blueprint';
export type { BlueprintIssue, Blueprint, BlueprintSet, BlueprintTile, BlueprintKind, BlueprintLayout, Mirror } from './blueprint';
export { createSim, restoreSim } from './sim';
export { biome, isChallenge, quota, levelTickMs, directorIntervalMs, smallHazardCap, familyRow, enabledFamilies, introducedAt, keyLevels, nextKeyLevel, fenceFirstLevel, needFor, tickMsFor } from './level';
export { FAMILIES } from './hazards/registry';
export { unlockedSkills, slotCount, unlockTable } from './skillUnlocks';
