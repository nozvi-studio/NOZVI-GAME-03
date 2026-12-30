import type { ShardTier, SkinRarity } from '../../meta';
import type { SkinModel, SkinsModel } from '../../session';
import { t } from '../text';
import { coinOffer, type CoinOffer } from './homeModel';

export type TokenState = 'equipped' | 'owned' | 'locked';
export interface CharactersAction extends Omit<CoinOffer, 'kind'> {
  kind: 'equipped' | 'equip' | CoinOffer['kind'];
}
export interface ShardsView { tier: ShardTier; have: number; need: number }
export interface TokenView {
  id: string; state: TokenState; selected: boolean;
  /** ECO-R27 the thin bar, and the mark of the skin that collects. */
  shards: ShardsView | null; collected: boolean;
}
export interface CharactersView {
  locked: boolean; ownedCount: number; total: number;
  coins: number; preview: string; name: string; rarity: SkinRarity; perk: string;
  /** META3-R11, ECO-R27 a locked Common has no name yet; a locked Rare or Epic has one. */
  nameHidden: boolean;
  /** ECO-R8, R9 of a locked Rare or Epic; `pack`: the shards one purchase adds. */
  shards: (ShardsView & { pack: number; collected: boolean }) | null;
  /** ECO-R13 a pack for "?" shards; null while there are none, or when the skin takes no shards. */
  exchange: { price: number; ready: boolean } | null;
  /** ECO-R29 the stock of "?" shards. */
  wild: number;
  tokens: TokenView[];
  action: CharactersAction;
}

// MEC-011-R17, ECO-R26, R27 what the coin button does for this skin.
function actionOf(m: SkinsModel, s: SkinModel): CharactersAction {
  const offer = coinOffer(m, s);
  return offer ?? { kind: s.id === m.equipped ? 'equipped' : 'equip', pack: false, price: s.price ?? 0, missing: 0 };
}

function shardsOf({ rarity, shards }: SkinModel): ShardsView | null {
  return shards && (rarity === 'rare' || rarity === 'epic') ? { tier: rarity, ...shards } : null;
}

// ECO-R13, R29
function exchangeOf(m: SkinsModel, shards: ShardsView | null): CharactersView['exchange'] {
  if (!shards || m.wild <= 0) return null;
  const price = m.wildPrice[shards.tier];
  return { price, ready: m.wild >= price };
}

function tokenOf(m: SkinsModel, s: SkinModel, selected: string): TokenView {
  const state = s.id === m.equipped ? 'equipped' : s.owned ? 'owned' : 'locked';
  return { id: s.id, selected: s.id === selected, state, shards: shardsOf(s), collected: s.collected };
}

// MEC-011-R14..R17 + META3-R11 everything the Characters screen shows, from the session model and the previewed id.
export function charactersView(m: SkinsModel, preview: string): CharactersView {
  const cur = m.skins.find(s => s.id === preview) ?? m.skins.find(s => s.id === m.equipped)!;
  const shards = shardsOf(cur);
  return {
    locked: !cur.owned, ownedCount: m.skins.filter(s => s.owned).length, total: m.skins.length,
    coins: m.coins, preview: cur.id, name: t(`skin.${cur.id}.name`), rarity: cur.rarity, perk: t(`skin.${cur.id}.perk`),
    nameHidden: !cur.owned && shards === null,
    shards: shards && { ...shards, pack: m.packSize, collected: cur.collected },
    exchange: exchangeOf(m, shards), wild: m.wild,
    tokens: m.skins.map(s => tokenOf(m, s, cur.id)),
    action: actionOf(m, cur),
  };
}
