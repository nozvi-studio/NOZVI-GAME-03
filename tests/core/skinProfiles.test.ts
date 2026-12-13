import { describe, expect, it } from 'vitest';
import { parseSkinList, skinTierProblems, type SkinProfile } from '../../src/core/skinProfiles';
import { loadBalance } from '../support/balance';
import { COMMON_FIXTURE, EPIC_FIXTURE, RARE_FIXTURE } from '../support/skins';

const one = (patch: Record<string, unknown>, base: Record<string, unknown> = COMMON_FIXTURE) => () =>
  parseSkinList([{ ...base, ...patch }], 'skins.list');

describe('SKA-R15 skin profile shape', () => {
  it('SKA-R15 parses profiles and keeps list order', () => {
    const list = parseSkinList([COMMON_FIXTURE, RARE_FIXTURE, EPIC_FIXTURE], 'skins.list');
    expect(list.map(p => [p.id, p.tier, p.fidgets])).toEqual([['duck', 'common', 0], ['hamster', 'rare', 1], ['koi', 'epic', 2]]);
    expect(list[0]!.tailTip).toBeUndefined();
    expect(list[2]!.tailTip).toEqual(EPIC_FIXTURE.tailTip);
  });
  it('SKA-R15 rejects an empty list, a bad id and a duplicate id', () => {
    expect(() => parseSkinList([], 'skins.list')).toThrow(/skins\.list must be a non-empty list/);
    expect(one({ id: 'Duck' })).toThrow(/skins\.list\[0\]\.id/);
    expect(one({ id: 'duck-2' })).toThrow(/skins\.list\[0\]\.id/);
    expect(() => parseSkinList([COMMON_FIXTURE, COMMON_FIXTURE], 'skins.list')).toThrow(/skins\.list\[1\]\.id duplicate skin id "duck"/);
  });
  it('SKA-R15 rejects a price field: price comes from the tier', () => {
    expect(one({ price: 300 })).toThrow(/skins\.list\[0\]\.price not allowed: price comes from the tier/);
    expect(one({ colour: '#fff' })).toThrow(/skins\.list\[0\]\.colour unknown field/);
  });
  it('SKA-R15 rejects an unknown tier, marking, fx slot, sfx slot, rig flag and fidget count', () => {
    expect(one({ tier: 'legendary' })).toThrow(/\.tier/);
    expect(one({ marking: 'stripes' })).toThrow(/\.marking/);
    expect(one({ fx: { sparkle: 'star4' } }, RARE_FIXTURE)).toThrow(/\.fx\.sparkle unknown field/);
    expect(one({ fx: { eat: '', trail: 'leaf' } }, RARE_FIXTURE)).toThrow(/\.fx\.eat must be a non-empty string/);
    expect(one({ sfx: { roar: 'x' } })).toThrow(/\.sfx\.roar unknown field/);
    expect(one({ rig: 'yes' })).toThrow(/\.rig must be a boolean/);
    expect(one({ fidgets: 3 })).toThrow(/\.fidgets must be 0, 1 or 2/);
  });
  it('SKA-R15 tailTip is optional; when present all seven fields are positive numbers', () => {
    expect(one({ tailTip: { ...EPIC_FIXTURE.tailTip, swayHz: 0 } }, EPIC_FIXTURE)).toThrow(/\.tailTip\.swayHz must be a positive number/);
    expect(one({ tailTip: { ...EPIC_FIXTURE.tailTip, wiggle: 1 } }, EPIC_FIXTURE)).toThrow(/\.tailTip\.wiggle unknown field/);
    const { droopMs: _drop, ...short } = EPIC_FIXTURE.tailTip;
    expect(one({ tailTip: short }, EPIC_FIXTURE)).toThrow(/\.tailTip\.droopMs/);
  });
});

const P = (raw: Record<string, unknown>): SkinProfile => parseSkinList([raw], 'skins.list')[0]!;
const problems = (base: Record<string, unknown>, patch: Record<string, unknown>): string[] =>
  skinTierProblems({ ...(base as unknown as SkinProfile), ...(patch as Partial<SkinProfile>) });

