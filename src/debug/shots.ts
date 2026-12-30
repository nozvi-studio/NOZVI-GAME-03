// MM-R54 / DBG-R10 the forced shot and the tester's odds, with the state rules of a rolled shot.
import {
  addPack, openEgg, rollEconomyShot, targetOf,
  type EconomyConfig, type EconomyShot, type EconomyState, type MarbleMachineConfig, type ShardTier, type ShotRng, type SkinsConfig,
  type SkinTier,
} from '../meta';
import type { ShotSource } from '../session';

/** What an egg holds: by the odds, of one colour, or one of the rare results: shards that complete a skin, "?" shards, coins. */
export type EggWish = 'normal' | SkinTier | 'unlock' | 'wild' | 'coins';
export type ShotForce = { kind: 'slot'; slot: number } | { kind: 'egg'; egg: EggWish };
type Rules = readonly [machine: MarbleMachineConfig, cfg: EconomyConfig, skins: SkinsConfig];

/** ECO-R8 the state in which the next purple (or gold) egg completes its skin; null when every such skin is owned. */
function beforeUnlock(s: EconomyState, cfg: EconomyConfig, skins: SkinsConfig): { state: EconomyState; tier: ShardTier } | null {
  for (const tier of ['rare', 'epic'] as const) {
    const id = targetOf(s, skins, tier);
    if (id === null) continue;
    let state = s;
    for (let next = addPack(state, id, cfg, skins); !next.gain.unlocked; next = addPack(state, id, cfg, skins)) state = next.state;
    return { state, tier };
  }
  return null;
}

/** A paid egg that holds what was wished; `s` is the state after the marble was paid. */
function wishedEgg(s: EconomyState, slot: number, wish: EggWish, [machine, cfg, skins]: Rules, rng: ShotRng): EconomyShot {
  const done = ({ state, egg }: ReturnType<typeof openEgg>): EconomyShot => ({ ok: true, slot, pocket: 'egg', egg, state });
  const open = (state: EconomyState, colour: SkinTier) => openEgg(state, colour, 'machine', cfg, skins, rng);
  if (wish === 'normal') { // the guarantee turns any roll into an egg of a drawn colour
    const sure = { ...s, marbles: s.marbles + machine.shotCost, pity: machine.pityLimit };
    const r = rollEconomyShot(sure, machine, cfg, skins, rng);
    return r.ok ? { ...r, slot } : r;
  }
  if (wish === 'unlock') {
    const near = beforeUnlock(s, cfg, skins);
    return done(near ? open(near.state, near.tier) : open(s, 'rare'));
  }
  if (wish !== 'wild' && wish !== 'coins') return done(open(s, wish));
  // ECO-R5 a complete colour pays "?" or coins: open the egg as if everything were owned, and keep only what it pays
  const { egg, state } = open({ ...s, ownedSkins: skins.list.map(k => k.id) }, wish === 'wild' ? 'rare' : 'common');
  return done({ egg, state: { ...s, coins: state.coins, wild: state.wild } });
}

// Marble paid, pity rules, then coins or an egg, as rollEconomyShot does.
export function forcedShot(
  s: EconomyState, machine: MarbleMachineConfig, cfg: EconomyConfig, skins: SkinsConfig, force: ShotForce, rng: ShotRng,
): EconomyShot {
  if (force.kind === 'slot' && !(Number.isInteger(force.slot) && force.slot >= 0 && force.slot < machine.slots.length))
    throw new RangeError(`forced slot ${force.slot} is not a pocket`); // a bad force is a caller bug, not a game outcome
  if (s.marbles < machine.shotCost) return { ok: false, reason: 'marbles' };
  const paid: EconomyState = { ...s, marbles: s.marbles - machine.shotCost };
  const slot = force.kind === 'slot' ? force.slot : machine.slots.findIndex(p => p.kind === 'mystery');
  const { kind, amount } = machine.slots[slot] as MarbleMachineConfig['slots'][number];
  if (kind === 'coins')
    return { ok: true, slot, pocket: 'coins', amount, state: { ...paid, coins: s.coins + amount, pity: s.pity + 1 } };
  return wishedEgg({ ...paid, pity: 0 }, slot, force.kind === 'egg' ? force.egg : 'normal', [machine, cfg, skins], rng);
}

/** Holds what a tester asked of the marble machine; `source` is what the session shoots with. */
export interface ShotDial {
  /** For the next paid shot only. */
  force: ShotForce | null;
  /** DBG-R10 a weight per pocket for every shot; null = the real odds. */
  weights: number[] | null;
  /** DBG-R10 what every egg holds. */
  egg: EggWish;
  readonly source: ShotSource;
  /** A shot by the odds of the dial, without the force. */
  readonly roll: ShotSource;
  /** The machine as the dial has it: with other weights nothing is guaranteed, so "no eggs" means none. */
  config(cfg: MarbleMachineConfig): MarbleMachineConfig;
  /** The odds are not the real ones. */
  readonly changed: boolean;
  reset(): void;
}

export function createShotDial(): ShotDial {
  const sum = (): number => dial.weights?.reduce((a, w) => a + w, 0) ?? 0;
  const roll: ShotSource = (state, machine, cfg, skins, rng) => {
    const r = rollEconomyShot(state, dial.config(machine), cfg, skins, rng);
    if (!r.ok || r.pocket === 'coins' || dial.egg === 'normal') return r;
    return forcedShot(state, machine, cfg, skins, { kind: 'egg', egg: dial.egg }, rng);
  };
  const dial: ShotDial = {
    force: null,
    weights: null,
    egg: 'normal',
    roll,
    source: (state, machine, cfg, skins, rng) => {
      const r = dial.force ? forcedShot(state, machine, cfg, skins, dial.force, rng) : roll(state, machine, cfg, skins, rng);
      if (r.ok) dial.force = null; // a force applies to one paid shot only
      return r;
    },
    config: machine => {
      const { weights } = dial, total = sum();
      if (!weights || total <= 0) return machine;
      return { ...machine, slots: machine.slots.map((s, i) => ({ ...s, weight: weights[i] ?? 0 })), weightTotal: total, pityLimit: Infinity };
    },
    get changed() { return sum() > 0 || dial.egg !== 'normal'; },
    reset: () => {
      dial.force = null;
      dial.weights = null;
      dial.egg = 'normal';
    },
  };
  return dial;
}
