import { describe, expect, it } from 'vitest';
import { eggOdds, giftEggColour, openEgg, openGiftEgg, type EconomyState, type EggResult, type SkinTier } from '../../src/meta';
import { rngFrom, seedRng } from '../../src/core/rng';
import { deepFreeze, frozenState } from '../support/economy';
import { fixed } from '../support/rngStub';
import { SHIPPED_ECONOMY as cfg, skinsFixture } from '../support/skins';

const skins = deepFreeze(skinsFixture(['snake', 'pup', 'fox', 'capy', 'otter', 'koi'], { capy: 'rare', otter: 'rare', koi: 'epic' }));
const COMMONS = ['snake', 'pup', 'fox'], RARES = ['capy', 'otter'], EPICS = ['koi'];
const rng = (...ints: number[]) => fixed(ints).rng;
const owns = (...groups: string[][]): Partial<EconomyState> => ({ ownedSkins: groups.flat() });
const open = (patch: Partial<EconomyState>, rolled: SkinTier, from: 'machine' | 'gift' = 'machine', ...ints: number[]) =>
  openEgg(frozenState(patch), rolled, from, cfg, skins, rng(...ints));
const packOf = (tier: 'rare' | 'epic', skinId: string) => ({ kind: 'shards', gain: expect.objectContaining({ tier, skinId, from: 0,
  to: 10 }) });

describe('ECO-R4 odds of the colours', () => {
  it('ECO-R4 60 / 30 / 10 with an Epic, 66.7 / 33.3 / 0 without', () => {
    expect(eggOdds(skins, cfg)).toEqual({ common: 60, rare: 30, epic: 10 });
    const noEpic = eggOdds(skinsFixture(['snake', 'pup', 'capy'], { capy: 'rare' }), cfg);
    expect(noEpic.common).toBeCloseTo(66.7, 1);
    expect(noEpic.rare).toBeCloseTo(33.3, 1);
    expect(noEpic.epic).toBe(0);
  });
  it('ECO-R4 the starter skin does not count as a Common to win', () => {
    expect(eggOdds(skinsFixture(['snake', 'capy'], { capy: 'rare' }), cfg)).toEqual({ common: 0, rare: 100, epic: 0 });
  });
});

describe('ECO-R5 prizes of the machine', () => {
  it('ECO-R5 green, a Common open: a random one of them, not put on', () => {
    const r = open({}, 'common', 'machine', 1);
    expect(r.egg).toEqual({ rolled: 'common', colour: 'common', prize: { kind: 'skin', skinId: 'fox' } });
    expect(r.state).toEqual(frozenState({ ownedSkins: ['snake', 'fox'] }));
  });
  it('ECO-R5 green, all Commons owned: 160 coins, and it is still an egg', () => {
    const r = open(owns(COMMONS), 'common');
    expect(r.egg).toEqual({ rolled: 'common', colour: 'common', prize: { kind: 'coins', amount: 160, reason: 'complete' } });
    expect(r.state).toEqual(frozenState({ ...owns(COMMONS), coins: 160 }));
  });
  it('ECO-R5 R9 purple, a Rare open: a pack for the chosen Rare', () => {
    expect(open({ collect: { rare: 'otter', epic: null } }, 'rare').egg).toEqual({ rolled: 'rare', colour: 'rare', prize: packOf('rare',
      'otter') });
  });
  it('ECO-R5 purple, all Rares owned, an Epic open: it turns gold', () => {
    expect(open(owns(['snake'], RARES), 'rare').egg).toEqual({ rolled: 'rare', colour: 'epic', prize: packOf('epic', 'koi') });
  });
  it('ECO-R5 purple, Rares and Epics owned: 10 "?"', () => {
    const r = open(owns(['snake'], RARES, EPICS), 'rare');
    expect(r.egg).toEqual({ rolled: 'rare', colour: 'rare', prize: { kind: 'wild', amount: 10, total: 10 } });
    expect(r.state.wild).toBe(10);
  });
  it('ECO-R5 gold, an Epic open: a pack for it; none open: 20 "?"', () => {
    expect(open({}, 'epic').egg).toEqual({ rolled: 'epic', colour: 'epic', prize: packOf('epic', 'koi') });
    expect(open(owns(['snake'], EPICS), 'epic').egg).toEqual({ rolled: 'epic', colour: 'epic', prize: { kind: 'wild', amount: 20,
      total: 20 } });
  });
  it('ECO-R8 the last pack of an egg unlocks but does not put the skin on', () => {
    const r = open({ shards: { capy: 70 } }, 'rare');
    expect(r.egg.prize).toMatchObject({ kind: 'shards', gain: { unlocked: true, to: 80 } });
    expect(r.state).toMatchObject({ ownedSkins: ['snake', 'capy'], equippedSkin: 'snake' });
  });
});