describe('SKA-R16 tier rules', () => {
  it('SKA-R16 a Common skin has no fx, tail tip, Epic marking, own sfx or fidgets', () => {
    expect(skinTierProblems(P(COMMON_FIXTURE))).toEqual([]);
    expect(problems(COMMON_FIXTURE, { fx: { eat: 'star4' } })).toEqual(['common skins have no fx']);
    expect(problems(COMMON_FIXTURE, { tailTip: EPIC_FIXTURE.tailTip })).toEqual(['common skins have no tailTip']);
    expect(problems(COMMON_FIXTURE, { marking: 'goldScales' })).toEqual(['common skins have no Epic marking']);
    expect(problems(COMMON_FIXTURE, { sfx: { eat: 'skinDuckEat' } })).toEqual(['common skins have no own sfx']);
    expect(problems(COMMON_FIXTURE, { fidgets: 1 })).toEqual(['fidgets must be 0 for tier common']);
  });
  it('SKA-R16 a Rare skin has fx.eat, fx.trail and exactly 1 fidget', () => {
    expect(skinTierProblems(P(RARE_FIXTURE))).toEqual([]);
    expect(problems(RARE_FIXTURE, { fx: { eat: 'star4' } })).toEqual(['rare skins need fx.trail']);
    expect(problems(RARE_FIXTURE, { fx: {}, fidgets: 2 })).toEqual(['fidgets must be 1 for tier rare', 'rare skins need fx.eat', 'rare skins need fx.trail']);
  });
  it('SKA-R16 a Rare skin has no tail tip, Epic marking, own sfx or Epic-only fx (spec section 5 ladder)', () => {
    expect(problems(RARE_FIXTURE, { tailTip: EPIC_FIXTURE.tailTip })).toEqual(['rare skins have no tailTip']);
    expect(problems(RARE_FIXTURE, { marking: 'koiPatches' })).toEqual(['rare skins have no Epic marking']);
    expect(problems(RARE_FIXTURE, { sfx: { death: 'skinHamsterDeath' } })).toEqual(['rare skins have no own sfx']);
    expect(problems(RARE_FIXTURE, { fx: EPIC_FIXTURE.fx }))
      .toEqual(['rare skins have no fx.death', 'rare skins have no fx.eatPop', 'rare skins have no fx.unlock']);
  });
  it('SKA-R16 an Epic skin has all five fx, a tail tip, an Epic marking, both sfx and exactly 2 fidgets', () => {
    expect(skinTierProblems(P(EPIC_FIXTURE))).toEqual([]);
    expect(problems(EPIC_FIXTURE, { fx: { eat: 'star4', trail: 'ring' } }))
      .toEqual(['epic skins need fx.death', 'epic skins need fx.eatPop', 'epic skins need fx.unlock']);
    expect(problems(EPIC_FIXTURE, { tailTip: undefined, marking: 'spots', sfx: { eat: 'skinKoiEat' }, fidgets: 1 }))
      .toEqual(['fidgets must be 2 for tier epic', 'epic skins need tailTip', 'epic skins need an Epic marking', 'epic skins need sfx.death']);
  });
  it('SKA-R16 parseSkinList rejects a profile that breaks its tier rules', () => {
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, fidgets: 1 }], 'skins.list'))
      .toThrow('balance: skins.list[0] (duck, SKA-R16) fidgets must be 0 for tier common');
  });
});

describe('SKA-R15 SKA-R18 skins.list in the balance', () => {
  it('SKA-R15 parseBalance reads skins.list: the five shipped skins in shop order with their tiers', () => {
    const list = loadBalance().skins.list;
    expect(list.map(p => [p.id, p.tier, p.rig, p.marking, p.fidgets])).toEqual([
      ['snake', 'common', true, 'none', 0], ['ginger', 'common', true, 'tabby', 0], ['pup', 'common', true, 'spots', 0],
      ['tuxedo', 'common', true, 'none', 0], ['capy', 'rare', true, 'spineDots', 1],
    ]);
    expect(list.find(p => p.id === 'capy')!.fx).toEqual({ eat: 'star4', trail: 'leaf' });
  });
  it('SKA-R15 parseBalance rejects a bad profile, a duplicate id and a price field in skins.list', () => {
    expect(() => loadBalance(j => { j.skins.list[1].tier = 'legendary'; })).toThrow(/skins\.list\[1\]\.tier/);
    expect(() => loadBalance(j => { j.skins.list.push({ ...j.skins.list[1] }); })).toThrow(/duplicate skin id "ginger"/);
    expect(() => loadBalance(j => { j.skins.list[1].price = 300; })).toThrow(/price comes from the tier/);
    expect(() => loadBalance(j => { j.skins.list[4].fidgets = 0; })).toThrow(/capy, SKA-R16/);
  });
  it('SKA-R15 ui.snakeRig.skins overrides only listed skins with rig: true', () => {
    expect(() => loadBalance(j => { j.ui.snakeRig.skins.dragon = {}; })).toThrow(/ui\.snakeRig\.skins\.dragon must be a skin in skins\.list with rig: true/);
    expect(() => loadBalance(j => { delete j.ui.snakeRig.skins.pup; })).not.toThrow();
    expect(() => loadBalance(j => { j.skins.list[1].rig = false; }))
      .toThrow(/ui\.snakeRig\.skins\.ginger must be a skin in skins\.list with rig: true/);
  });
  it('SKA-R15 ui.snakeRig.skins has no entry for the default skin: its rig tuning is the top-level ui.snakeRig', () => {
    expect(() => loadBalance(j => { j.ui.snakeRig.skins.snake = {}; }))
      .toThrow(/ui\.snakeRig\.skins\.snake not allowed: the default skin uses the top-level ui\.snakeRig values/);
  });
  it('SKA-R18 skins.prices has epic 2000; marble rarity weights and duplicate coins stay common and rare only', () => {
    const b = loadBalance();
    expect(b.skins.prices).toEqual({ common: 300, rare: 800, epic: 2000 });
    expect(Object.keys(b.marbleMachine.rarityWeights).sort()).toEqual(['common', 'rare']);
    expect(Object.keys(b.marbleMachine.duplicateCoins).sort()).toEqual(['common', 'rare']);
    expect(() => loadBalance(j => { delete j.skins.prices.epic; })).toThrow(/skins\.prices\.epic/);
  });
});
