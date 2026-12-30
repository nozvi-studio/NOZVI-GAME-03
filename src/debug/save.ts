// DBG-R3 the debug build changes the game through its save: the pure meta helpers edit it, then the session reads it again.
import type { Balance } from '../core';
import { load, save, type KeyValueStore, type SaveDataV2 } from '../meta';
import type { Session } from '../session';

export interface SaveAccess {
  store: KeyValueStore;
  balance: Balance;
  /** Undefined until Boot has created the session. */
  session(): Session | undefined;
}

export type SaveEdit = (data: SaveDataV2, balance: Balance) => SaveDataV2;

const read = (store: KeyValueStore, b: Balance): SaveDataV2 =>
  load(store, { skillIds: b.loadout.order, maxLevel: b.level.maxLevel, carryMax: b.checkpoints.carryMax,
    skins: b.skins, economy: b.economy });

/** Returns the session that now sees the change; null when there is none yet or the write failed. */
export function editSave({ store, balance, session }: SaveAccess, edit: SaveEdit): Session | null {
  const current = session();
  if (!current || !save(store, edit(read(store, balance), balance))) return null;
  current.reload();
  return current;
}

// DBG-R6 the Shop opens through the save flag the game itself reads, not through a branch in the dock.
export function unlockShop(store: KeyValueStore, balance: Balance): void {
  const data = read(store, balance);
  if (!data.marbleUnlocked) save(store, { ...data, marbleUnlocked: true });
}
