// DBG-R3 debug actions edit the save with the pure meta helpers, write it, then ask the session to re-read it.
import type { Balance } from '../core';
import { activeSkin, isSkinId, setActiveSkin } from '../game/art/skins';
import { addCoins, defaultSkinState, load, save, skinIds, type KeyValueStore, type SaveDataV2 } from '../meta';
import type { Session } from '../session';
import { DEBUG_COINS } from './config';

export interface DebugDeps {
  root: HTMLElement;
  store: KeyValueStore;
  balance: Balance;
  /** Undefined until Boot has created the session. */
  session(): Session | undefined;
  /** Re-render the visible screen and the dock. */
  refresh(): void;
}

export interface DebugAction {
  id: string;
  label: string;
  edit(data: SaveDataV2, balance: Balance): SaveDataV2;
}

// DBG-R9 the menu entries.
export const ACTIONS: readonly DebugAction[] = [
  { id: 'coins', label: `+${DEBUG_COINS} coins`, edit: d => ({ ...d, coins: addCoins(d, DEBUG_COINS).coins }) },
  { id: 'unlock', label: 'Unlock all skins', edit: (d, b) => ({ ...d, ownedSkins: skinIds(b.skins) }) },
  { id: 'reset', label: 'Reset skins', edit: d => {
    const { ownedSkins, equippedSkin } = defaultSkinState();
    return { ...d, ownedSkins, equippedSkin };
  } },
];

export function runAction(action: DebugAction, deps: DebugDeps): void {
  const session = deps.session();
  if (!session) return;
  const b = deps.balance;
  const data = load(deps.store, { skillIds: b.loadout.order, maxLevel: b.level.maxLevel, carryMax: b.checkpoints.carryMax, skins: b.skins });
  if (!save(deps.store, action.edit(data, b))) return;
  session.reload();
  const equipped = session.skinsModel().equipped;
  if (isSkinId(equipped) && equipped !== activeSkin()) setActiveSkin(equipped); // MEC-011-R9
  deps.refresh();
}
