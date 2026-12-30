// What the screens read of the session: plain copies, computed from the save on every call.
import type { Balance, CauseKey, Loadout, SkillId, TileKind } from '../core/index';
import { giftEggColour, laterDay } from '../meta/index';
import type { EconomyState, Gift, OddsRow, SkinRarity, SkinTier } from '../meta/index';

export interface HomeModel {
  marbleUnlocked: boolean; marbles: number;
  checkpoints: number[]; defaultStart: number; carriedEnergy: number;
  nextMilestone: { reach: number; requiresClear: boolean } | null; showLoadout: boolean;
}
export interface LoadoutModel { unlocked: SkillId[]; slotCount: 1 | 2; selection: Loadout }
export interface SkinsModel { coins: number; equipped: string; skins: { id: string; rarity: SkinRarity; price: number; owned: boolean }[] }
export interface MarbleModel {
  marbleUnlocked: boolean; marbles: number; coins: number; equipped: string;
  odds: OddsRow[]; rarityOdds: { common: number; rare: number }; pityLimit: number;
}
export interface RunSummary {
  won: boolean; cause: CauseKey | 'clear' | 'quit'; level: number; startLevel: number;
  levelsCleared: number; score: number; bestScore: number; newBest: boolean; carriedEnergy: number;
  context?: TileKind;
  /** Mangos eaten this run, the biome reached, checkpoint starts unlocked during this run (ascending). */
  eaten: number; biome: number; newCheckpoints: number[];
  /** No best score was stored yet. */
  firstRun: boolean;
  /** MEC-009-R4 the marbles of the mangoes alone; the total is after everything, the gift included. */
  marblesEarned: number; marblesTotal: number;
  /** ECO-R14, R17 the gift this run brought, and the eggs that wait now. */
  gift: Gift | null; giftEggs: number;
}
export interface GiftModel {
  /** ECO-R18 the switch in Settings. */
  on: boolean;
  /** Gifts already given in this round, 0 to `of` - 1. After the egg of day 7 it is 0 again, with `today` = 'done'. */
  step: number;
  /** Days of a round; the last one is the egg. */
  of: number;
  /** 'open': the next paying run of today brings the gift; 'done': it came already. */
  today: 'open' | 'done';
  /** ECO-R17 eggs that wait to be opened, and the colour they show now. */
  eggs: number; eggColour: SkinTier;
  /** What each day before the egg holds. */
  steps: { coins: number; marbles: number }[];
}

/** `s` has its days repaired (ECO-R20). */
export function giftModel(s: EconomyState, on: boolean, today: number, b: Balance): GiftModel {
  const { steps } = b.economy.dailyGift;
  return {
    on, step: s.giftStep, of: steps.length + 1, today: laterDay(s.giftDay, today) ? 'open' : 'done',
    eggs: s.giftEggs, eggColour: giftEggColour(s, b.skins), steps: steps.map(({ coins, marbles }) => ({ coins, marbles })),
  };
}
