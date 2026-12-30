import { describe, expect, it } from 'vitest';
import { addPack, buyCommon, buyPack, exchangeWild, openSkins, setCollect, targetOf, type EconomyState,
  type ShopResult } from '../../src/meta';
import { deepFreeze, frozenState } from '../support/economy';
import { SHIPPED_ECONOMY as cfg, skinsFixture } from '../support/skins';

const TODAY = 20817;
const skins = deepFreeze(skinsFixture(['snake', 'pup', 'capy', 'koi', 'otter', 'fox', 'dragon'], { capy: 'rare', otter: 'rare',
  koi: 'epic', dragon: 'epic' }));
const RICH = 100_000;
const done = (r: ShopResult) => {
  if (!r.ok) throw new Error('refused: ' + r.reason);
  return { ...r, state: deepFreeze(r.state) };
};
const refused = (reason: string) => ({ ok: false, reason }); // toEqual: a refusal carries no state

describe('ECO-R8 packs', () => {
  it('ECO-R8 a skin id that every object knows starts at 0 shards', () => {
    const odd = { ...skins, list: [{ id: 'constructor', tier: 'rare' as const }] };
    expect(addPack(frozenState(), 'constructor', cfg, odd).gain).toMatchObject({ from: 0, to: 10 });
  });
  it.each([['capy', 70, 80], ['koi', 190, 200]] as const)('ECO-R8 %s: the pack after %i of %i unlocks', (id, from, need) => {
    const s = frozenState({ shards: { [id]: from, otter: 20 } });
    const r = addPack(s, id, cfg, skins);
    expect(r.gain).toEqual({ tier: id === 'koi' ? 'epic' : 'rare', skinId: id, from, to: need, need, unlocked: true });
    expect(r.state.ownedSkins).toEqual(['snake', id]);
    expect(r.state.shards).toEqual({ otter: 20 });
    expect(r.state.equippedSkin).toBe('snake'); // a skin from an egg is not put on
  });
  it('ECO-R8 60 + 10 of 80 does not unlock', () => {
    const r = addPack(frozenState({ shards: { capy: 60 } }), 'capy', cfg, skins);
    expect(r.gain).toEqual({ tier: 'rare', skinId: 'capy', from: 60, to: 70, need: 80, unlocked: false });
    expect(r.state).toEqual(frozenState({ shards: { capy: 70 } }));
  });
  it('ECO-R9 the last pack clears only a choice that pointed to it', () => {
    expect(addPack(frozenState({ shards: { capy: 70 }, collect: { rare: 'capy', epic: 'koi' } }), 'capy', cfg,
      skins).state.collect).toEqual({ rare: null, epic: 'koi' });
    expect(addPack(frozenState({ shards: { capy: 70 }, collect: { rare: 'otter', epic: null } }), 'capy', cfg,
      skins).state.collect).toEqual({ rare: 'otter', epic: null });
  });
  it('ECO-R8 a skin without shards is a mistake of the caller', () => {
    expect(() => addPack(frozenState(), 'pup', cfg, skins)).toThrow(/pup/);
  });
});

describe('ECO-R9 target', () => {
  it('ECO-R9 open skins: locked, in shop order, never the starter', () => {
    expect(openSkins(frozenState(), skins, 'common')).toEqual(['pup', 'fox']);
    expect(openSkins(frozenState({ ownedSkins: ['snake', 'capy'] }), skins, 'rare')).toEqual(['otter']);
  });
  it('ECO-R9 the choice, else the most shards, else shop order, else nobody', () => {
    expect(targetOf(frozenState({ collect: { rare: 'capy', epic: null }, shards: { otter: 50 } }), skins, 'rare')).toBe('capy');
    expect(targetOf(frozenState({ shards: { capy: 10, otter: 50 } }), skins, 'rare')).toBe('otter');
    expect(targetOf(frozenState({ shards: { capy: 50, otter: 50 } }), skins, 'rare')).toBe('capy');
    expect(targetOf(frozenState(), skins, 'epic')).toBe('koi');
    expect(targetOf(frozenState({ ownedSkins: ['snake', 'capy', 'otter'] }), skins, 'rare')).toBeNull();
  });
  it('ECO-R9 an owned or wrong choice is ignored', () => {
    expect(targetOf(frozenState({ ownedSkins: ['snake', 'capy'], collect: { rare: 'capy', epic: null } }), skins, 'rare')).toBe('otter');
    expect(targetOf(frozenState({ collect: { rare: 'koi', epic: null } }), skins, 'rare')).toBe('capy');
  });
  it('ECO-R9 R10 a new choice keeps the shards of the other skins', () => {
    const s = frozenState({ shards: { capy: 40, koi: 30 }, collect: { rare: 'capy', epic: null } });
    expect(done(setCollect(s, 'otter', skins)).state).toEqual({ ...s, collect: { rare: 'otter', epic: null } });
    expect(done(setCollect(s, 'koi', skins)).state.collect).toEqual({ rare: 'capy', epic: 'koi' });
  });
  it('ECO-R9 choosing the same skin again changes nothing', () => {
    const s = frozenState({ collect: { rare: 'capy', epic: null } });
    expect(done(setCollect(s, 'capy', skins)).state).toBe(s);
  });
  it('ECO-R9 what cannot be chosen', () => {
    expect(setCollect(frozenState(), 'ghost', skins)).toEqual(refused('unknown'));
    expect(setCollect(frozenState(), 'pup', skins)).toEqual(refused('tier'));
    expect(setCollect(frozenState({ ownedSkins: ['snake', 'capy'] }), 'capy', skins)).toEqual(refused('owned'));
  });
});

