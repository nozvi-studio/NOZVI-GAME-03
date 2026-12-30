import { validStep, type OnboardingStep } from './onboarding';
import type { KeyValueStore } from './storage';
import { defaultSettings, validSettings } from './settings';
import type { Settings } from './settings';
import { defaultSkinState, sanitizeSkins, type SkinsConfig } from './skins';
import { defaultEconomy, sanitizeEconomy, type EconomyConfig, type EconomyFields } from './economyState';

export const SAVE_KEY = 'mango-snake.save';
export const SAVE_VERSION = 7;
/** P0 save callers can still write the original fields during the staged P1 rollout. */
export interface SaveData { bestScore: number; settings: Settings }
export interface SaveDataV2 extends SaveData, EconomyFields {
  bestLevel: number;
  fullClear: boolean;
  unlockedCheckpoints: number[];
  carriedEnergy: number;
  lastLoadout: readonly [string | null, string | null];
  /** MEC-011-R5 */
  coins: number; ownedSkins: string[]; equippedSkin: string;
  /** MEC-010-R14 */
  marbles: number; pity: number;
  marbleUnlocked: boolean; // MEC-009-R5
  /** ONB-R1, R23 where a new player stands, and whether a skill was ever cast. */
  onboarding: OnboardingStep; skillCast: boolean;
}
export interface SaveRules {
  skillIds: readonly string[]; maxLevel: number; carryMax: number; skins: SkinsConfig; economy: EconomyConfig;
  /** ONB-R2 the start of a player without any save. */
  welcome?: Pick<SaveDataV2, 'onboarding' | 'skillCast'>;
}
export type Migration = (data: unknown) => unknown;

// MEC-008-R12 / MEC-010-R14 each call owns its nested defaults, including zero marbles and pity.
export const defaultSave = (): SaveDataV2 => ({ bestScore: 0, settings: defaultSettings(),
  bestLevel: 0, fullClear: false, unlockedCheckpoints: [], carriedEnergy: 0, lastLoadout: [null, null],
  ...defaultSkinState(), marbles: 0, pity: 0, marbleUnlocked: false, onboarding: 'done', skillCast: true, ...defaultEconomy() });

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** MIGRATIONS[n] turns version n data into version n + 1 data. */
export const MIGRATIONS: Record<number, Migration> = {
  1: d => object(d) ? { ...defaultSave(), bestScore: d.bestScore, settings: d.settings } : null,
  2: d => object(d) ? { ...d, settings: validSettings(d.settings) } : null,
  3: d => object(d) ? { ...d, ...defaultSkinState() } : null, // MEC-011-R11
  4: d => object(d) ? { ...d, marbles: 0, pity: 0 } : null, // MEC-010-R14
  // MEC-009-R5 existing players unlock from a positive score or marble balance.
  5: d => object(d) ? { ...d, marbleUnlocked: (typeof d.bestScore === 'number' && d.bestScore > 0) || (typeof d.marbles === 'number' && d.marbles > 0) } : null,
  6: d => object(d) ? { ...d, ...defaultEconomy() } : null, // ECO-R33
};

function bounded(value: unknown, max: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0;
}

function validated(data: Record<string, unknown>, rules?: SaveRules): SaveDataV2 {
  const out = defaultSave();
  if (Number.isInteger(data.bestScore) && (data.bestScore as number) >= 0) out.bestScore = data.bestScore as number;
  out.settings = validSettings(data.settings);
  // Legacy P0 callers have no P1 config; they read only the original fields.
  if (!rules) return out;
  out.bestLevel = bounded(data.bestLevel, rules.maxLevel);
  out.carriedEnergy = bounded(data.carriedEnergy, rules.carryMax);
  if (typeof data.fullClear === 'boolean') out.fullClear = data.fullClear;
  if (Array.isArray(data.unlockedCheckpoints)) out.unlockedCheckpoints = [...new Set<number>(
    data.unlockedCheckpoints.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= rules.maxLevel),
  )].sort((a, b) => a - b);
  const slots = data.lastLoadout;
  if (Array.isArray(slots) && slots.length === 2 && slots.every(id => id === null || typeof id === 'string' && rules.skillIds.includes(id)))
    out.lastLoadout = [slots[0], slots[1]];
  Object.assign(out, sanitizeSkins(data, rules.skins)); // MEC-011-R12
  out.marbles = bounded(data.marbles, Number.MAX_SAFE_INTEGER); // MEC-010-R14 whole numbers, never negative
  out.pity = bounded(data.pity, Number.MAX_SAFE_INTEGER);
  Object.assign(out, sanitizeEconomy(data, out.ownedSkins, rules.economy, rules.skins)); // ECO-R33
  // MEC-009-R5 a malformed flag is repaired from progress, like the 5 -> 6 migration.
  out.marbleUnlocked = typeof data.marbleUnlocked === 'boolean' ? data.marbleUnlocked : out.bestScore > 0 || out.marbles > 0;
  out.onboarding = validStep(data.onboarding); // ONB-R2
  if (typeof data.skillCast === 'boolean') out.skillCast = data.skillCast;
  return out;
}

export function load(store: KeyValueStore, rules: SaveRules): SaveDataV2;
/** @deprecated P0 compatibility only; pass SaveRules to load P1 progression fields. */
export function load(store: KeyValueStore, migrations?: Record<number, Migration>): SaveDataV2;
// MEC-008-R12 envelope errors reset everything; invalid fields reset independently.
export function load(store: KeyValueStore, options?: SaveRules | Record<number, Migration>): SaveDataV2 {
  try {
    const rules = options && 'skillIds' in options ? options as SaveRules : undefined;
    const raw = store.get(SAVE_KEY);
    if (raw === null) return { ...defaultSave(), ...rules?.welcome }; // ONB-R2 not for a damaged save: its owner has played
    const env: unknown = JSON.parse(raw);
    if (!object(env) || !Number.isInteger(env.version) || (env.version as number) < 0
      || (env.version as number) > SAVE_VERSION || !object(env.data)) return defaultSave();
    const migrations = rules ? MIGRATIONS : { ...MIGRATIONS, ...options };
    let version = env.version as number, data: unknown = env.data;
    // MEC-008-R12 keep one raw copy of an older envelope before it is migrated and rewritten.
    if (version < SAVE_VERSION) backup(store, raw, version);
    while (version < SAVE_VERSION) {
      const migrate = migrations[version];
      if (!migrate) return defaultSave();
      data = migrate(data); version++;
    }
    return object(data) ? validated(data, rules) : defaultSave();
  } catch { return defaultSave(); }
}

function backup(store: KeyValueStore, raw: string, version: number): void {
  try { const key = `${SAVE_KEY}.v${version}.bak`; if (store.get(key) === null) store.set(key, raw); } catch { /* best effort */ }
}

/** True when the stored envelope was written by a newer build; it must not be overwritten. */
function newerOnDisk(store: KeyValueStore): boolean {
  try {
    const raw = store.get(SAVE_KEY);
    const env: unknown = raw === null ? null : JSON.parse(raw);
    return object(env) && Number.isInteger(env.version) && (env.version as number) > SAVE_VERSION;
  } catch { return false; }
}

// MEC-008-R12 writes the complete current envelope; storage errors are swallowed.
export function save(store: KeyValueStore, data: SaveDataV2): boolean;
export function save(store: KeyValueStore, data: SaveData): boolean;
export function save(store: KeyValueStore, data: SaveData): boolean {
  if (newerOnDisk(store)) return false;
  try { store.set(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, data: { ...defaultSave(), ...data } })); return true; }
  catch { return false; }
}
