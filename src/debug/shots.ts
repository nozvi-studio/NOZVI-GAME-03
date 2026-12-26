// MM-R54 / DBG-R10 the forced shot and the tester's odds, with the state rules of a rolled shot.
import {
  resolveMystery, rollShot, type MarbleMachineConfig, type MarbleState, type MysteryMode, type ShotResult, type ShotRng, type SkinsConfig,
} from '../meta';
import type { ShotSource } from '../session';

export type ShotForce = { kind: 'slot'; slot: number } | { kind: 'mystery'; outcome: 'skin' | 'duplicate' };

// Marble paid, pity rules, then coins / skin / duplicate, as rollShot does.
export function forcedShot(state: MarbleState, cfg: MarbleMachineConfig, skins: SkinsConfig, force: ShotForce, rng: ShotRng): ShotResult {
  if (force.kind === 'slot' && !(Number.isInteger(force.slot) && force.slot >= 0 && force.slot < cfg.slots.length))
    throw new RangeError(`forced slot ${force.slot} is not a pocket`); // a bad force is a caller bug, not a game outcome
  if (state.marbles < cfg.shotCost) return { ok: false, reason: 'marbles' };
  const marbles = state.marbles - cfg.shotCost;
  const mystery = cfg.slots.findIndex(s => s.kind === 'mystery');
  if (force.kind === 'mystery') return resolveMystery(state, marbles, mystery, cfg, skins, rng, force.outcome);
  const chosen = cfg.slots[force.slot] as MarbleMachineConfig['slots'][number];
  if (chosen.kind === 'mystery') return resolveMystery(state, marbles, force.slot, cfg, skins, rng, 'normal');
  return { ok: true, slot: force.slot, reward: { kind: 'coins', amount: chosen.amount },
    state: { ...state, marbles, coins: state.coins + chosen.amount, pity: state.pity + 1 } };
}

/** Holds what a tester asked of the marble machine; `source` is what the session shoots with. */
export interface ShotDial {
  /** For the next paid shot only. */
  force: ShotForce | null;
  /** DBG-R10 a weight per pocket for every shot; null = the real odds. */
  weights: number[] | null;
  /** DBG-R10 what an egg holds. */
  egg: MysteryMode;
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
  const roll: ShotSource = (state, cfg, skins, rng) => {
    const r = rollShot(state, dial.config(cfg), skins, rng);
    if (!r.ok || r.reward.kind === 'coins' || dial.egg === 'normal') return r;
    return resolveMystery(state, state.marbles - cfg.shotCost, r.slot, cfg, skins, rng, dial.egg);
  };
  const dial: ShotDial = {
    force: null,
    weights: null,
    egg: 'normal',
    roll,
    source: (state, cfg, skins, rng) => {
      const r = dial.force ? forcedShot(state, cfg, skins, dial.force, rng) : roll(state, cfg, skins, rng);
      if (r.ok) dial.force = null; // a force applies to one paid shot only
      return r;
    },
    config: cfg => {
      const { weights } = dial, total = sum();
      if (!weights || total <= 0) return cfg;
      return { ...cfg, slots: cfg.slots.map((s, i) => ({ ...s, weight: weights[i] ?? 0 })), weightTotal: total, pityLimit: Infinity };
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
