// Test-only: put coins into the save and have the session re-read it (no session shortcut exists for this).
import { addCoins, load, save, type KeyValueStore } from '../../src/meta';
import type { Session } from '../../src/session';
import { loadBalance } from './balance';

export function grantCoins(session: Session, store: KeyValueStore, n = 500): void {
  const b = loadBalance();
  const data = load(store, { skillIds: b.loadout.order, maxLevel: b.level.maxLevel, carryMax: b.checkpoints.carryMax, skins: b.skins, economy: b.economy });
  data.coins = addCoins(data, n).coins;
  save(store, data);
  session.reload();
}

/** The same for marbles. */
export function grantMarbles(session: Session, store: KeyValueStore, n = 50): void {
  const b = loadBalance();
  const data = load(store, { skillIds: b.loadout.order, maxLevel: b.level.maxLevel, carryMax: b.checkpoints.carryMax, skins: b.skins, economy: b.economy });
  data.marbles += n;
  save(store, data);
  session.reload();
}

/** A save whose Shop is already open (MEC-009-R5 the flag a finished run sets). */
export function openShop(session: Session, store: KeyValueStore): void {
  const b = loadBalance();
  const data = load(store, { skillIds: b.loadout.order, maxLevel: b.level.maxLevel, carryMax: b.checkpoints.carryMax, skins: b.skins, economy: b.economy });
  data.marbleUnlocked = true;
  save(store, data);
  session.reload();
}
