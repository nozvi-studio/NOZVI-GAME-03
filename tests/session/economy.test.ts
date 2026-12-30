import { describe, expect, it } from 'vitest';
import { createSession, type Session } from '../../src/session';
import { defaultSave, load, memoryStore, save, SAVE_KEY, type KeyValueStore, type SaveDataV2 } from '../../src/meta';
import { loadBalance } from '../support/balance';
import { deepFreeze } from '../support/economy';
import { rules } from './support';

const TODAY = 20817;
const ALL_COMMONS = ['snake', 'ginger', 'pup', 'tuxedo', 'duck', 'frog', 'panda', 'fox', 'pig'];

/** A session over a store that counts the writes of the save; `clock.day` is the date of the phone. */
function setup(patch: Partial<SaveDataV2> = {}) {
  const store = memoryStore(), clock = { day: TODAY }, writes: string[] = [];
  save(store, { ...defaultSave(), ...patch });
  const counting: KeyValueStore = { get: key => store.get(key), set: (key, value) => {
    if (key === SAVE_KEY) writes.push(value);
    store.set(key, value);
  } };
  let seed = 0;
  const open = (): Session => createSession({ balance: deepFreeze(loadBalance()), store: counting, newSeed: () => ++seed, now: () => 1000,
    today: () => clock.day });
  return { s: open(), reopen: open, store, writes, clock };
}

