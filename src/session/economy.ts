// Commands of economy v2 over the save: ECO-R7, R9, R11..R13, R17, R20.
// The game calls none of them yet; step 2 of the design moves the screens over.
import { rngFrom, seedRng, type Balance } from '../core/index';
import {
  buyCommon, buyPack, exchangeWild, openGiftEgg, repairDays, rollEconomyShot, setCollect,
} from '../meta/index';
import type { EconomyShot, EconomyState, SaveDataV2, ShardGain, ShopRefusal, ShopResult } from '../meta/index';

export type ShopAnswer = { ok: true; gain: ShardGain | null } | { ok: false; reason: ShopRefusal };
export interface EconomyCommands {
  view(): Readonly<EconomyState>;
  shoot(): EconomyShot & { seed: number };
  openGiftEgg(): ReturnType<typeof openGiftEgg>;
  buyCommon(id: string): ShopAnswer;
  buyPack(id: string): ShopAnswer;
  exchange(id: string): ShopAnswer;
  setCollect(id: string): ShopAnswer;
  /** ECO-R20 repairs days the clock had set forward, and saves them. */
  refreshDays(): void;
}
export interface EconomyIo {
  read(): SaveDataV2; write(d: SaveDataV2): void;
  /** ECO-R19 day number of the local date. */
  today(): number;
  newSeed(): number; balance: Balance;
}

export const economyStateOf = (d: SaveDataV2): EconomyState => ({
  coins: d.coins, ownedSkins: d.ownedSkins, equippedSkin: d.equippedSkin, marbles: d.marbles, pity: d.pity,
  mangoCarry: d.mangoCarry, shards: d.shards, collect: d.collect, wild: d.wild, packDay: d.packDay,
  giftStep: d.giftStep, giftDay: d.giftDay, giftEggs: d.giftEggs,
});

export function createEconomy(io: EconomyIo): EconomyCommands {
  const { economy: cfg, skins, marbleMachine } = io.balance;
  // ECO-R7, R20 days first, then the rule on the current save (a double tap is refused here), then at most one write. A repaired day
  // is saved even when the rule refuses: without that the next real day would be refused too.
  function run<R extends { ok: true; state: EconomyState } | { ok: false }>(rule: (s: EconomyState, today: number) => R): R {
    const data = io.read(), before = economyStateOf(data), today = io.today();
    const repaired = repairDays(before, today);
    const result = rule(repaired, today);
    const next = result.ok ? result.state : repaired;
    if (next !== before) io.write({ ...data, ...next });
    return structuredClone(result); // the caller gets a copy: only commands change the save
  }
  const shop = (rule: (s: EconomyState, today: number) => ShopResult): ShopAnswer => {
    const r = run(rule);
    return r.ok ? { ok: true, gain: r.gain } : r;
  };
  return {
    view: () => structuredClone(economyStateOf(io.read())),
    shoot() {
      const seed = io.newSeed();
      return { ...run(s => rollEconomyShot(s, marbleMachine, cfg, skins, rngFrom(seedRng(seed)))), seed };
    },
    openGiftEgg: () => run(s => openGiftEgg(s, cfg, skins, rngFrom(seedRng(io.newSeed())))),
    buyCommon: id => shop(s => buyCommon(s, id, cfg, skins)),
    buyPack: id => shop((s, today) => buyPack(s, id, today, cfg, skins)),
    exchange: id => shop(s => exchangeWild(s, id, cfg, skins)),
    setCollect: id => shop(s => setCollect(s, id, skins)),
    refreshDays: () => { run(state => ({ ok: true as const, state })); },
  };
}
