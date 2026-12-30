// DBG-R10 the odds a tester sets: weights per pocket and what an egg holds, for every shot until they are reset.
import { describe, expect, it } from 'vitest';
import { rngFrom, seedRng } from '../../src/core/rng';
import { simulateOdds } from '../../src/debug/odds';
import { createShotDial } from '../../src/debug/shots';
import { rollEconomyShot, type EconomyState, type ShotRng } from '../../src/meta';
import { loadBalance } from '../support/balance';
import { frozenState } from '../support/economy';

const b = loadBalance(), cfg = b.marbleMachine, eco = b.economy, skins = b.skins;
const st = (pity = 0): EconomyState => frozenState({ marbles: 9999, pity });
const shoot = (dial: ReturnType<typeof createShotDial>, s: EconomyState, rng: ShotRng) => dial.source(s, cfg, eco, skins, rng);
const live = (seed: number) => rngFrom(seedRng(seed));
const only = (slot: number): number[] => cfg.slots.map((_, i) => (i === slot ? 100 : 0));
const slots = (dial: ReturnType<typeof createShotDial>, n = 200, pity = 0): Set<number> => {
  const rng = live(3), seen = new Set<number>();
  for (let i = 0; i < n; i++) { const r = shoot(dial, st(pity), rng); if (r.ok) seen.add(r.slot); }
  return seen;
};

describe('DBG-R10 the odds dial', () => {
  it('DBG-R10 untouched it is the real roll, shot for shot', () => {
    const dial = createShotDial(), a = live(5), c = live(5);
    expect(dial.changed).toBe(false);
    for (let i = 0; i < 50; i++) expect(shoot(dial, st(i), a)).toEqual(rollEconomyShot(st(i), cfg, eco, skins, c));
  });
  it('DBG-R10 only eggs: every shot is an egg, not just the next one', () => {
    const dial = createShotDial();
    dial.weights = only(2);
    expect(dial.changed).toBe(true);
    expect([...slots(dial)]).toEqual([2]);
  });
  it('DBG-R10 no eggs means none, not even the guaranteed one', () => {
    const dial = createShotDial();
    dial.weights = cfg.slots.map(s => (s.kind === 'mystery' ? 0 : s.weight));
    expect(slots(dial, 200, cfg.pityLimit).has(2)).toBe(false);
  });
  it('DBG-R10 all weights at zero fall back to the real odds', () => {
    const dial = createShotDial();
    dial.weights = cfg.slots.map(() => 0);
    expect(dial.changed).toBe(false);
    expect(slots(dial).size).toBeGreaterThan(2);
  });
  it('DBG-R10 what an egg holds can be fixed: a colour, the last pack, "?" or coins', () => {
    const dial = createShotDial();
    dial.weights = only(2);
    for (const [egg, kind] of [['common', 'skin'], ['rare', 'shards'], ['unlock', 'shards'], ['wild', 'wild'], ['coins', 'coins']] as const) {
      dial.egg = egg;
      for (let i = 0; i < 20; i++) expect(shoot(dial, st(), live(i))).toMatchObject({ slot: 2, egg: { prize: { kind } } });
    }
  });
  it('DBG-R10 a forced next shot wins over the odds once; reset clears all', () => {
    const dial = createShotDial();
    dial.weights = only(2);
    dial.force = { kind: 'slot', slot: 0 };
    expect(shoot(dial, st(), live(1))).toMatchObject({ slot: 0 });
    expect(shoot(dial, st(), live(1))).toMatchObject({ slot: 2 });
    dial.egg = 'unlock'; dial.force = { kind: 'slot', slot: 1 };
    dial.reset();
    expect([dial.weights, dial.egg, dial.force, dial.changed]).toEqual([null, 'normal', null, false]);
  });
  it('DBG-R10 the roll report uses the dial, and says what it expects', () => {
    const dial = createShotDial();
    dial.weights = [100, 0, 100, 0, 0];
    const rep = simulateOdds(st(), dial.config(cfg), eco, skins, 1000, live(2), dial.roll);
    expect(rep.perSlot.map(p => p.expected)).toEqual([50, 0, 50, 0, 0]);
    expect(Math.abs(rep.perSlot[2]!.observed - 50)).toBeLessThan(6);
    expect(rep.pityFired).toBe(0);
  });
});
