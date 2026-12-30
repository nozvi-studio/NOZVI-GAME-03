import { describe, expect, it } from 'vitest';
import { eggOdds, rollEconomyShot, skinRarity, type EconomyShot, type EconomyState, type SkinsConfig } from '../../src/meta';
import { rngFrom, seedRng } from '../../src/core/rng';
import { loadBalance } from '../support/balance';
import { deepFreeze, frozenState } from '../support/economy';
import { fixed } from '../support/rngStub';
import { SHIPPED_ECONOMY as cfg, skinsFixture } from '../support/skins';

const b = loadBalance(), machine = b.marbleMachine;
const withEpic = deepFreeze(skinsFixture(['snake', 'pup', 'fox', 'capy', 'otter', 'koi'], { capy: 'rare', otter: 'rare', koi: 'epic' }));
const noEpic = deepFreeze(skinsFixture(['snake', 'pup', 'fox', 'capy', 'otter'], { capy: 'rare', otter: 'rare' }));
type Paid = Extract<EconomyShot, { ok: true }>;
const paid = (r: EconomyShot): Paid => {
  if (!r.ok) throw new Error(r.reason);
  deepFreeze(r.state);
  return r;
};
/** Roll that lands in the first pocket (10 coins) and in the Mystery pocket. */
const COIN = 0, MYSTERY = 480;
const shoot = (s: EconomyState, skins: SkinsConfig, ...ints: number[]) => paid(rollEconomyShot(s, machine, cfg, skins, fixed(ints).rng));

describe('ECO-R4 the pockets stay', () => {
  it('ECO-R4 without a marble nothing happens', () => {
    expect(rollEconomyShot(frozenState(), machine, cfg, withEpic, fixed([]).rng)).toEqual({ ok: false, reason: 'marbles' });
  });
  it('ECO-R4 a coin pocket pays its amount and counts towards the guarantee', () => {
    const s = frozenState({ marbles: 3, pity: 5 });
    expect(shoot(s, withEpic, COIN)).toEqual({ ok: true, slot: 0, pocket: 'coins', amount: 10, state: { ...s, marbles: 2, pity: 6,
      coins: 10 } });
  });
  it('ECO-R4 the Mystery pocket sets the count to 0, also when a green egg pays coins', () => {
    const s = frozenState({ marbles: 3, pity: 5, ownedSkins: ['snake', 'pup', 'fox'] });
    const r = shoot(s, withEpic, MYSTERY, 0);
    expect(r).toMatchObject({ slot: 2, pocket: 'egg', egg: { colour: 'common', prize: { kind: 'coins', amount: 160 } } });
    expect(r.state).toMatchObject({ marbles: 2, pity: 0, coins: 160 });
  });
  it('ECO-R4 the shot after 39 misses is an egg without a roll for the pocket', () => {
    const f = fixed([0, 0]);
    const r = paid(rollEconomyShot(frozenState({ marbles: 1, pity: machine.pityLimit - 1, ownedSkins: ['snake', 'pup'] }), machine, cfg,
      withEpic, f.rng));
    expect(r.pocket).toBe('egg');
    expect(f.calls[0]).toBe('int(100)'); // the first draw is the colour
  });
  it('ECO-R4 the colour follows the weights: green below 70, purple below 95, gold after', () => {
    const colour = (roll: number, skins: SkinsConfig) => {
      const r = shoot(frozenState({ marbles: 1, ownedSkins: ['snake', 'pup'] }), skins, MYSTERY, roll);
      return r.pocket === 'egg' ? r.egg.rolled : null;
    };
    expect([0, 69, 70, 94, 95, 99].map(n => colour(n, withEpic))).toEqual(['common', 'common', 'rare', 'rare', 'epic', 'epic']);
    expect([0, 69, 70, 94].map(n => colour(n, noEpic))).toEqual(['common', 'common', 'rare', 'rare']);
  });
  it.each([['with an Epic', withEpic], ['without an Epic', noEpic]])('ECO-R4 20,000 eggs match the odds sheet %s', (_name, skins) => {
    const rng = rngFrom(seedRng(2026)), odds = eggOdds(skins, cfg), every = { ...machine, pityLimit: 1 }; // each shot an egg
    const s = frozenState({ marbles: 1, ownedSkins: ['snake', 'pup'] }), hits = { common: 0, rare: 0, epic: 0 }, shots = 20_000;
    for (let i = 0; i < shots; i++) {
      const r = rollEconomyShot(s, every, cfg, skins, rng);
      if (r.ok && r.pocket === 'egg') hits[r.egg.rolled]++;
    }
    for (const tier of ['common', 'rare', 'epic'] as const) expect(Math.abs(100 * hits[tier] / shots - odds[tier])).toBeLessThan(2);
  });
});

