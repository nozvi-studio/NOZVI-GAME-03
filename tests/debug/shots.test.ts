// DBG-R9 MM-R54 the forced shot, the odds report, and what the session does with the dial.
import { describe, expect, it } from 'vitest';
import { simulateOdds } from '../../src/debug/odds';
import { createShotDial, forcedShot, type EggWish, type ShotForce } from '../../src/debug/shots';
import { rngFrom, seedRng } from '../../src/core/rng';
import { SAVE_KEY, type EconomyState } from '../../src/meta';
import { playerStore } from '../support/playerStore';
import { oddsTable } from '../../src/meta/marbleMachine';
import { createSession } from '../../src/session';
import { loadBalance } from '../support/balance';
import { grantMarbles } from '../support/grantCoins';
import { frozenState } from '../support/economy';

const b = loadBalance(), machine = b.marbleMachine, eco = b.economy, skins = b.skins;
const ids = skins.list.map(p => p.id), commons = skins.list.filter(p => p.tier === 'common').map(p => p.id);
const st = (marbles = 10, pity = 0, patch: Partial<EconomyState> = {}): EconomyState => frozenState({ marbles, pity, ...patch });
/** An RNG that replays fixed values (clamped to n - 1) then zeros. */
const fixed = (...vals: number[]) => { let i = 0; return { int: (n: number) => Math.min(vals[i++] ?? 0, n - 1) }; };
const live = (seed: number) => rngFrom(seedRng(seed));
const force = (s: EconomyState, f: ShotForce, ...vals: number[]) => forcedShot(s, machine, eco, skins, f, fixed(...vals));
const wish = (s: EconomyState, egg: EggWish) => {
  const r = force(s, { kind: 'egg', egg });
  if (!r.ok || r.pocket !== 'egg') throw new Error('no egg');
  return r;
};

describe('MM-R54 forcedShot / simulateOdds', () => {
  it('MM-R54 a forced coins slot pays that pocket, costs a marble and adds 1 pity', () => {
    const s = st(10, 3), amount = machine.slots[4]!.amount;
    expect(force(s, { kind: 'slot', slot: 4 })).toEqual({ ok: true, slot: 4, pocket: 'coins', amount,
      state: { ...s, coins: amount, marbles: 9, pity: 4 } });
  });
  it('MM-R54 ECO-R4 a forced egg pocket is a normal egg: a drawn colour, one marble, the guarantee starts again', () => {
    const r = force(st(10, 7), { kind: 'slot', slot: 2 });
    expect(r).toMatchObject({ ok: true, slot: 2, pocket: 'egg', egg: { colour: 'common', prize: { kind: 'skin', skinId: 'ginger' } } });
    expect(r.ok && r.state).toMatchObject({ pity: 0, marbles: 9, ownedSkins: ['snake', 'ginger'] });
  });
  it.each(['common', 'rare', 'epic'] as const)('MM-R54 ECO-R5 a wished colour is opened by the real rules: %s', colour => {
    const r = wish(st(10, 5, { ownedSkins: ['snake', 'pup'] }), colour);
    expect(r).toMatchObject({ slot: 2, egg: { rolled: colour, colour } });
    expect(r.state).toMatchObject({ marbles: 9, pity: 0 });
  });
  it('MM-R54 ECO-R8 "completes a skin" gives the last pack of the chosen Rare', () => {
    const r = wish(st(10, 0, { collect: { rare: 'otter', epic: null }, shards: { capy: 30 } }), 'unlock');
    expect(r.egg.prize).toMatchObject({ kind: 'shards', gain: { skinId: 'otter', from: 70, to: 80, unlocked: true } });
    expect(r.state).toMatchObject({ ownedSkins: ['snake', 'otter'], shards: { capy: 30 }, marbles: 9 });
  });
  it('MM-R54 "completes a skin" with every skin owned is a purple egg as it comes', () => {
    expect(wish(st(10, 0, { ownedSkins: ids }), 'unlock').egg.prize.kind).toBe('wild');
  });
  it('MM-R54 ECO-R5 "?" and coins come although skins are open, and nothing else changes', () => {
    const s = st(10, 9, { shards: { otter: 20 }, wild: 30, coins: 5 });
    const w = wish(s, 'wild'), c = wish(s, 'coins');
    expect(w.egg.prize).toEqual({ kind: 'wild', amount: 10, total: 40 });
    expect(w.state).toEqual({ ...s, marbles: 9, pity: 0, wild: 40 });
    expect(c.egg.prize).toEqual({ kind: 'coins', amount: 160, reason: 'complete' });
    expect(c.state).toEqual({ ...s, marbles: 9, pity: 0, coins: 165 });
  });
  it('MM-R54 every force is rejected at 0 marbles like a rolled shot', () => {
    for (const f of [{ kind: 'slot', slot: 0 }, { kind: 'slot', slot: 2 }, { kind: 'egg', egg: 'unlock' }, { kind: 'egg', egg: 'coins' }] as const)
      expect(force(st(0), f)).toEqual({ ok: false, reason: 'marbles' });
  });
  it('MM-R54 an out-of-range or NaN forced slot throws RangeError (debug-only), never a fake "no marbles"', () => {
    for (const slot of [-1, machine.slots.length, 99, Number.NaN, 1.5]) expect(() => force(st(10), { kind: 'slot', slot })).toThrow(RangeError);
  });
  it('MM-R54 simulateOdds runs n rolls on a copy: totals add up, input untouched, observed near expected', () => {
    const rep = simulateOdds(st(0), machine, eco, skins, 1000, live(42)); // the state is frozen
    const eggs = Object.values(rep.prizes).reduce((a, n) => a + n, 0);
    expect(rep.rolls).toBe(1000);
    expect(rep.perSlot.reduce((n, p) => n + p.observed, 0)).toBeCloseTo(100);
    expect(rep.perSlot.map(p => p.expected)).toEqual(oddsTable(machine).map(o => o.percent));
    rep.perSlot.forEach(p => expect(Math.abs(p.observed - p.expected)).toBeLessThan(5));
    expect(eggs).toBe(Object.values(rep.colours).reduce((a, n) => a + n, 0));
    expect(eggs).toBeCloseTo(rep.perSlot[2]!.observed * 10, 5);
  });
  it('MM-R54 simulateOdds counts pity-forced eggs', () => {
    const slots = machine.slots.map(sl => sl.kind === 'mystery' ? { ...sl, weight: 0 } : sl);
    const rep = simulateOdds(st(0), { ...machine, slots, weightTotal: machine.weightTotal - 50 }, eco, skins, 200, live(1));
    expect(rep.pityFired).toBeGreaterThan(0);
  });
  it('MM-R54 ECO-R5 a full set of Commons pays coins for a green egg', () => {
    expect(wish(st(10, 0, { ownedSkins: commons }), 'common').egg.prize).toMatchObject({ kind: 'coins', amount: 160 });
  });
});

