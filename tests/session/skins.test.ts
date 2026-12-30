import { describe, expect, it } from 'vitest';
import { createSession } from '../../src/session';
import { memoryStore, SAVE_KEY, type KeyValueStore } from '../../src/meta';
import { loadBalance } from '../support/balance';
import { grantCoins } from '../support/grantCoins';
import { playerStore } from '../support/playerStore';

const make = () => { const store = memoryStore(), balance = loadBalance();
  return { store, balance, session: createSession({ balance, store, newSeed: () => 1, today: () => 20_000, now: () => 0 }) }; };
const stored = (store: KeyValueStore) => JSON.parse(store.get(SAVE_KEY)!).data;

describe('MEC-011 session skins', () => {
  it('MEC-011-R5 a fresh session lists 15 skins in balance order, snake owned and equipped', () => {
    const m = make().session.skinsModel();
    expect(m.coins).toBe(0); expect(m.equipped).toBe('snake');
    expect(m.skins.map(s => s.id)).toEqual(['snake', 'ginger', 'pup', 'tuxedo', 'capy', 'duck', 'frog', 'panda', 'fox', 'pig', 'hamster', 'mangocat', 'axolotl', 'otter', 'envcat']);
    expect(m.skins.map(s => s.owned)).toEqual([true, ...Array(14).fill(false)]);
    expect(m.skins.find(s => s.id === 'snake')).toEqual({ id: 'snake', rarity: 'default', owned: true, price: null, shards: null, collected: false });
    expect(m.skins.find(s => s.id === 'pup')).toEqual({ id: 'pup', rarity: 'common', owned: false, price: 800, shards: null, collected: false });
    expect(m.skins.find(s => s.id === 'capy')) // ECO-R9 the first Rare collects until the player chooses
      .toEqual({ id: 'capy', rarity: 'rare', owned: false, price: null, shards: { have: 0, need: 80 }, collected: true });
  });
  it('ECO-R9 R12 R13 the model has the packs, the "?" shards and the skins that collect', () => {
    const store = playerStore({ wild: 60, shards: { otter: 30 }, collect: { rare: 'otter', epic: null }, packDay: { rare: 20_000, epic: 19_999 } });
    const m = createSession({ balance: loadBalance(), store, newSeed: () => 1, today: () => 20_000, now: () => 0 }).skinsModel();
    expect(m).toMatchObject({ packs: { rare: { price: 600, today: true }, epic: { price: 1200, today: false } }, wild: 60,
      wildPrice: { rare: 50, epic: 100 } });
    expect(m.skins.filter(s => s.collected).map(s => s.id)).toEqual(['otter']);
    expect(m.skins.find(s => s.id === 'otter')!.shards).toEqual({ have: 30, need: 80 });
  });
  it('ECO-R20 a pack day of a clock set far forward counts as today only', () => {
    const store = playerStore({ packDay: { rare: 20_400, epic: 0 } }), clock = { day: 20_000 };
    const s = createSession({ balance: loadBalance(), store, newSeed: () => 1, today: () => clock.day, now: () => 0 });
    expect(s.skinsModel().packs.rare.today).toBe(true);
    s.refreshDays();
    clock.day++;
    expect(s.skinsModel().packs.rare.today).toBe(false);
  });
  it('ECO-R9 R12 R13 R17 the session forwards every command', () => {
    const store = playerStore({ coins: 600, wild: 50, giftEggs: 1 });
    const s = createSession({ balance: loadBalance(), store, newSeed: () => 1, today: () => 20_000, now: () => 0 });
    expect(s.buyPack('capy')).toMatchObject({ ok: true, gain: { skinId: 'capy', to: 10 } });
    expect(s.exchange('capy')).toMatchObject({ ok: true, gain: { skinId: 'capy', to: 20 } });
    expect(s.setCollect('otter')).toEqual({ ok: true, gain: null });
    expect(s.openGiftEgg()).toMatchObject({ ok: true, egg: { colour: 'common' } });
    expect(stored(store)).toMatchObject({ coins: 0, wild: 0, giftEggs: 0, shards: { capy: 20 }, collect: { rare: 'otter' } });
  });
  it('MEC-011-R6/R13 ECO-R11 buy pays, owns, equips and saves at once; a second buy and a Rare are refused', () => {
    const { session, store } = make();
    grantCoins(session, store);
    expect(session.buySkin('ginger')).toEqual({ ok: true, gain: null });
    expect(session.skinsModel()).toMatchObject({ coins: 200, equipped: 'ginger' });
    expect(stored(store)).toMatchObject({ coins: 200, ownedSkins: ['snake', 'ginger'], equippedSkin: 'ginger' });
    expect(session.buySkin('ginger')).toEqual({ ok: false, reason: 'owned' });
    expect(session.buySkin('pup')).toEqual({ ok: false, reason: 'coins' });
    expect(session.buySkin('capy')).toEqual({ ok: false, reason: 'tier' });
  });
  it('MEC-011-R7/R13 equip switches between owned skins and saves', () => {
    const { session, store } = make();
    grantCoins(session, store); session.buySkin('pup');
    expect(session.equipSkin('snake')).toBe(true); expect(stored(store).equippedSkin).toBe('snake');
    expect(session.equipSkin('capy')).toBe(false); expect(session.skinsModel().equipped).toBe('snake');
  });
});

describe('DBG-R3 session reload', () => {
  it('DBG-R3 reload picks up an external save change', () => {
    const { session, store } = make();
    grantCoins(session, store, 1); // writes a current envelope
    const env = JSON.parse(store.get(SAVE_KEY)!);
    Object.assign(env.data, { coins: 1234, ownedSkins: ['snake', 'capy'], equippedSkin: 'capy' });
    store.set(SAVE_KEY, JSON.stringify(env));
    expect(session.skinsModel().coins).toBe(1);
    session.reload();
    expect(session.skinsModel()).toMatchObject({ coins: 1234, equipped: 'capy' });
    expect(session.skinsModel().skins.filter(s => s.owned).map(s => s.id)).toEqual(['snake', 'capy']);
  });
});
