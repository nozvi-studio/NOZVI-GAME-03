import { describe, expect, it } from 'vitest';
import { defaultEconomy, defaultSave, load, memoryStore, save, SAVE_KEY, SAVE_VERSION, sanitizeEconomy } from '../../src/meta';
import type { SaveDataV2, SaveRules } from '../../src/meta';
import { loadBalance } from '../support/balance';
import { SHIPPED_ECONOMY as cfg, skinsFixture } from '../support/skins';

const b = loadBalance();
const rules: SaveRules = { skillIds: b.loadout.order, maxLevel: b.level.maxLevel, carryMax: b.checkpoints.carryMax, skins: b.skins,
  economy: b.economy };
const skins = skinsFixture(['snake', 'pup', 'capy', 'otter', 'koi', 'dragon'], { capy: 'rare', otter: 'rare', koi: 'epic',
  dragon: 'epic' });
const repair = (raw: Record<string, unknown>, owned: readonly string[] = ['snake']) => sanitizeEconomy(raw, owned, cfg, skins);
const stored = (data: unknown, version = SAVE_VERSION) => memoryStore({ [SAVE_KEY]: JSON.stringify({ version, data }) });

/** What version 0.6 wrote: every field of version 6, none of version 7. */
const V6 = {
  bestScore: 340, settings: { musicVolume: 0.5, sfxVolume: 0.9, haptics: true, dpad: false, showHints: true, reducedMotion: null,
    boardTheme: null, language: 'vi' },
  bestLevel: 12, fullClear: false, unlockedCheckpoints: [4], carriedEnergy: 20, lastLoadout: ['slowmo', null],
  coins: 415, ownedSkins: ['snake', 'pup', 'capy'], equippedSkin: 'capy', marbles: 7, pity: 31, marbleUnlocked: true,
};
const NEUTRAL = {
  mangoCarry: 0, shards: {}, collect: { rare: null, epic: null }, wild: 0, packDay: { rare: 0, epic: 0 }, giftStep: 0, giftDay: 0,
    giftEggs: 0,
};

describe('ECO-R33 save version 7', () => {
  it('ECO-R33 a version 6 save keeps everything and gets the neutral fields', () => {
    expect(SAVE_VERSION).toBe(7);
    expect(defaultEconomy()).toEqual(NEUTRAL);
    expect(load(stored(V6, 6), rules)).toEqual({ ...V6, settings: { ...V6.settings, dailyGift: true }, ...NEUTRAL });
  });
  it('ECO-R33 the backup of version 6 is written once', () => {
    const raw = JSON.stringify({ version: 6, data: V6 });
    const store = memoryStore({ [SAVE_KEY]: raw });
    load(store, rules);
    expect(store.get(`${SAVE_KEY}.v6.bak`)).toBe(raw);
    store.set(SAVE_KEY, JSON.stringify({ version: 6, data: { ...V6, coins: 1 } }));
    load(store, rules);
    expect(store.get(`${SAVE_KEY}.v6.bak`)).toBe(raw);
  });
  it.each([1, 2, 3, 4, 5])('ECO-R33 a version %i save still arrives', version => {
    const out = load(stored({ ...V6, marbleUnlocked: undefined }, version), rules);
    expect(out).toMatchObject({ bestScore: 340, ...NEUTRAL });
  });
  it('ECO-R33 a save of version 8 is not overwritten', () => {
    const store = stored(V6, SAVE_VERSION + 1), raw = store.get(SAVE_KEY);
    expect(save(store, defaultSave())).toBe(false);
    expect(store.get(SAVE_KEY)).toBe(raw);
  });
  it('ECO-R33 the new fields survive a round trip', () => {
    const data: SaveDataV2 = { ...defaultSave(), mangoCarry: 1, shards: { capy: 70, otter: 10 }, collect: { rare: 'otter', epic: null },
      wild: 40,
      packDay: { rare: 20817, epic: 20816 }, giftStep: 6, giftDay: 20817, giftEggs: 2 };
    const store = memoryStore();
    save(store, data);
    expect(load(store, rules)).toEqual(data);
  });
  it('each call owns its nested values', () => {
    expect(defaultEconomy().shards).not.toBe(defaultEconomy().shards);
    expect(defaultEconomy().collect).not.toBe(defaultEconomy().collect);
  });
});

