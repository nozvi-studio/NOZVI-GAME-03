// DBG-R9 MM-R54 the forced shot, the odds report, and what the session does with the dial.
import { describe, expect, it } from 'vitest';
import { simulateOdds } from '../../src/debug/odds';
import { createShotDial, forcedShot } from '../../src/debug/shots';
import { rngFrom, seedRng } from '../../src/core/rng';
import { SAVE_KEY } from '../../src/meta';
import { playerStore } from '../support/playerStore';
import { oddsTable, type MarbleState } from '../../src/meta/marbleMachine';
import { createSession } from '../../src/session';
import { loadBalance } from '../support/balance';
import { grantMarbles } from '../support/grantCoins';
import { EPIC_FIXTURE } from '../support/skins';

const b = loadBalance(), cfg = b.marbleMachine, skins = b.skins;
const st = (marbles = 10, pity = 0, owned: string[] = ['snake']): MarbleState =>
  ({ coins: 0, ownedSkins: owned, equippedSkin: 'snake', marbles, pity });
/** An RNG that replays fixed values (clamped to n - 1) then zeros. */
const fixed = (...vals: number[]) => { let i = 0; return { int: (n: number) => Math.min(vals[i++] ?? 0, n - 1) }; };
const live = (seed: number) => rngFrom(seedRng(seed));

describe('MM-R54 forcedShot / simulateOdds', () => {
  it('MM-R54 a forced coins slot pays that pocket, costs a marble and adds 1 pity', () => {
    expect(forcedShot(st(10, 3), cfg, skins, { kind: 'slot', slot: 4 }, fixed())).toEqual({ ok: true, slot: 4,
      reward: { kind: 'coins', amount: cfg.slots[4]!.amount },
      state: { coins: cfg.slots[4]!.amount, ownedSkins: ['snake'], equippedSkin: 'snake', marbles: 9, pity: 4 } });
  });
  it('MM-R54 a forced Mystery slot resolves like a normal Mystery (rarity roll, unowned skin, pity reset)', () => {
    const r = forcedShot(st(10, 7), cfg, skins, { kind: 'slot', slot: 2 }, fixed(0, 0));
    expect(r).toMatchObject({ ok: true, slot: 2, reward: { kind: 'skin', skinId: 'ginger', rarity: 'common' } });
    expect(r.ok && r.state).toMatchObject({ pity: 0, marbles: 9, ownedSkins: ['snake', 'ginger'] });
  });
  it('MM-R54 mystery/skin gives an unowned skin and falls back to another rarity when the rolled one is owned', () => {
    const r = forcedShot(st(10, 5, ['snake', 'ginger', 'pup', 'tuxedo', 'duck', 'frog', 'panda', 'fox', 'pig']), cfg, skins, { kind: 'mystery', outcome: 'skin' }, fixed(0, 0));
    expect(r).toMatchObject({ ok: true, slot: 2, reward: { kind: 'skin', skinId: 'capy', rarity: 'rare' } });
    expect(r.ok && r.state.pity).toBe(0);
  });
  it('MM-R54 mystery/skin with every skin owned returns the duplicate', () => {
    const r = forcedShot(st(10, 5, skins.list.map(p => p.id)), cfg, skins, { kind: 'mystery', outcome: 'skin' }, fixed(0));
    expect(r).toMatchObject({ ok: true, reward: { kind: 'duplicate', rarity: 'common', amount: cfg.duplicateCoins.common } });
  });
  it('MM-R54 mystery/duplicate pays duplicate coins, keeps ownership and resets pity', () => {
    const r = forcedShot(st(10, 9), cfg, skins, { kind: 'mystery', outcome: 'duplicate' }, fixed(0));
    expect(r).toEqual({ ok: true, slot: 2, reward: { kind: 'duplicate', rarity: 'common', amount: cfg.duplicateCoins.common },
      state: { coins: cfg.duplicateCoins.common, ownedSkins: ['snake'], equippedSkin: 'snake', marbles: 9, pity: 0 } });
  });
  it('MM-R54 every force is rejected at 0 marbles like rollShot', () => {
    for (const f of [{ kind: 'slot', slot: 0 }, { kind: 'slot', slot: 2 }, { kind: 'mystery', outcome: 'skin' }, { kind: 'mystery', outcome: 'duplicate' }] as const)
      expect(forcedShot(st(0), cfg, skins, f, fixed())).toEqual({ ok: false, reason: 'marbles' });
  });
  it('MM-R54 an out-of-range or NaN forced slot throws RangeError (debug-only), never a fake "no marbles"', () => {
    for (const slot of [-1, cfg.slots.length, 99, Number.NaN, 1.5])
      expect(() => forcedShot(st(10), cfg, skins, { kind: 'slot', slot }, fixed())).toThrow(RangeError);
  });
  it('MM-R54 simulateOdds runs n rolls on a copy: totals add up, input untouched, observed near expected', () => {
    const s = st(0, 0), before = JSON.stringify(s);
    const rep = simulateOdds(s, cfg, skins, 1000, live(42));
    expect(JSON.stringify(s)).toBe(before);
    expect(rep.rolls).toBe(1000);
    expect(rep.perSlot.reduce((n, p) => n + p.observed, 0)).toBeCloseTo(100);
    expect(rep.perSlot.map(p => p.expected)).toEqual(oddsTable(cfg).map(o => o.percent));
    rep.perSlot.forEach(p => expect(Math.abs(p.observed - p.expected)).toBeLessThan(5));
    expect(rep.mystery.skin + rep.mystery.duplicate).toBe(rep.mystery.common + rep.mystery.rare);
    expect(rep.mystery.skin + rep.mystery.duplicate).toBeCloseTo(rep.perSlot[2]!.observed * 10, 5);
  });
  it('MM-R54 simulateOdds counts pity-forced Mysteries', () => {
    const noMystery = { ...cfg, slots: cfg.slots.map(sl => sl.kind === 'mystery' ? { ...sl, weight: 0 } : sl), weightTotal: cfg.weightTotal - 50 };
    const rep = simulateOdds(st(0), noMystery, skins, 200, live(1));
    expect(rep.pityFired).toBeGreaterThan(0);
  });
});

describe('SKA-R18 Epic skins are shop-only', () => {
  const epicSkins = loadBalance(j => { j.skins.list.push(EPIC_FIXTURE); }).skins;
  const allButEpic = skins.list.map(p => p.id);
  it('SKA-R18 the debug force "Mystery: new skin" never falls back to an Epic skin', () => {
    const r = forcedShot(st(10, 0, allButEpic), cfg, epicSkins, { kind: 'mystery', outcome: 'skin' }, fixed(0, 0));
    expect(r).toMatchObject({ ok: true, reward: { kind: 'duplicate' } });
    expect(r.ok && r.state.ownedSkins).not.toContain('koi');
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
  const otherSlot = (seed: number): number => (plainSlot(seed) + 1) % cfg.slots.length;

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
