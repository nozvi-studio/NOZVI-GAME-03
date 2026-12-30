// Test-only: put coins, marbles, shards or skins into the save and have the session re-read it (no session shortcut exists for this).
import { addCoins, load, save, type KeyValueStore, type SaveDataV2 } from '../../src/meta';
import { saveRulesOf, type Session } from '../../src/session';
import { loadBalance } from './balance';

function edit(session: Session, store: KeyValueStore, change: (data: SaveDataV2) => Partial<SaveDataV2>): void {
  const { welcome: _none, ...rules } = saveRulesOf(loadBalance()); // an empty store stays empty: what is granted is all there is
  const data = load(store, rules);
  save(store, { ...data, ...change(data) });
  session.reload();
}

/** Enough for one Common (ECO-R11). */
export const grantCoins = (session: Session, store: KeyValueStore, n = 1000): void =>
  edit(session, store, d => ({ coins: addCoins(d, n).coins }));
export const grantMarbles = (session: Session, store: KeyValueStore, n = 50): void => edit(session, store, d => ({ marbles: d.marbles + n }));
/** ECO-R8 the shards of a locked Rare or Epic. */
export const grantShards = (session: Session, store: KeyValueStore, id: string, n: number): void =>
  edit(session, store, d => ({ shards: { ...d.shards, [id]: n } }));
export const grantSkins = (session: Session, store: KeyValueStore, ...ids: string[]): void =>
  edit(session, store, d => ({ ownedSkins: [...d.ownedSkins, ...ids] }));
/** A save whose Shop is already open (MEC-009-R5 the flag a finished run sets). */
export const openShop = (session: Session, store: KeyValueStore): void => edit(session, store, () => ({ marbleUnlocked: true }));