describe('economy commands', () => {
  it('ECO-R7 a caller that changes what it was given changes neither the session nor the save', () => {
    const { s, writes } = setup({ marbles: 2, pity: 39, giftEggs: 1, coins: 5000 });
    const spoil = (state: unknown): void => {
      const open = state as { ownedSkins: string[]; shards: Record<string, number>; collect: { rare: string | null } };
      open.ownedSkins.push('axolotl');
      open.shards.otter = 70;
      open.collect.rare = 'otter';
    };
    const shot = s.economy.shoot(), gift = s.economy.openGiftEgg();
    if (!shot.ok || !gift.ok) throw new Error('refused');
    const before = structuredClone(s.save()), written = writes.length;
    [shot.state, gift.state, s.economy.view()].forEach(spoil);
    expect(s.save()).toEqual(before);
    expect(s.economy.view().ownedSkins).not.toContain('axolotl');
    expect(writes).toHaveLength(written);
  });
  it('ECO-R7 a shot is saved with one write before it is returned', () => {
    const { s, reopen, writes, store } = setup({ marbles: 2, pity: 39, ownedSkins: ALL_COMMONS });
    const r = s.economy.shoot();
    expect(r).toMatchObject({ ok: true, pocket: 'egg', seed: 1 });
    expect(writes).toHaveLength(1);
    if (!r.ok) throw new Error(r.reason);
    expect(s.economy.view()).toEqual(r.state);
    expect(load(store, rules)).toMatchObject({ marbles: 1, pity: 0, shards: r.state.shards });
    expect(reopen().economy.view()).toEqual(r.state);
  });
  it('ECO-R12 a pack is saved with one write and the rest of the save stays', () => {
    const { s, reopen, writes } = setup({ coins: 700, bestScore: 88, marbles: 5 });
    expect(s.economy.buyPack('capy')).toEqual({ ok: true, gain: { tier: 'rare', skinId: 'capy', from: 0, to: 10, need: 80,
      unlocked: false } });
    expect(writes).toHaveLength(1);
    expect(reopen().save()).toEqual({ ...defaultSave(), coins: 100, bestScore: 88, marbles: 5, marbleUnlocked: false,
      shards: { capy: 10 }, collect: { rare: 'capy', epic: null }, packDay: { rare: TODAY, epic: 0 } });
  });
  it('ECO-R11 R9 a Common and a choice are saved with one write each', () => {
    const { s, writes } = setup({ coins: 800 });
    expect(s.economy.buyCommon('pup')).toEqual({ ok: true, gain: null });
    expect(s.save()).toMatchObject({ coins: 0, ownedSkins: ['snake', 'pup'], equippedSkin: 'pup' });
    expect(s.economy.setCollect('otter')).toEqual({ ok: true, gain: null });
    expect(writes).toHaveLength(2);
    s.economy.setCollect('otter'); // nothing changed
    expect(writes).toHaveLength(2);
  });
  it('a refusal writes nothing', () => {
    const { s, writes } = setup();
    expect(s.economy.shoot()).toMatchObject({ ok: false, reason: 'marbles' });
    expect(s.economy.openGiftEgg()).toEqual({ ok: false, reason: 'eggs' });
    expect(s.economy.buyCommon('pup')).toEqual({ ok: false, reason: 'coins' });
    expect(s.economy.buyPack('capy')).toEqual({ ok: false, reason: 'coins' });
    expect(s.economy.exchange('capy')).toEqual({ ok: false, reason: 'wild' });
    expect(s.economy.setCollect('pup')).toEqual({ ok: false, reason: 'tier' });
    expect(writes).toHaveLength(0);
  });
  it('ECO-R13 a double tap on the exchange spends the "?" once', () => {
    const { s, writes } = setup({ wild: 50 });
    expect([s.economy.exchange('capy').ok, s.economy.exchange('capy')]).toEqual([true, { ok: false, reason: 'wild' }]);
    expect(s.save()).toMatchObject({ wild: 0, shards: { capy: 10 } });
    expect(writes).toHaveLength(1);
  });
  it('ECO-R12 a double tap on a pack pays once; the next day it can be bought again', () => {
    const { s, clock } = setup({ coins: 5000 });
    expect([s.economy.buyPack('capy').ok, s.economy.buyPack('capy')]).toEqual([true, { ok: false, reason: 'today' }]);
    expect(s.save().coins).toBe(4400);
    clock.day++;
    expect(s.economy.buyPack('capy').ok).toBe(true);
  });
  it('ECO-R20 clock 3 days ahead and back: refused today, the repaired day is saved, the next real day works', () => {
    const { s, reopen, clock, writes } = setup({ coins: 5000 });
    clock.day = TODAY + 3;
    expect(s.economy.buyPack('capy').ok).toBe(true);
    clock.day = TODAY;
    expect(s.economy.buyPack('capy')).toEqual({ ok: false, reason: 'today' });
    expect(writes).toHaveLength(2);
    const later = reopen();
    expect(later.save().packDay.rare).toBe(TODAY);
    clock.day = TODAY + 1;
    expect(later.economy.buyPack('capy').ok).toBe(true);
  });
  it('ECO-R17 the waiting egg opens without marbles, once', () => {
    const { s, reopen, writes } = setup({ giftEggs: 1, pity: 12 });
    const r = s.economy.openGiftEgg();
    expect(r).toMatchObject({ ok: true, egg: { colour: 'common', prize: { kind: 'skin' } } });
    expect(writes).toHaveLength(1);
    expect(s.economy.openGiftEgg()).toEqual({ ok: false, reason: 'eggs' });
    expect(reopen().save()).toMatchObject({ giftEggs: 0, marbles: 0, pity: 12 });
    expect(reopen().save().ownedSkins).toHaveLength(2);
  });
  it('ECO-R20 refreshDays repairs and saves the days, and writes nothing when they are right', () => {
    const { s, reopen, writes } = setup({ giftDay: TODAY + 9, packDay: { rare: TODAY + 9, epic: TODAY } });
    s.refreshDays();
    expect(reopen().save()).toMatchObject({ giftDay: TODAY, packDay: { rare: TODAY, epic: TODAY } });
    s.refreshDays();
    expect(writes).toHaveLength(1);
  });
});

describe('a new player', () => {
  it('ECO-R2 starts with the welcome marbles close to the guarantee', () => {
    const s = createSession({ balance: loadBalance(), store: memoryStore(), newSeed: () => 1, now: () => 0, today: () => TODAY });
    expect(s.save()).toEqual({ ...defaultSave(), marbles: 15, pity: 25 });
  });
  it('ECO-R33 an existing player gets no welcome marbles', () => {
    expect(setup().s.save()).toMatchObject({ marbles: 0, pity: 0 });
  });
});
