// src/core/index.ts — the only public entry of src/core
export { parseBalance } from './balance';
export { boardSize, type BoardSize } from './board';
export type { Balance, JellyBodyBalance, MotionBalance, Pair, RockShapeKey, FenceShapeKey, FenceKind, MazeLayout } from './balance';
export type * from './types';
export { withTerrain, parseTerrain } from './fixedTerrain';
export type { TerrainSet, TerrainTemplate, TerrainTile, TerrainKind, Variant } from './fixedTerrain';
export { parseBlueprints, blueprintLayout, checkBlueprint, levelInBiome } from './blueprint';
export type { Blueprint, BlueprintSet, BlueprintTile, BlueprintKind, BlueprintLayout } from './blueprint';
export { createSim, restoreSim } from './sim';
export { biome, isChallenge, quota, levelTickMs, directorIntervalMs, smallHazardCap, familyRow, enabledFamilies, introducedAt, keyLevels, nextKeyLevel, fenceFirstLevel, needFor, tickMsFor } from './level';
export { FAMILIES } from './hazards/registry';
export { unlockedSkills, slotCount, unlockTable } from './skills';
