// Simulated players on the real rules of economy v2 (src/meta) and the real numbers (config/balance.json). simulate.mjs prints the table.
// Policy: every egg is opened at once; coins go to Commons first, then to every pack that is allowed that day. "?" shards are not
// exchanged,
// and nobody has a favourite skin.
import json from '../../config/balance.json';
import {
  buyCommon, buyPack, defaultEconomy, defaultSkinState, openGiftEgg, openSkins, rollEconomyShot, payRun, settleRun, SHARD_TIERS, targetOf,
} from '../../src/meta';
import type { EconomyConfig, EconomyState, MarbleMachineConfig, ShotRng, SkinsConfig, SkinTier } from '../../src/meta';

/** Assumed, not measured: mean mangoes of a run, runs on a day played, chance to play on a day. */
export interface Person { name: string; mangoes: number; runsPerDay: number; dayChance: number }
export const PEOPLE: readonly Person[] = [
  { name: 'light', mangoes: 15, runsPerDay: 1, dayChance: 4 / 7 }, { name: 'weak', mangoes: 15, runsPerDay: 4, dayChance: 1 },
  { name: 'average', mangoes: 34, runsPerDay: 6, dayChance: 1 }, { name: 'strong', mangoes: 73, runsPerDay: 8, dayChance: 1 },
];
export const MAX_DAYS = 1500;
/** Day (or run) on which something happened first; MAX_DAYS when it never did. */
export interface Outcome {
  firstRun: number; commons: number; firstRare: number; rares: number; firstEpic: number; all: number;
  longestWait: number; coins: number; wild: number;
}

const cfg: EconomyConfig = json.economy;
const machine = json.marbleMachine as MarbleMachineConfig;
const shipped = json.skins as unknown as SkinsConfig;
/** The shipped skins without Epics, plus `epics` test-only ones. */
export const skinsWith = (epics: number): SkinsConfig => ({
  list: [...shipped.list.filter(s => s.tier !== 'epic'), ...Array.from({ length: epics }, (_, i) => ({ id: `epic${i + 1}`,
    tier: 'epic' as const }))],
});

function random(seed: number): () => number { // mulberry32
  let a = seed;
  return () => {
    a |= 0;
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
/** Mangoes of one run: gamma distribution, shape 3. */
const mangoesOf = (r: () => number, mean: number): number =>
  Math.max(1, Math.round(-(Math.log(1 - r()) + Math.log(1 - r()) + Math.log(1 - r())) * mean / 3));

function openMarbles(s: EconomyState, skins: SkinsConfig, rng: ShotRng): EconomyState {
  for (;;) {
    const gift = openGiftEgg(s, cfg, skins, rng);
    if (!gift.ok) break;
    s = gift.state;
  }
  for (;;) {
    const shot = rollEconomyShot(s, machine, cfg, skins, rng);
    if (!shot.ok) return s;
    s = shot.state;
  }
}
function spend(s: EconomyState, day: number, skins: SkinsConfig): EconomyState {
  for (let id = openSkins(s, skins, 'common')[0]; id !== undefined; id = openSkins(s, skins, 'common')[0]) {
    const r = buyCommon(s, id, cfg, skins);
    if (!r.ok) return s; // saves for the next Common
    s = r.state;
  }
  for (const tier of SHARD_TIERS) {
    const target = targetOf(s, skins, tier);
    const r = target === null ? null : buyPack(s, target, day, cfg, skins);
    if (r?.ok) s = r.state;
  }
  return s;
}

/** One player from the first run until every skin is owned. */
export function play(person: Person, skins: SkinsConfig, seed: number): Outcome {
  const roll = random(1000003 * seed), life = random(77 + seed * 9176);
  const rng: ShotRng = { int: n => Math.floor(roll() * n) };
  const at: Partial<Outcome> = {};
  const size = (tier: SkinTier): number => openSkins(defaultSkinState(), skins, tier).length;
  const total = { common: size('common'), rare: size('rare'), epic: size('epic') };
  let s: EconomyState = { ...defaultSkinState(), ...defaultEconomy(), marbles: 0, pity: 0 };
  let day = 0, run = 0, owned = s.ownedSkins.length, lastNew = 0, longestWait = 0;
  const note = (): void => {
    const have = (tier: SkinTier): number => total[tier] - openSkins(s, skins, tier).length;
    if (s.ownedSkins.length > owned) {
      if (at.firstEpic === undefined) longestWait = Math.max(longestWait, run - lastNew);
      owned = s.ownedSkins.length;
      lastNew = run;
      at.firstRun ??= run;
    }
    if (have('common') === total.common) at.commons ??= day;
    if (have('rare') > 0) at.firstRare ??= day;
    if (have('rare') === total.rare) at.rares ??= day;
    if (have('epic') > 0) at.firstEpic ??= day;
    if (have('common') + have('rare') + have('epic') === total.common + total.rare + total.epic) at.all ??= day;
  };
  while (at.all === undefined && day < MAX_DAYS) {
    day++;
    if (life() >= person.dayChance) continue;
    for (let i = 0; i < person.runsPerDay; i++) {
      run++;
      const mangoes = mangoesOf(life, person.mangoes);
      if (run === 1) { // ONB-R15
        s = payRun(s, mangoes, day, cfg).state;
        s = { ...s, marbles: s.marbles + cfg.welcomeMarbles, pity: cfg.welcomePity };
      } else s = settleRun(s, mangoes, day, cfg).state;
      s = spend(openMarbles(s, skins, rng), day, skins);
      note();
    }
  }
  const never = { firstRun: MAX_DAYS, commons: MAX_DAYS, firstRare: MAX_DAYS, rares: MAX_DAYS, firstEpic: MAX_DAYS, all: MAX_DAYS };
  return { ...never, ...at, longestWait, coins: s.coins, wild: s.wild };
}

export const playMany = (person: Person, skins: SkinsConfig, players: number): Outcome[] =>
  Array.from({ length: players }, (_, i) => play(person, skins, i + 1));
export const quantile = (rows: readonly Outcome[], key: keyof Outcome, q = 0.5): number =>
  rows.map(r => r[key]).sort((x, y) => x - y)[Math.floor(rows.length * q)] as number;