describe('ECO-R11 Commons', () => {
  it('ECO-R11 R28 a Common costs 800, is owned and put on', () => {
    const r = done(buyCommon(frozenState({ coins: 850 }), 'pup', cfg, skins));
    expect(r.gain).toBeNull();
    expect(r.state).toEqual(frozenState({ coins: 50, ownedSkins: ['snake', 'pup'], equippedSkin: 'pup' }));
  });
  it('ECO-R11 refusals', () => {
    expect(buyCommon(frozenState({ coins: RICH }), 'ghost', cfg, skins)).toEqual(refused('unknown'));
    expect(buyCommon(frozenState({ coins: RICH }), 'capy', cfg, skins)).toEqual(refused('tier'));
    expect(buyCommon(frozenState({ coins: RICH }), 'snake', cfg, skins)).toEqual(refused('owned'));
    expect(buyCommon(frozenState({ coins: 799 }), 'pup', cfg, skins)).toEqual(refused('coins'));
  });
});

describe('ECO-R12 packs for coins', () => {
  const rich: EconomyState = frozenState({ coins: RICH });
  it('ECO-R12 a pack goes to the skin on the stage, which becomes the chosen one', () => {
    const r = done(buyPack(frozenState({ coins: 600, shards: { otter: 30 }, collect: { rare: 'otter', epic: null } }), 'capy', TODAY, cfg,
      skins));
    expect(r.gain).toMatchObject({ skinId: 'capy', from: 0, to: 10, unlocked: false });
    expect(r.state).toEqual(frozenState({ shards: { otter: 30, capy: 10 }, collect: { rare: 'capy', epic: null }, packDay: { rare: TODAY,
      epic: 0 } }));
  });
  it('ECO-R12 one Rare and one Epic pack a day, more the next day', () => {
    const rare = done(buyPack(rich, 'capy', TODAY, cfg, skins)), epic = done(buyPack(rare.state, 'koi', TODAY, cfg, skins));
    expect(epic.state.coins).toBe(RICH - 600 - 1200);
    expect(buyPack(epic.state, 'otter', TODAY, cfg, skins)).toEqual(refused('today'));
    expect(buyPack(epic.state, 'koi', TODAY, cfg, skins)).toEqual(refused('today'));
    expect(done(buyPack(epic.state, 'capy', TODAY + 1, cfg, skins)).state.shards).toEqual({ capy: 20, koi: 10 });
  });
  it('ECO-R12 R28 the last pack unlocks, puts the skin on and empties the choice', () => {
    const r = done(buyPack(frozenState({ coins: 600, shards: { capy: 70 } }), 'capy', TODAY, cfg, skins));
    expect(r.gain?.unlocked).toBe(true);
    expect(r.state).toMatchObject({ ownedSkins: ['snake', 'capy'], equippedSkin: 'capy', shards: {}, collect: { rare: null, epic: null } });
  });
  it('ECO-R12 refusals, in this order', () => {
    expect(buyPack(rich, 'ghost', TODAY, cfg, skins)).toEqual(refused('unknown'));
    expect(buyPack(rich, 'pup', TODAY, cfg, skins)).toEqual(refused('tier'));
    expect(buyPack(frozenState({ ownedSkins: ['snake', 'capy'], packDay: { rare: TODAY, epic: 0 } }), 'capy', TODAY, cfg,
      skins)).toEqual(refused('owned'));
    expect(buyPack(frozenState({ packDay: { rare: TODAY, epic: 0 } }), 'capy', TODAY, cfg, skins)).toEqual(refused('today'));
    expect(buyPack(frozenState({ coins: 599 }), 'capy', TODAY, cfg, skins)).toEqual(refused('coins'));
  });
});

describe('ECO-R13 exchange', () => {
  it('ECO-R13 50 "?" twice: the second is refused, the choice stays', () => {
    const s = frozenState({ wild: 50, collect: { rare: 'otter', epic: null } });
    const r = done(exchangeWild(s, 'capy', cfg, skins));
    expect(r.state).toEqual({ ...s, wild: 0, shards: { capy: 10 } });
    expect(exchangeWild(r.state, 'capy', cfg, skins)).toEqual(refused('wild'));
  });
  it('ECO-R13 no daily limit; an Epic pack costs 100', () => {
    const first = done(exchangeWild(frozenState({ wild: 200, packDay: { rare: TODAY, epic: TODAY } }), 'koi', cfg, skins));
    expect(done(exchangeWild(first.state, 'koi', cfg, skins)).state).toMatchObject({ wild: 0, shards: { koi: 20 } });
    expect(exchangeWild(frozenState({ wild: 90 }), 'koi', cfg, skins)).toEqual(refused('wild'));
  });
  it('ECO-R28 the last pack puts the skin on', () => {
    expect(done(exchangeWild(frozenState({ wild: 50, shards: { capy: 70 } }), 'capy', cfg, skins)).state)
      .toMatchObject({ ownedSkins: ['snake', 'capy'], equippedSkin: 'capy', shards: {} });
  });
  it('ECO-R13 refusals', () => {
    const s = frozenState({ wild: 500, ownedSkins: ['snake', 'capy'] });
    expect(exchangeWild(s, 'ghost', cfg, skins)).toEqual(refused('unknown'));
    expect(exchangeWild(s, 'pup', cfg, skins)).toEqual(refused('tier'));
    expect(exchangeWild(s, 'capy', cfg, skins)).toEqual(refused('owned'));
  });
});
