import { describe, expect, it } from 'vitest';
import { createSession } from '../../src/session';
import { memoryStore, SAVE_KEY } from '../../src/meta';
import { loadBalance } from '../support/balance';

const make = (seed = 1) => { const store = memoryStore(), balance = loadBalance();
  return { store, balance, session: createSession({ balance, store, newSeed: () => seed, now: () => 0 }) }; };
const stored = (store: ReturnType<typeof memoryStore>) => JSON.parse(store.get(SAVE_KEY)!).data;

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
  it('MEC-010-R13 the debug grant adds balance.marbleMachine.debugMarbles and saves', () => {
    const { session, store, balance } = make();
    session.debugAddMarbles();
    expect(session.marbleModel().marbles).toBe(balance.marbleMachine.debugMarbles);
    expect(stored(store).marbles).toBe(balance.marbleMachine.debugMarbles);
  });
  it('MEC-010-R13 a shot is saved before it returns: marbles, coins and pity are already on disk', () => {
    const { session, store, balance } = make(5);
    session.debugAddMarbles();
    const r = session.shoot();
    expect(r.ok).toBe(true); expect(r.seed).toBe(5);
    if (!r.ok) return;
    expect(stored(store)).toMatchObject({ marbles: balance.marbleMachine.debugMarbles - 1, coins: r.state.coins, pity: r.state.pity, ownedSkins: r.state.ownedSkins });
    expect(session.marbleModel().coins).toBe(r.state.coins);
  });
  it('MEC-010-R13 the same seed rolls the same slot', () => {
    const slots = [make(9), make(9)].map(({ session }) => { session.debugAddMarbles(); const r = session.shoot(); return r.ok ? r.slot : -1; });
    expect(slots[0]).toBe(slots[1]);
  });
  it('MEC-010-R11 winning a skin does not change the equipped skin', () => {
    const { session, store } = make(3);
    for (let i = 0; i < 4; i++) session.debugAddMarbles(); // 200 marbles: pity must hit Mystery within 40 shots
    for (let i = 0; i < 80; i++) session.shoot();
    expect(stored(store).equippedSkin).toBe('snake'); expect(stored(store).ownedSkins.length).toBeGreaterThan(1);
  });
});
