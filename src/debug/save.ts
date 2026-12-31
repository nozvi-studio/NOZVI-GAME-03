// DBG-R3 the debug build changes the game through its save: the pure meta helpers edit it, then the session reads it again.
import type { Balance } from '../core';
import { defaultSave, firstRunOpen, load, save, type KeyValueStore, type SaveDataV2 } from '../meta';
import { saveRulesOf, type Session } from '../session';

export interface SaveAccess {
  store: KeyValueStore;
  balance: Balance;
  /** Undefined until Boot has created the session. */
  session(): Session | undefined;
}

export type SaveEdit = (data: SaveDataV2, balance: Balance) => SaveDataV2;

const read = (store: KeyValueStore, b: Balance): SaveDataV2 => load(store, saveRulesOf(b));

/** Returns the session that now sees the change; null when there is none yet or the write failed. */
export function editSave({ store, balance, session }: SaveAccess, edit: SaveEdit): Session | null {
  const current = session();
  if (!current || !save(store, edit(read(store, balance), balance))) return null;
  current.reload();
  return current;
}

/** ONB-R27 the save of somebody who starts the game for the first time; only the settings stay. */
export const asNewPlayer: SaveEdit = (d, b) => ({ ...defaultSave(), ...saveRulesOf(b).welcome, settings: d.settings });

/** ONB-R27 a start level is asked for: no intro and no guide on the way to it. */
export function skipOnboarding(store: KeyValueStore, balance: Balance): void {
  const data = read(store, balance);
  if (firstRunOpen(data.onboarding)) save(store, { ...data, onboarding: 'done' });
}

// DBG-R6 the Shop opens through the save flag the game itself reads, not through a branch in the dock.
export function unlockShop(store: KeyValueStore, balance: Balance): void {
  const data = read(store, balance);
  if (!data.marbleUnlocked) save(store, { ...data, marbleUnlocked: true });
}
