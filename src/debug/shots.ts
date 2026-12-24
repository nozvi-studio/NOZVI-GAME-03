// MM-R54 the forced shot: the next paid shot gives what was asked for, with the state rules of a rolled one.
import {
  resolveMystery, rollShot, type MarbleMachineConfig, type MarbleState, type ShotResult, type ShotRng, type SkinsConfig,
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

/** Holds the pending force; `source` is what the session shoots with. */
export interface ShotDial { force: ShotForce | null; source: ShotSource }

export function createShotDial(): ShotDial {
  const dial: ShotDial = {
    force: null,
    source: (state, cfg, skins, rng) => {
      const r = dial.force ? forcedShot(state, cfg, skins, dial.force, rng) : rollShot(state, cfg, skins, rng);
      if (r.ok) dial.force = null; // a force applies to one paid shot only
      return r;
    },
  };
  return dial;
}
