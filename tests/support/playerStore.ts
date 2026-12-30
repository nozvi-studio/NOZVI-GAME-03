// Test-only: the store of somebody who has played and owns nothing. An empty store would bring the welcome marbles of ECO-R2.
import { defaultSave, memoryStore, save, type KeyValueStore, type SaveDataV2 } from '../../src/meta';

export function playerStore(patch: Partial<SaveDataV2> = {}): KeyValueStore {
  const store = memoryStore();
  save(store, { ...defaultSave(), ...patch });
  return store;
}
