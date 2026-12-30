// MEC-010 the pockets of the marble machine and their odds. Pure: no Phaser, no storage, no clock; the caller owns the RNG.
// One shot: economyShot.ts; what an egg holds: eggs.ts.
import type { SkinState } from './skins';

export type MarbleSlotKind = 'coins' | 'mystery';
export interface MarbleSlot { kind: MarbleSlotKind; amount: number; weight: number }
export interface MarbleMachineConfig {
  slots: readonly MarbleSlot[]; weightTotal: number; pityLimit: number; shotCost: number;
}
/** The skin state plus the two numbers the machine owns. */
export interface MarbleState extends SkinState { marbles: number; pity: number }
/** The only randomness the rules need; the core `Rng` satisfies it. */
export interface ShotRng { int(n: number): number }

export function pickWeighted(weights: readonly number[], total: number, rng: ShotRng): number {
  let r = rng.int(total);
  for (let i = 0; i < weights.length; i++) { r -= weights[i] as number; if (r < 0) return i; }
  return weights.length - 1;
}

export interface OddsRow { slot: number; kind: MarbleSlotKind; amount: number; percent: number }
const PERCENT = 100;
// MEC-010-R6 the public odds table is derived from the same config the roll uses.
export const oddsTable = (cfg: MarbleMachineConfig): OddsRow[] =>
  cfg.slots.map((s, slot) => ({ slot, kind: s.kind, amount: s.amount, percent: PERCENT * s.weight / cfg.weightTotal }));
