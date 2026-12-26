// CC-01 golden runs: recorded inputs over a frozen config. A refactor must reproduce every state; tuning the game never touches them.
import balanceJson from '../../fixtures/golden-balance.json';
import terrainJson from '../../fixtures/golden-terrain.json';
import { parseBalance, type Balance } from '../../../src/core/balance';
import { withTerrain } from '../../../src/core/fixedTerrain';
import { createSim, exportState } from '../../../src/core/sim';
import type { Loadout, Sim, Step } from '../../../src/core/types';

export const PROFILES = ['shipped', 'director'] as const; // CC-03 the shipped config never draws the random hazard families
export type Profile = typeof PROFILES[number];
export const SEEDS = [11, 42] as const;
export const LEVELS = Array.from({ length: 30 }, (_, i) => i + 1);
export const RUN_MS = 20_000;
export const CHECK_MS = 2_000;
const LOADOUTS: readonly Loadout[] = [['slowmo', 'mangoRain'], ['shield', 'tailSnip']];

/** [time ms, 'u' | 'd' | 'l' | 'r' | skill slot 0 | 1] */
export type Input = [number, 'u' | 'd' | 'l' | 'r' | 0 | 1];
export interface GoldenRun { inputs: Input[]; hashes: string[]; end: number }
export const TURN: Record<'u' | 'd' | 'l' | 'r', [Step, Step]> = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
export const runKey = (p: Profile, level: number, seed: number): string => `${p}/L${level}/${seed}`;

export const goldenBalance = (profile: Profile): Balance => {
  const copy = structuredClone(balanceJson);
  copy.director.enabled = profile === 'director';
  return withTerrain(parseBalance(copy), structuredClone(terrainJson));
};
export const goldenSim = (b: Balance, level: number, seed: number): Sim =>
  createSim(b, seed, { startLevel: level, startEnergy: 100, bestLevel: 30, loadout: LOADOUTS[seed % 2]! });

export function hash(text: string, h = 0x811c9dc5): number {
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

/** Plays one run. `next` gives the inputs that are due at this millisecond. One hash per CHECK_MS covers the whole state and every event so far. */
export function playGolden(sim: Sim, next: (t: number) => Input[]): { hashes: string[]; end: number } {
  const hashes: string[] = [];
  let events = hash(''), t = 0;
  const check = (): void => { hashes.push(hash(JSON.stringify(exportState(sim)), events).toString(36)); };
  for (; t < RUN_MS; t++) {
    for (const [, action] of next(t)) {
      if (typeof action === 'number') sim.useSkill(action); else sim.turn(...TURN[action]);
    }
    sim.advance(1);
    for (const e of sim.drainEvents()) events = hash(JSON.stringify(e), events);
    if (t % CHECK_MS === CHECK_MS - 1) check();
    if (sim.snapshot().status === 'over') break;
  }
  check();
  return { hashes, end: t };
}