describe('ECO-R2 R3 the first egg', () => {
  const welcome = frozenState({ marbles: cfg.welcomeMarbles, pity: cfg.welcomePity });
  it('ECO-R2 R3 1,000 new players: a green egg with a new Common within the welcome marbles', () => {
    for (let seed = 0; seed < 1000; seed++) {
      const rng = rngFrom(seedRng(seed));
      let s = welcome, first: Paid | null = null;
      while (s.marbles > 0 && first?.pocket !== 'egg') {
        first = paid(rollEconomyShot(s, machine, cfg, b.skins, rng));
        s = first.state;
      }
      if (first?.pocket !== 'egg' || first.egg.prize.kind !== 'skin') throw new Error(`seed ${seed}: no first skin`);
      expect(first.egg).toMatchObject({ rolled: 'common', colour: 'common' });
      expect(first.egg.prize.skinId).not.toBe('snake');
      expect(skinRarity(b.skins, first.egg.prize.skinId)).toBe('common');
    }
  });
  it('ECO-R2 14 misses, then the 15th marble is the egg', () => {
    let s = welcome;
    for (let i = 0; i < 14; i++) {
      const r = shoot(s, b.skins, COIN);
      expect(r.pocket).toBe('coins');
      s = r.state;
    }
    expect(s).toMatchObject({ marbles: 1, pity: 39 });
    expect(shoot(s, b.skins, COIN).pocket).toBe('egg');
  });
  it('ECO-R3 with only the starter skin no colour is drawn', () => {
    const f = fixed([MYSTERY, 1]);
    const r = paid(rollEconomyShot(frozenState({ marbles: 1 }), machine, cfg, withEpic, f.rng));
    expect(r).toMatchObject({ egg: { rolled: 'common', prize: { kind: 'skin', skinId: 'fox' } } });
    expect(f.calls).toEqual([`int(${machine.weightTotal})`, 'int(2)']);
  });
});

describe('ECO-R5 a colour completes in the middle of ten marbles', () => {
  it.each([
    ['turns gold while an Epic is open', withEpic, { colour: 'epic', prize: { kind: 'shards', gain: { skinId: 'koi' } } }],
    ['gives "?" without an Epic', noEpic, { colour: 'rare', prize: { kind: 'wild', amount: 10, total: 10 } }],
  ] as const)('ECO-R5 a later purple egg %s', (_name, skins, later) => {
    const PURPLE = 70;
    const { rng } = fixed([COIN, COIN, MYSTERY, PURPLE, COIN, COIN, MYSTERY, PURPLE, COIN, COIN, COIN]);
    let s = frozenState({ marbles: 10, ownedSkins: ['snake', 'pup', 'otter'], shards: { capy: 70 } });
    const shots: Paid[] = [];
    for (let i = 0; i < 10; i++) {
      const r = paid(rollEconomyShot(s, machine, cfg, skins, rng));
      shots.push(r);
      s = r.state;
    }
    expect(shots[2]).toMatchObject({ pocket: 'egg', egg: { colour: 'rare', prize: { kind: 'shards', gain: { skinId: 'capy',
      unlocked: true } } } });
    expect(shots[5]).toMatchObject({ pocket: 'egg', egg: { rolled: 'rare', ...later } });
    expect(s).toMatchObject({ marbles: 0, pity: 4, coins: 80 });
    expect(s.ownedSkins).toEqual(['snake', 'pup', 'otter', 'capy']);
  });
});

describe('MEC-010 the machine over many shots', () => {
  const live = (seed: number) => rngFrom(seedRng(seed));
  const run = (seed: number, shots: number, limit = machine.pityLimit, skins: SkinsConfig = b.skins): Paid[] => {
    const rng = live(seed), out: Paid[] = [];
    let s: EconomyState = frozenState({ marbles: shots });
    for (let i = 0; i < shots; i++) {
      const r = rollEconomyShot(s, { ...machine, pityLimit: limit }, cfg, skins, rng);
      if (!r.ok) throw new Error('out of marbles');
      out.push(r);
      s = r.state;
    }
    return out;
  };
  it('MEC-010-R10 weights map onto slots in order (300 | 175 | 50 | 175 | 300)', () => {
    const slots = [0, 299, 300, 474, 475, 524, 525, 699, 700, 999].map(n => shoot(frozenState({ marbles: 1 }), b.skins, n).slot);
    expect(slots).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
  it('MEC-010-R10 the same seed gives the same 200 shots', () => {
    expect(run(7, 200)).toEqual(run(7, 200));
    expect(run(7, 200)).not.toEqual(run(8, 200));
  });
  it('MEC-010-R10 measured slot frequencies match the published weights (guarantee off)', () => {
    const shots = 100_000, hits = [0, 0, 0, 0, 0];
    for (const r of run(12345, shots, Number.MAX_SAFE_INTEGER)) hits[r.slot]!++;
    hits.forEach((n, i) => expect(Math.abs(n / shots - machine.slots[i]!.weight / machine.weightTotal)).toBeLessThan(0.01));
  });
  it('MEC-010-R11 an egg comes at least every pityLimit shots', () => {
    let since = 0, worst = 0;
    for (const r of run(99, 50_000)) {
      since = r.pocket === 'coins' ? since + 1 : 0;
      worst = Math.max(worst, since);
    }
    expect(worst).toBeLessThanOrEqual(machine.pityLimit - 1);
  });
  it('SKA-R18 ECO-R4 the shipped machine completes the shop; every skin it gives is in the list', () => {
    const shots = run(7, 12_000), last = shots.at(-1)!.state;
    expect(b.skins.list.filter(k => k.tier === 'epic')).toEqual([]);
    expect([...last.ownedSkins].sort()).toEqual(b.skins.list.map(k => k.id).sort());
  });
  it('SKA-R18 ECO-R5 an Epic is never won whole: it comes with its last shards', () => {
    for (const r of run(11, 6000, machine.pityLimit, withEpic))
      if (r.pocket === 'egg' && r.egg.prize.kind === 'skin') expect(skinRarity(withEpic, r.egg.prize.skinId)).toBe('common');
  });
});
