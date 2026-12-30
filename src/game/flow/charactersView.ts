import type { SkinRarity } from '../../meta';
import type { SkinModel, SkinsModel } from '../../session';
import { t } from '../text';
import { packOf } from './homeModel';

export type TokenState = 'equipped' | 'owned' | 'locked';
export interface CharactersAction {
  /** `today`: the pack of today is bought (ECO-R27). */
  kind: 'equipped' | 'equip' | 'buy' | 'need' | 'today';
  /** ECO-R12 `buy`, `need` and `today` are about a pack of shards, not the whole skin. */
  pack: boolean;
  price: number; missing: number;
}
export interface CharactersView {
  locked: boolean; ownedCount: number; total: number;
  coins: number; preview: string; name: string; rarity: SkinRarity; perk: string;
  /** ECO-R8 of a locked Rare or Epic. */
  shards: { have: number; need: number } | null;
  tokens: { id: string; state: TokenState; selected: boolean }[];
  action: CharactersAction;
}

// MEC-011-R17, ECO-R26, R27 what the button does for this skin.
function actionOf(m: SkinsModel, s: SkinModel): CharactersAction {
  const pack = packOf(m, s), price = (pack ? pack.price : s.price) ?? 0, base = { pack: pack !== null, price, missing: 0 };
  if (s.id === m.equipped) return { ...base, kind: 'equipped' };
  if (s.owned) return { ...base, kind: 'equip' };
  if (pack?.today) return { ...base, kind: 'today' };
  return m.coins >= price ? { ...base, kind: 'buy' } : { ...base, kind: 'need', missing: price - m.coins };
}

// MEC-011-R14..R17 + META3-R11 everything the Characters screen shows, from the session model and the previewed id.
export function charactersView(m: SkinsModel, preview: string): CharactersView {
  const cur = m.skins.find(s => s.id === preview) ?? m.skins.find(s => s.id === m.equipped)!;
  return {
    locked: !cur.owned, ownedCount: m.skins.filter(s => s.owned).length, total: m.skins.length,
    coins: m.coins, preview: cur.id, name: t(`skin.${cur.id}.name`), rarity: cur.rarity, perk: t(`skin.${cur.id}.perk`), shards: cur.shards,
    tokens: m.skins.map(s => ({ id: s.id, selected: s.id === cur.id, state: s.id === m.equipped ? 'equipped' : s.owned ? 'owned' : 'locked' })),
    action: actionOf(m, cur),
  };
}
