import { describe, expect, it } from 'vitest';
import { createSession } from '../../src/session';
import { processEvents } from '../../src/session/session';
import { memoryStore, SAVE_KEY, type KeyValueStore } from '../../src/meta';
import { playerStore } from '../support/playerStore';
import { loadBalance } from '../support/balance';
import { grantMarbles } from '../support/grantCoins';

const make = (seed = 1) => { const store = playerStore(), balance = loadBalance();
  return { store, balance, session: createSession({ balance, store, newSeed: () => seed, today: () => 20_000, now: () => 0 }) }; };
const stored = (store: KeyValueStore) => JSON.parse(store.get(SAVE_KEY)!).data;

describe('ECO-R2 R3 the first start', () => {
  it('ECO-R2 R3 R25 an empty store: no marbles and a closed machine until the first run is over, then 10 marbles, 30 of 40 and only green eggs', () => {
    const session = createSession({ balance: loadBalance(), store: memoryStore(), newSeed: () => 1, today: () => 20_000, now: () => 0 });
    expect(session.marbleModel()).toMatchObject({ marbles: 0, marbleUnlocked: false });
    session.startRun(1);
    processEvents(session, [{ type: 'died', cause: 'wall', x: 0, y: 0 }]);
    expect(session.marbleModel()).toMatchObject({ marbles: 10, marbleUnlocked: true, eggOdds: { common: 100, rare: 0, epic: 0 } });
    expect(session.save().pity).toBe(30);
  });
  it('ECO-R4 R25 with a first skin the eggs have their real odds', () => {
    const store = playerStore({ ownedSkins: ['snake', 'pup'] });
    const session = createSession({ balance: loadBalance(), store, newSeed: () => 1, today: () => 20_000, now: () => 0 });
    expect(session.marbleModel().eggOdds.common).toBeCloseTo(73.7, 1);
  });
});

describe('MEC-010 session marble machine', () => {
  it('MEC-010-R13 a fresh session shows 0 marbles, the equipped skin and the public odds', () => {
    const m = make().session.marbleModel();
    expect(m).toMatchObject({ marbles: 0, coins: 0, equipped: 'snake', pityLimit: 40 });
    expect(m.odds.map(r => r.percent)).toEqual([30, 17.5, 5, 17.5, 30]);
  });
  it('MEC-010-R12 a shot with no marbles is refused and saves nothing new', () => {
    const { session } = make();
    expect(session.shoot()).toMatchObject({ ok: false, reason: 'marbles' });
    expect(session.save().marbles).toBe(0);
  });
  it('MEC-010-R13 a shot is saved before it returns: marbles, coins and pity are already on disk', () => {
    const { session, store } = make(5);
    grantMarbles(session, store);
    const r = session.shoot();
    expect(r.ok).toBe(true); expect(r.seed).toBe(5);
    if (!r.ok) return;
    expect(stored(store)).toMatchObject({ marbles: 49, coins: r.state.coins, pity: r.state.pity, ownedSkins: r.state.ownedSkins });
    expect(session.marbleModel().coins).toBe(r.state.coins);
  });
  it('MEC-010-R13 the same seed rolls the same slot', () => {
    const slots = [make(9), make(9)].map(({ session, store }) => { grantMarbles(session, store); const r = session.shoot(); return r.ok ? r.slot : -1; });
    expect(slots[0]).toBe(slots[1]);
  });
  it('MEC-010-R11 winning a skin does not change the equipped skin', () => {
    const { session, store } = make(3);
    grantMarbles(session, store, 200); // 200 marbles: pity must hit Mystery within 40 shots
    for (let i = 0; i < 80; i++) session.shoot();
    expect(stored(store).equippedSkin).toBe('snake'); expect(stored(store).ownedSkins.length).toBeGreaterThan(1);
  });
});