describe('ECO-R6 at most 500 "?"', () => {
  const all = owns(COMMONS, RARES, EPICS);
  it.each([
    [480, 'epic', { kind: 'wild', amount: 20, total: 500 }, 500, 0],
    [490, 'epic', { kind: 'coins', amount: 400, reason: 'full' }, 490, 400],
    [490, 'rare', { kind: 'wild', amount: 10, total: 500 }, 500, 0],
    [500, 'rare', { kind: 'coins', amount: 200, reason: 'full' }, 500, 200],
    [500, 'epic', { kind: 'coins', amount: 400, reason: 'full' }, 500, 400],
  ] as const)('ECO-R6 %i in stock, %s egg', (wild, rolled, prize, stock, coins) => {
    const r = open({ ...all, wild }, rolled);
    expect(r.egg.prize).toEqual(prize);
    expect([r.state.wild, r.state.coins]).toEqual([stock, coins]);
  });
});

describe('ECO-R16 R17 the egg of day 7', () => {
  const cases: [string, Partial<EconomyState>, SkinTier, EggResult['prize']['kind']][] = [
    ['a Common open', owns(['snake', 'pup']), 'common', 'skin'],
    ['Commons owned, a Rare open', owns(COMMONS), 'rare', 'shards'],
    ['only an Epic open', owns(COMMONS, RARES), 'epic', 'shards'],
    ['everything owned', owns(COMMONS, RARES, EPICS), 'rare', 'wild'],
  ];
  it.each(cases)('ECO-R16 %s: the waiting egg shows the colour it opens in', (_name, patch, colour, kind) => {
    const s = frozenState({ ...patch, giftEggs: 2, marbles: 4, pity: 33 });
    expect(giftEggColour(s, skins)).toBe(colour);
    const r = openGiftEgg(s, cfg, skins, rng());
    if (!r.ok) throw new Error(r.reason);
    expect(r.egg).toMatchObject({ rolled: 'common', colour, prize: { kind } });
    expect(r.state).toMatchObject({ giftEggs: 1, marbles: 4, pity: 33, coins: 0 }); // ECO-R17; never the 160 coins
  });
  it('ECO-R16 everything owned and 500 "?": 200 coins', () => {
    const r = openGiftEgg(frozenState({ ...owns(COMMONS, RARES, EPICS), wild: 500, giftEggs: 1 }), cfg, skins, rng());
    expect(r).toMatchObject({ ok: true, egg: { prize: { kind: 'coins', amount: 200, reason: 'full' } } });
  });
  it('ECO-R17 without a waiting egg nothing opens', () => {
    expect(openGiftEgg(frozenState({ marbles: 9 }), cfg, skins, rng())).toEqual({ ok: false, reason: 'eggs' });
  });
});

it('ECO-R5 the starter skin and owned skins are never won', () => {
  const live = rngFrom(seedRng(5));
  for (let i = 0; i < 300; i++) {
    const r = openEgg(frozenState({ ownedSkins: ['snake', 'pup'] }), 'common', 'machine', cfg, skins, live);
    expect(r.egg.prize).toEqual({ kind: 'skin', skinId: 'fox' });
  }
});
