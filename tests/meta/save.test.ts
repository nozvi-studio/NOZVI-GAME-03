import { describe, expect, it } from 'vitest';
import { defaultSave, defaultSettings, load, memoryStore, save, SAVE_KEY, SAVE_VERSION } from '../../src/meta';
import type { KeyValueStore } from '../../src/meta';
import { loadBalance } from '../support/balance';
const rules = { skillIds: ['slowmo', 'tailSnip', 'shield', 'mangoRain'], maxLevel: 30, carryMax: 50, skins: loadBalance().skins, economy: loadBalance().economy };
const from = (data: unknown, version = SAVE_VERSION) => load(memoryStore({ [SAVE_KEY]: JSON.stringify({ version, data }) }), rules);
it('MEC-008-R12 v2 round trip writes the versioned envelope', () => {
  const st = memoryStore(); const data = { ...defaultSave(), bestScore: 42, settings: { ...defaultSettings(), musicVolume: 0, sfxVolume: 0 } };
  expect(save(st, data)).toBe(true);
  expect(JSON.parse(st.dump()[SAVE_KEY]!)).toEqual({ version: SAVE_VERSION, data }); expect(load(st, rules)).toEqual(data);
});
it('MEC-008-R12 v1 save migrates to v2 keeping bestScore and sound', () => {
  expect(from({ bestScore: 120, settings: { ...defaultSettings(), musicVolume: 0, sfxVolume: 0 } }, 1)).toEqual({ ...defaultSave(), marbleUnlocked: true, bestScore: 120, settings: { ...defaultSettings(), musicVolume: 0, sfxVolume: 0 } });
});
it('MEC-008-R12 invalid carriedEnergy alone is reset to default without losing bestLevel', () => {
  const out = from({ ...defaultSave(), carriedEnergy: 'x', bestLevel: 14 });
  expect(out.carriedEnergy).toBe(0); expect(out.bestLevel).toBe(14);
});
it('MEC-008-R12 carriedEnergy 999 / -5 / 12.7 loads as 50 / 0 / 12', () => {
  expect([999, -5, 12.7].map(carriedEnergy => from({ carriedEnergy }).carriedEnergy)).toEqual([50, 0, 12]);
  expect([99, -5, 12.7].map(bestLevel => from({ bestLevel }).bestLevel)).toEqual([30, 0, 12]);
});
it('MEC-008-R12 checkpoints drop non-integers and out-of-range, de-duplicate and sort', () => {
  expect(from({ unlockedCheckpoints: [12, 4, 4, 0, 31, 2.5, 5] }).unlockedCheckpoints).toEqual([4, 5, 12]);
});
it('MEC-008-R12 lastLoadout not a 2-element array of ids or null becomes [null, null]', () => {
  for (const lastLoadout of [['slowmo'], ['laser', null]]) expect(from({ lastLoadout }).lastLoadout).toEqual([null, null]);
  expect(from({ lastLoadout: ['shield', 'shield'] }).lastLoadout).toEqual(['shield', 'shield']);
});
it('MEC-008-R12 future version still loads full defaults', () => {
  expect(from({ bestScore: 99 }, SAVE_VERSION + 1)).toEqual(defaultSave());
});
it('MEC-008-R12 malformed envelopes and storage errors give defaults', () => {
  for (const raw of ['{', 'null', '[]', '{"version":2}', '{"version":-1,"data":{}}', '{"version":2,"data":null}'])
    expect(load(memoryStore({ [SAVE_KEY]: raw }), rules)).toEqual(defaultSave());
  const broken: KeyValueStore = { get: () => { throw Error('denied'); }, set: () => { throw Error('quota'); } };
  expect(load(broken, rules)).toEqual(defaultSave()); expect(save(broken, defaultSave())).toBe(false);
});
it('MEC-008-R12 validates each field independently and returns fresh defaults', () => {
  expect(from({ bestScore: -1, settings: { ...defaultSettings(), musicVolume: 0, sfxVolume: 0 }, fullClear: 'yes', bestLevel: 8 })).toEqual({ ...defaultSave(), settings: { ...defaultSettings(), musicVolume: 0, sfxVolume: 0 }, bestLevel: 8 });
  const a = defaultSave(); a.settings.musicVolume = 0; a.settings.sfxVolume = 0; a.unlockedCheckpoints.push(4);
  expect(defaultSave().settings).toMatchObject({ musicVolume: loadBalance().audio.defaults.music, sfxVolume: loadBalance().audio.defaults.sfx }); expect(defaultSave().unlockedCheckpoints).toEqual([]);
});
it('MEC-008-R12 save never overwrites a newer-version envelope', () => {
  const raw = JSON.stringify({ version: SAVE_VERSION + 1, data: { bestScore: 99 } });
  const st = memoryStore({ [SAVE_KEY]: raw });
  expect(save(st, defaultSave())).toBe(false); expect(st.dump()[SAVE_KEY]).toBe(raw);
});
it('MEC-008-R12 loading an older save keeps a one-time backup of the raw envelope', () => {
  const raw = JSON.stringify({ version: 2, data: { ...defaultSave(), bestLevel: 9 } });
  const st = memoryStore({ [SAVE_KEY]: raw });
  expect(load(st, rules).bestLevel).toBe(9);
  expect(st.dump()[`${SAVE_KEY}.v2.bak`]).toBe(raw);
  st.set(SAVE_KEY, JSON.stringify({ version: 2, data: { bestLevel: 1 } })); load(st, rules);
  expect(st.dump()[`${SAVE_KEY}.v2.bak`]).toBe(raw);
});
it('MEC-008-R12 a current-version or corrupt save writes no backup', () => {
  const st = memoryStore(); save(st, defaultSave()); load(st, rules); load(memoryStore({ [SAVE_KEY]: '{' }), rules);
  expect(Object.keys(st.dump())).toEqual([SAVE_KEY]);
});
it('MEC-011-R11 a v3 save migrates to v4 with 0 coins and the snake owned and equipped', () => {
  const store = memoryStore();
  store.set(SAVE_KEY, JSON.stringify({ version: 3, data: { ...defaultSave(), bestScore: 42, coins: undefined } }));
  const d = load(store, rules);
  expect(d.bestScore).toBe(42);
  expect(d.coins).toBe(0); expect(d.ownedSkins).toEqual(['snake']); expect(d.equippedSkin).toBe('snake');
  expect(store.get(`${SAVE_KEY}.v3.bak`)).not.toBeNull();
});
it('MEC-011-R11 current-version round trip keeps coins, owned skins and the equipped skin', () => {
  const store = memoryStore();
  save(store, { ...defaultSave(), coins: 120, ownedSkins: ['snake', 'capy'], equippedSkin: 'capy' });
  expect(JSON.parse(store.get(SAVE_KEY)!).version).toBe(SAVE_VERSION);
  const d = load(store, rules);
  expect([d.coins, d.ownedSkins, d.equippedSkin]).toEqual([120, ['snake', 'capy'], 'capy']);
});
it('MEC-011-R12 load repairs skin fields', () => {
  const store = memoryStore();
  store.set(SAVE_KEY, JSON.stringify({ version: 4, data: { ...defaultSave(), coins: -3, ownedSkins: ['dragon'], equippedSkin: 'pup' } }));
  const d = load(store, rules);
  expect([d.coins, d.ownedSkins, d.equippedSkin]).toEqual([0, ['snake'], 'snake']);
});

