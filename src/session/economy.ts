// The commands that change money, shards and skins, over the save: ECO-R7, R9, R11..R13, R17, R20. The session forwards them.
import { rngFrom, seedRng, type Balance } from '../core/index';
import {
  buyCommon, buyPack, exchangeWild, openGiftEgg, repairDays, rollEconomyShot, setCollect,
} from '../meta/index';
import type { EconomyShot, EconomyState, SaveDataV2, ShardGain, ShopRefusal, ShopResult } from '../meta/index';

export type ShopAnswer = { ok: true; gain: ShardGain | null } | { ok: false; reason: ShopRefusal };
/** Resolves one paid shot; the real rules unless the debug build passes another source (DBG-R3). */
export type ShotSource = typeof rollEconomyShot;
/** MM-R13 `seed` drove the roll and supplies the physics seed of the marble. */
export type SessionShot = EconomyShot & { seed: number };
export interface EconomyCommands {
  view(): Readonly<EconomyState>;
  shoot(): SessionShot;
  openGiftEgg(): ReturnType<typeof openGiftEgg>;
  buyCommon(id: string): ShopAnswer;
  buyPack(id: string): ShopAnswer;
  exchange(id: string): ShopAnswer;
  setCollect(id: string): ShopAnswer;
  /** ECO-R20 repairs days the clock had set forward, and saves them. */
  refreshDays(): number;
}
export interface EconomyIo {
  read(): SaveDataV2; write(d: SaveDataV2): void;
  /** ECO-R19 day number of the local date. */
  today(): number;
  newSeed(): number; balance: Balance;
  shots?: ShotSource;
}

export const economyStateOf = (d: SaveDataV2): EconomyState => ({
  coins: d.coins, ownedSkins: d.ownedSkins, equippedSkin: d.equippedSkin, marbles: d.marbles, pity: d.pity,
  mangoCarry: d.mangoCarry, shards: d.shards, collect: d.collect, wild: d.wild, packDay: d.packDay,
  giftStep: d.giftStep, giftDay: d.giftDay, giftEggs: d.giftEggs,
});

export function createEconomy(io: EconomyIo): EconomyCommands {
  const { economy: cfg, skins, marbleMachine } = io.balance, shots = io.shots ?? rollEconomyShot;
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
      return { ...run(s => shots(s, marbleMachine, cfg, skins, rngFrom(seedRng(seed)))), seed };
    },
    openGiftEgg: () => run(s => openGiftEgg(s, cfg, skins, rngFrom(seedRng(io.newSeed())))),
    buyCommon: id => shop(s => buyCommon(s, id, cfg, skins)),
    buyPack: id => shop((s, today) => buyPack(s, id, today, cfg, skins)),
    exchange: id => shop(s => exchangeWild(s, id, cfg, skins)),
    setCollect: id => shop(s => setCollect(s, id, skins)),
    refreshDays() {
      run(state => ({ ok: true as const, state }));
      return io.today();
    },
  };
}
