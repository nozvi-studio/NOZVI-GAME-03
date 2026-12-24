// The only public entry of src/meta.
export { memoryStore } from './storage';
export type { KeyValueStore } from './storage';
export { defaultSave, load, save, SAVE_KEY, SAVE_VERSION, MIGRATIONS } from './save';
export type { Migration, SaveData, SaveDataV2, SaveRules } from './save';
export { defaultSettings, validSettings, resolveDisplay } from './settings';
export type { BoardTheme, DisplayPrefs, Settings } from './settings';
export { applyLevelReached, applyRunWon, carryEnergy, nextMilestone } from './progression';
export type { Milestone, CheckpointsConfig, ProgressionConfig } from './progression';
export { sanitizeLoadout } from './loadout';
export type { UnlockTable } from './loadout';
export { emptyLog, loadLog, nextRun, appendRecord, flushLog, LOG_KEY , recordError, appendError, ERROR_STACK_MAX } from './runLog';
export { summarizeLog, abandonedRuns, deathCauseReport, PLAYER_CAUSES, NON_DEATH_CAUSES } from './runLog';
export type { LogRecord, RunLog, LogSummary, DeathCauseReport } from './runLog';
export { DEFAULT_SKIN, defaultSkinState, skinIds, skinRarity, skinPrice, buySkin, equipSkin, addCoins, sanitizeSkins } from './skins';
export type { SkinRarity, SkinTier, SkinsConfig, SkinState, BuyResult } from './skins';
export { rollShot, oddsTable, rarityOdds, forcedShot, simulateOdds } from './marbleMachine';
export type { MarbleMachineConfig, MarbleSlot, MarbleSlotKind, MarbleState, ShotReward, ShotResult, ShotRng, WonRarity, OddsRow, ShotForce, OddsReport } from './marbleMachine';