describe('MEC-010 save v5', () => {
  it('MEC-010-R14 a fresh save has marbles 0 and pity 0 at the current version', () => {
    const d = defaultSave();
    expect(d.marbles).toBe(0); expect(d.pity).toBe(0); expect(SAVE_VERSION).toBe(7);
  });
  it('MEC-010-R14 a v4 envelope migrates with marbles 0, pity 0, keeps coins and skins, and leaves a .v4.bak', () => {
    const store = memoryStore();
    store.set(SAVE_KEY, JSON.stringify({ version: 4, data: { ...defaultSave(), coins: 70, ownedSkins: ['snake', 'pup'], equippedSkin: 'pup', marbles: undefined, pity: undefined } }));
    const d = load(store, rules);
    expect(d).toMatchObject({ coins: 70, ownedSkins: ['snake', 'pup'], equippedSkin: 'pup', marbles: 0, pity: 0 });
    expect(store.get(`${SAVE_KEY}.v4.bak`)).not.toBeNull();
  });
  it('MEC-010-R14 marbles and pity survive a save/load round trip', () => {
    const store = memoryStore();
    save(store, { ...defaultSave(), marbles: 41, pity: 27 });
    expect(load(store, rules)).toMatchObject({ marbles: 41, pity: 27 });
  });
  it('MEC-010-R14 invalid marbles or pity repair to 0 field by field', () => {
    const store = memoryStore();
    store.set(SAVE_KEY, JSON.stringify({ version: 5, data: { ...defaultSave(), coins: 9, marbles: -3, pity: 'x' } }));
    expect(load(store, rules)).toMatchObject({ coins: 9, marbles: 0, pity: 0 });
  });
});