describe('ECO-R33 repair', () => {
  it.each([['capy', 89, 70], ['capy', 80, 70], ['koi', 200, 190], ['capy', 15, 10], ['capy', 70, 70]] as const)(
    'ECO-R33 %s with %i shards loads with %i and stays locked', (id, from, to) => {
      expect(repair({ shards: { [id]: from } }).shards).toEqual({ [id]: to });
    });
  it('ECO-R33 a damaged full amount never becomes a skin', () => {
    const out = load(stored({ ...V6, ownedSkins: ['snake'], equippedSkin: 'snake', shards: { capy: 89 } }), rules);
    expect(out.ownedSkins).toEqual(['snake']);
    expect(out.shards).toEqual({ capy: 70 });
  });
  it.each([['less than a pack', { capy: 9 }], ['unknown', { ghost: 50 }], ['Common', { pup: 50 }], ['the starter', { snake: 50 }],
    ['negative', { capy: -20 }], ['text', { capy: '50' }], ['null', { capy: null }]] as const)('ECO-R33 shards are dropped: %s', (_name,
      shards) => {
    expect(repair({ shards }).shards).toEqual({});
  });
  it('ECO-R33 shards of an owned skin are dropped, the others stay', () => {
    expect(repair({ shards: { capy: 40, otter: 30 } }, ['snake', 'capy']).shards).toEqual({ otter: 30 });
  });
  it.each([null, [10], 'x', 5, undefined])('ECO-R33 shards %j become empty', shards => {
    expect(repair({ shards }).shards).toEqual({});
  });
  it('ECO-R33 a choice is kept only for a locked skin of its tier', () => {
    expect(repair({ collect: { rare: 'otter', epic: 'koi' } }).collect).toEqual({ rare: 'otter', epic: 'koi' });
    expect(repair({ collect: { rare: 'otter', epic: 'koi' } }, ['snake', 'otter']).collect).toEqual({ rare: null, epic: 'koi' });
    expect(repair({ collect: { rare: 'koi', epic: 'otter' } }).collect).toEqual({ rare: null, epic: null });
    expect(repair({ collect: { rare: 'ghost', epic: 3 } }).collect).toEqual({ rare: null, epic: null });
    expect(repair({ collect: 'otter' }).collect).toEqual({ rare: null, epic: null });
  });
  it.each([[517, 500], [45, 40], [500, 500], [-10, 0], ['50', 0], [NaN, 0], [null, 0]])('ECO-R33 wild %s loads as %i', (from, to) => {
    expect(repair({ wild: from }).wild).toBe(to);
  });
  it.each([[9, 0], [7, 0], [6, 6], [-1, 0], ['3', 0], [NaN, 0]])('ECO-R33 giftStep %s loads as %i', (from, to) => {
    expect(repair({ giftStep: from }).giftStep).toBe(to);
  });
  it.each([[5, 0], [2, 0], [1, 1], [-1, 0], [NaN, 0]])('ECO-R33 mangoCarry %s loads as %i', (from, to) => {
    expect(repair({ mangoCarry: from }).mangoCarry).toBe(to);
  });
  it('ECO-R33 days and waiting eggs are whole and never negative', () => {
    expect(repair({ giftDay: -4, giftEggs: 2.8, packDay: { rare: 'x', epic: 20817.5 } })).toMatchObject({ giftDay: 0, giftEggs: 2,
      packDay: { rare: 0, epic: 20817 } });
    expect(repair({ giftDay: NaN, giftEggs: -1, packDay: null })).toMatchObject({ giftDay: 0, giftEggs: 0, packDay: { rare: 0, epic: 0 } });
  });
});

describe('ECO-R33 counts too big to count with', () => {
  it('ECO-R33 a gift count that cannot go down by one is repaired', () => {
    expect(load(stored({ ...defaultSave(), giftEggs: 1e30 }), rules).giftEggs).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe('ECO-R2 welcome marbles', () => {
  const welcome = { marbles: 15, pity: 25 };
  it('ECO-R2 a store without a save starts with them, if the caller asks', () => {
    expect(load(memoryStore(), { ...rules, welcome })).toEqual({ ...defaultSave(), marbles: 15, pity: 25 });
    expect(load(memoryStore(), rules)).toMatchObject({ marbles: 0, pity: 0 });
  });
  it('ECO-R2 a damaged save and an existing player get none', () => {
    expect(load(memoryStore({ [SAVE_KEY]: '{' }), { ...rules, welcome })).toMatchObject({ marbles: 0, pity: 0 });
    expect(load(stored({ ...V6, marbles: 0, pity: 0 }), { ...rules, welcome })).toMatchObject({ marbles: 0, pity: 0 });
    expect(load(stored({ ...V6, marbles: 0, pity: 0 }, 6), { ...rules, welcome })).toMatchObject({ marbles: 0, pity: 0 });
  });
});
