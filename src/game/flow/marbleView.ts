// MM-R4 / MM-R6 / MM-R3 marble screen view model. Pure: no Phaser, no DOM.
import { rngFrom, seedRng } from '../../core';
import { DEFAULT_SKIN, skinIds, skinRarity, type MarbleSlotKind, type ShotReward, type SkinsConfig, type WonRarity } from '../../meta';
import type { MarbleModel } from '../../session';

export type PushState = 'idle' | 'pressed' | 'disabled';
export interface OddsSheetRow { slot: number; kind: MarbleSlotKind; amount: number; percent: string }

const PERCENT_DECIMALS = 1;

// MM-R4 the button is disabled with no marbles, pressed while a shot is being fired.
export function pushState(m: MarbleModel, firing: boolean): PushState {
  if (m.marbles < 1) return 'disabled';
  return firing ? 'pressed' : 'idle';
}

export const fmtPercent = (p: number): string => `${Number(p.toFixed(PERCENT_DECIMALS))}%`;

// MM-R6 rows come from the session's odds table (derived from the same config the roll uses).
export const oddsSheetRows = (m: MarbleModel): OddsSheetRow[] =>
  m.odds.map(o => ({ slot: o.slot, kind: o.kind, amount: o.amount, percent: fmtPercent(o.percent) }));

// MM-R3 canvas px -> CSS percent so layers scale with the machine width.
export const toPct = (v: number, total: number): string => `${Number((v / total * 100).toFixed(3))}%`;

export type MascotReaction = 'poke' | 'celebrate' | 'denied';

// MM-R5 (owner 2026-12-11) Mystery celebrates; a coin slot pokes, or shakes the head (denied) when it spent the last marble.
export function shotReaction(reward: ShotReward, marblesLeft: number): MascotReaction {
  if (reward.kind !== 'coins') return 'celebrate';
  return marblesLeft < 1 ? 'denied' : 'poke';
}

// MM-R21 the marble element is 2r cabinet px at left 0 / top 0; translate % is relative to its own size.
export const marbleTransform = (x: number, y: number, radius: number): string =>
  `translate(${((x - radius) / (2 * radius)) * 100}%, ${((y - radius) / (2 * radius)) * 100}%)`;

// MM-R41 salt so the cosmetic pick does not reuse the stream that rolled the shot.
const SHOWCASE_SALT = 0x9e3779b9;
// MM-R41 the owned skin shown on a duplicate card: catalogue order, rolled rarity, never the default skin; null when none.
export function duplicateShowcase(ownedSkins: readonly string[], rarity: WonRarity, skins: SkinsConfig, seed: number): string | null {
  const pool = skinIds(skins).filter(id => id !== DEFAULT_SKIN && skinRarity(skins, id) === rarity && ownedSkins.includes(id));
  if (pool.length === 0) return null;
  return pool[rngFrom(seedRng((seed ^ SHOWCASE_SALT) >>> 0)).int(pool.length)] ?? null;
}