it('MEC-009-R5 fresh saves start locked at version 7', () => {
  expect(SAVE_VERSION).toBe(7);
  expect(load(memoryStore(), rules)).toMatchObject({ marbleUnlocked: false });
});

it.each([[0, 0, false], [12, 0, true], [0, 7, true]] as const)(
  'MEC-009-R5 v5 migration bestScore %i marbles %i unlocks %s and keeps a one-time backup',
  (bestScore, marbles, marbleUnlocked) => {
    const data = { ...defaultSave(), bestScore, marbles, pity: 9, coins: 70, marbleUnlocked: undefined };
    const raw = JSON.stringify({ version: 5, data });
    const store = memoryStore({ [SAVE_KEY]: raw });
    expect(load(store, rules)).toMatchObject({ bestScore, marbles, pity: 9, coins: 70, marbleUnlocked });
    expect(store.get(`${SAVE_KEY}.v5.bak`)).toBe(raw);
    store.set(SAVE_KEY, JSON.stringify({ version: 5, data: {} }));
    load(store, rules);
    expect(store.get(`${SAVE_KEY}.v5.bak`)).toBe(raw);
  },
);

it('MEC-009-R5 current saves preserve a boolean unlock and repair malformed flags independently', () => {
  for (const marbleUnlocked of [false, true]) {
    const store = memoryStore();
    save(store, { ...defaultSave(), marbleUnlocked });
    expect(load(store, rules)).toMatchObject({ marbleUnlocked });
  }
  expect(from({ bestScore: 9, marbleUnlocked: 'true' })).toMatchObject({ bestScore: 9, marbleUnlocked: true });
  expect(from({ bestScore: 0, marbles: 9, marbleUnlocked: 'true' })).toMatchObject({ marbles: 9, marbleUnlocked: true });
  expect(from({ bestScore: 0, marbles: 0, marbleUnlocked: 1 })).toMatchObject({ marbleUnlocked: false });
});
it('SKA-W1-R7 a v6 save with owned capy and equipped pup loads unchanged with the shipped skins.list (no version bump)', () => {
  const stored = JSON.stringify({ version: 6, data: { ...defaultSave(), ownedSkins: ['snake', 'capy', 'pup'], equippedSkin: 'pup' } });
  const out = load(memoryStore({ [SAVE_KEY]: stored }), rules);
  expect(SAVE_VERSION).toBe(7);
  expect(out.ownedSkins).toEqual(expect.arrayContaining(['snake', 'capy', 'pup']));
  expect(out.ownedSkins).toHaveLength(3);
  expect(out.equippedSkin).toBe('pup');
});
