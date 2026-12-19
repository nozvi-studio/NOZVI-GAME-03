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

describe('MM-R54 session debug hooks', () => {
  // The plain roll of a fresh session at this seed, so a forced slot can be chosen to differ from it (a force that equals the plain roll proves nothing).
  const plainSlot = (seed: number): number => {
    const p = make(seed); p.session.debugAddMarbles();
    const r = p.session.shoot();
    return r.ok ? r.slot : -1;
  };
  const otherSlot = (seed: number): number => { const slots = make(seed).balance.marbleMachine.slots.length; return (plainSlot(seed) + 1) % slots; };
  it('MM-R54 debugForceNext applies to the next shot only, persists it and still returns the seed', () => {
    const { session, store } = make(5);
    const forced = otherSlot(5);
    expect(forced).not.toBe(plainSlot(5));
    session.debugAddMarbles(); session.debugForceNext({ kind: 'slot', slot: forced });
    const r = session.shoot();
    expect(r).toMatchObject({ ok: true, slot: forced, seed: 5 });
    expect(stored(store).marbles).toBe(r.ok ? r.state.marbles : -1);
    const again = session.shoot();                       // force is gone: same seed as the plain roll
    expect(again.ok && again.slot).toBe(plainSlot(5));
    expect(again.ok && again.slot).not.toBe(forced);
  });
  it('MM-R54 a force survives a refused shot (0 marbles) until a paid shot uses it', () => {
    const { session } = make();
    session.debugForceNext({ kind: 'slot', slot: 0 });
    expect(session.shoot()).toMatchObject({ ok: false });
    session.debugAddMarbles();
    expect(session.shoot()).toMatchObject({ ok: true, slot: 0 });
  });
  it('MM-R54 debugForceNext(null) clears a pending force', () => {
    const { session } = make(5);
    const forced = otherSlot(5);
    session.debugAddMarbles(); session.debugForceNext({ kind: 'slot', slot: forced }); session.debugForceNext(null);
    const a = session.shoot();
    expect(a.ok && a.slot).toBe(plainSlot(5));
    expect(a.ok && a.slot).not.toBe(forced);
  });
  it('MM-R54 debugOdds changes nothing in the save and returns n rolls with expected odds', () => {
    const { session, store } = make(11);
    const before = store.get(SAVE_KEY);
    const rep = session.debugOdds(1000);
    expect(store.get(SAVE_KEY)).toBe(before);
    expect(session.marbleModel().marbles).toBe(0);
    expect(rep.rolls).toBe(1000);
    expect(rep.perSlot.map(p => p.expected)).toEqual([30, 17.5, 5, 17.5, 30]);
    rep.perSlot.forEach(p => expect(Math.abs(p.observed - p.expected)).toBeLessThan(5));
  });
  it('MM-R54 debugResetSkins and debugClearPity persist', () => {
    const { session, store } = make(3);
    for (let i = 0; i < 4; i++) session.debugAddMarbles();
    for (let i = 0; i < 80; i++) session.shoot();
    session.debugForceNext({ kind: 'mystery', outcome: 'skin' }); session.shoot();
    session.debugForceNext({ kind: 'slot', slot: 0 }); session.shoot(); // a coins shot leaves pity non-zero
    expect(stored(store).pity).toBeGreaterThan(0);
    session.debugResetSkins(); session.debugClearPity();
    expect(stored(store)).toMatchObject({ ownedSkins: ['snake'], equippedSkin: 'snake', pity: 0 });
  });
});
