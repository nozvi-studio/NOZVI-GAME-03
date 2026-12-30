// MM-R4 / MM-R6 / MM-R3 marble screen view model. Pure: no Phaser, no DOM.
import { SKIN_TIERS, type EggPrize, type MarbleSlotKind, type SkinTier } from '../../meta';
import type { MarbleModel, SessionShot } from '../../session';

export type PushState = 'idle' | 'pressed' | 'disabled';
export interface OddsSheetRow { slot: number; kind: MarbleSlotKind; amount: number; percent: string }

const PERCENT_DECIMALS = 1;

// MM-R4 the button is disabled with no marbles, pressed while a shot is being fired.
export function pushState(m: MarbleModel, firing: boolean): PushState {
  if (m.marbles < 1) return 'disabled';
  return firing ? 'pressed' : 'idle';
}

export const fmtPercent = (p: number): string => `${Number(p.toFixed(PERCENT_DECIMALS))}%`;

// MM-R6 rows come from the session's odds table (derived from the same config the roll uses); pockets that pay the same share a row.
export function oddsSheetRows(m: MarbleModel): OddsSheetRow[] {
  const rows: (Omit<OddsSheetRow, 'percent'> & { percent: number })[] = [];
  for (const { slot, kind, amount, percent } of m.odds) {
    const same = rows.find(row => row.kind === kind && row.amount === amount);
    if (same) same.percent += percent;
    else rows.push({ slot, kind, amount, percent });
  }
  const last = (row: { kind: MarbleSlotKind }): number => (row.kind === 'coins' ? 0 : 1); // the egg, with its colours under it
  return rows.sort((a, b) => last(a) - last(b)).map(row => ({ ...row, percent: fmtPercent(row.percent) }));
}

/** ECO-R4 the colours an egg can have now. */
export const eggColours = (m: MarbleModel): SkinTier[] => SKIN_TIERS.filter(tier => m.eggOdds[tier] > 0);

export interface EggOddsRow {
  tier: SkinTier; share: number; percent: string;
  gives: { key: string; params: Record<string, number> };
  /** ECO-R6 the coins it pays instead of "?" shards while their stock is full; null while there is room. */
  full: number | null;
}
/** ECO-R25 the colours with their real odds, and what each one gives now or once its skins are complete (ECO-R5). */
export function eggOddsRows(m: MarbleModel, { pack, wildMax }: { pack: number; wildMax: number }): EggOddsRow[] {
  const colours = eggColours(m);
  const gives = (tier: SkinTier): EggOddsRow['gives'] => {
    if (tier === 'common') return { key: 'marble.odds.gives.common', params: { n: m.eggCoins.common } };
    const variant = tier === 'rare' && colours.includes('epic') ? 'rareUp' : tier;
    return { key: `marble.odds.gives.${variant}`, params: { pack, n: m.eggWild[tier] } };
  };
  const full = (tier: SkinTier): number | null =>
    tier !== 'common' && m.wild + m.eggWild[tier] > wildMax ? m.eggCoins[tier] : null;
  return colours.map(tier => ({
    tier, share: m.eggOdds[tier], percent: fmtPercent(m.eggOdds[tier]), gives: gives(tier), full: full(tier),
  }));
}

// MM-R3 canvas px -> CSS percent so layers scale with the machine width.
export const toPct = (v: number, total: number): string => `${Number((v / total * 100).toFixed(3))}%`;

export type MascotReaction = 'poke' | 'celebrate' | 'denied';

/** A shot that was paid for. */
export type OkShot = Extract<SessionShot, { ok: true }>;
/** The coins a shot brought, from its pocket or from its egg. */
export const coinsOf = (shot: OkShot): number =>
  shot.pocket === 'coins' ? shot.amount : shot.egg.prize.kind === 'coins' ? shot.egg.prize.amount : 0;
/** The skin an egg gave: at once, or with the last pack of shards (ECO-R8). */
export function wonSkin(prize: EggPrize): string | null {
  if (prize.kind === 'skin') return prize.skinId;
  return prize.kind === 'shards' && prize.gain.unlocked ? prize.gain.skinId : null;
}

// MM-R5 (owner 2026-12-11) an egg celebrates; a coin slot pokes, or shakes the head (denied) when it spent the last marble.
export function shotReaction(pocket: OkShot['pocket'], marblesLeft: number): MascotReaction {
  if (pocket === 'egg') return 'celebrate';
  return marblesLeft < 1 ? 'denied' : 'poke';
}

// MM-R21 the marble element is 2r cabinet px at left 0 / top 0; translate % is relative to its own size.
export const marbleTransform = (x: number, y: number, radius: number): string =>
  `translate(${((x - radius) / (2 * radius)) * 100}%, ${((y - radius) / (2 * radius)) * 100}%)`;
