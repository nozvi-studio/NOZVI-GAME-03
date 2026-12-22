// Test-only: put coins into the save and have the session re-read it (no session shortcut exists for this).
import { addCoins, load, save, type KeyValueStore } from '../../src/meta';
import type { Session } from '../../src/session';
import { loadBalance } from './balance';

export function grantCoins(session: Session, store: KeyValueStore, n = 500): void {
  const b = loadBalance();
  const data = load(store, { skillIds: b.loadout.order, maxLevel: b.level.maxLevel, carryMax: b.checkpoints.carryMax, skins: b.skins });
  data.coins = addCoins(data, n).coins;
  save(store, data);
  session.reload();
}