describe('MM-R54 the session shoots with the dial', () => {
  const make = (seed: number) => {
    const store = playerStore(), dial = createShotDial();
    const session = createSession({ balance: loadBalance(), store, newSeed: () => seed, today: () => 20_000, now: () => 0, shots: dial.source });
    return { store, dial, session, stored: () => JSON.parse(store.get(SAVE_KEY)!).data };
  };
  // The plain roll at this seed, so a forced slot can differ from it (a force that equals the plain roll proves nothing).
  const plainSlot = (seed: number): number => {
    const p = make(seed); grantMarbles(p.session, p.store);
    const r = p.session.shoot();
    return r.ok ? r.slot : -1;
  };
  const otherSlot = (seed: number): number => (plainSlot(seed) + 1) % machine.slots.length;

  it('MM-R54 a force applies to the next shot only, persists it and still returns the seed', () => {
    const { session, store, dial, stored } = make(5);
    const forced = otherSlot(5);
    grantMarbles(session, store);
    dial.force = { kind: 'slot', slot: forced };
    const r = session.shoot();
    expect(r).toMatchObject({ ok: true, slot: forced, seed: 5 });
    expect(stored().marbles).toBe(r.ok ? r.state.marbles : -1);
    const again = session.shoot();
    expect(again.ok && again.slot).toBe(plainSlot(5));
    expect(dial.force).toBeNull();
  });
  it('MM-R54 a force survives a refused shot (0 marbles) until a paid shot uses it', () => {
    const { session, store, dial } = make(1);
    dial.force = { kind: 'slot', slot: 0 };
    expect(session.shoot()).toMatchObject({ ok: false });
    grantMarbles(session, store);
    expect(session.shoot()).toMatchObject({ ok: true, slot: 0 });
  });
  it('MM-R54 clearing the dial gives the plain roll', () => {
    const { session, store, dial } = make(5);
    grantMarbles(session, store);
    dial.force = { kind: 'slot', slot: otherSlot(5) };
    dial.force = null;
    const a = session.shoot();
    expect(a.ok && a.slot).toBe(plainSlot(5));
  });
});
