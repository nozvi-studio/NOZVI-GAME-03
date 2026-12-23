import { describe, expect, it } from 'vitest';
import { parseSkinList, skinTierProblems, type SkinProfile } from '../../src/core/skinProfiles';
import { loadBalance } from '../support/balance';
import { COMMON_FIXTURE, EPIC_FIXTURE, RARE_FIXTURE, entryOf } from '../support/skins';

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
    expect(one({ rig: 'yes' })).toThrow(/\.rig must be an object or null/);
    expect(one({ fidgets: 4 })).toThrow(/\.fidgets must be 0, 1, 2 or 3/);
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
  it('SKA-R16 a Rare skin has fx.eat, fx.trail and at least 1 fidget', () => {
    expect(skinTierProblems(P(RARE_FIXTURE))).toEqual([]);
    expect(problems(RARE_FIXTURE, { fx: { eat: 'star4' } })).toEqual(['rare skins need fx.trail']);
    expect(problems(RARE_FIXTURE, { fx: {}, fidgets: 0 })).toEqual(['fidgets must be at least 1 for tier rare', 'rare skins need fx.eat', 'rare skins need fx.trail']);
  });
  it('SKA-R16 a Rare skin has no tail tip, Epic marking, own sfx or Epic-only fx (spec section 5 ladder)', () => {
    expect(problems(RARE_FIXTURE, { tailTip: EPIC_FIXTURE.tailTip })).toEqual(['rare skins have no tailTip']);
    expect(problems(RARE_FIXTURE, { marking: 'koiPatches' })).toEqual(['rare skins have no Epic marking']);
    expect(problems(RARE_FIXTURE, { sfx: { death: 'skinHamsterDeath' } })).toEqual(['rare skins have no own sfx']);
    expect(problems(RARE_FIXTURE, { fx: EPIC_FIXTURE.fx }))
      .toEqual(['rare skins have no fx.death', 'rare skins have no fx.eatPop', 'rare skins have no fx.unlock']);
  });
  it('SKA-R16 an Epic skin has all five fx, a tail tip, an Epic marking, both sfx and at least 2 fidgets', () => {
    expect(skinTierProblems(P(EPIC_FIXTURE))).toEqual([]);
    expect(problems(EPIC_FIXTURE, { fx: { eat: 'star4', trail: 'ring' } }))
      .toEqual(['epic skins need fx.death', 'epic skins need fx.eatPop', 'epic skins need fx.unlock']);
    expect(problems(EPIC_FIXTURE, { tailTip: undefined, marking: 'spots', sfx: { eat: 'skinKoiEat' }, fidgets: 1 }))
      .toEqual(['fidgets must be at least 2 for tier epic', 'epic skins need tailTip', 'epic skins need an Epic marking', 'epic skins need sfx.death']);
  });
  it('SKA-W1-R8 tier sets a minimum: common exactly 0, rare >= 1, epic >= 2, all <= 3', () => {
    expect(skinTierProblems(P({ ...RARE_FIXTURE, fidgets: 3, rig: { clips: { ...RARE_FIXTURE.rig.clips, fidget2Ms: 1, fidget3Ms: 1 } } }))).toEqual([]);
    expect(problems(RARE_FIXTURE, { fidgets: 0 })).toContain('fidgets must be at least 1 for tier rare');
    expect(problems(COMMON_FIXTURE, { fidgets: 1 })).toContain('fidgets must be 0 for tier common');
    expect(() => P({ ...EPIC_FIXTURE, fidgets: 4 })).toThrow(/fidgets must be 0, 1, 2 or 3/);
  });
  it('SKA-R16 parseSkinList rejects a profile that breaks its tier rules', () => {
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, fidgets: 1, rig: RARE_FIXTURE.rig }], 'skins.list'))
      .toThrow('balance: skins.list[0] (duck, SKA-R16) fidgets must be 0 for tier common');
  });
});

describe('SKA-W1-R1 SKA-W1-R2 skin entries', () => {
  it('SKA-W1-R1 an entry carries rig clips, head, body and halo', () => {
    const [e] = parseSkinList([COMMON_FIXTURE], 'skins.list');
    expect(e!.rig).toBe(true);
    expect(e!.rigSpec!.clips.eatMs).toBe(COMMON_FIXTURE.rig.clips.eatMs);
    expect(e!.head.kind).toBe('stills');
    expect(e!.body.outline).toMatch(/^#[0-9A-F]{6}$/i);
    expect(e!.halo).toBe('var(--d4-surface)');
  });
  it('SKA-W1-R2 an entry with both rig and rigSpec fails naming rigSpec; rigSpec alone re-parses', () => {
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, rigSpec: parseSkinList([COMMON_FIXTURE], 'skins.list')[0]!.rigSpec }], 'skins.list'))
      .toThrow(/skins\.list\[0\]\.rigSpec/);
    const { rig: _rig, ...noRig } = COMMON_FIXTURE;
    const parsed = parseSkinList([COMMON_FIXTURE], 'skins.list')[0]!;
    expect(parseSkinList([{ ...noRig, rigSpec: parsed.rigSpec }], 'skins.list')[0]!.rigSpec).toEqual(parsed.rigSpec);
    expect(parseSkinList([parsed], 'skins.list')[0]!.rigSpec).toEqual(parsed.rigSpec); // parsed form: rig is a boolean
  });
  it('SKA-W1-R2 rig: null means a static skin', () => {
    expect(parseSkinList([{ ...COMMON_FIXTURE, rig: null }], 'skins.list')[0]!.rig).toBe(false);
  });
  it('SKA-W1-R2 errors name the entry path', () => {
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, body: { ...COMMON_FIXTURE.body, pattern: 'red' } }], 'skins.list'))
      .toThrow(/skins\.list\[0\]\.body\.pattern/);
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, rig: { clips: { ...COMMON_FIXTURE.rig.clips, eatMs: 0 } } }], 'skins.list'))
      .toThrow(/skins\.list\[0\]\.rig\.clips\.eatMs/);
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, head: { kind: 'svg' } }], 'skins.list'))
      .toThrow(/skins\.list\[0\]\.head\.palette/);
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, halo: '' }], 'skins.list')).toThrow(/skins\.list\[0\]\.halo/);
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, extra: 1 }], 'skins.list')).toThrow(/skins\.list\[0\]\.extra unknown field/);
  });
  it('SKA-W1-R2 fidget times exist for exactly k = 1..fidgets', () => {
    const { fidget1Ms: _f, ...clips } = RARE_FIXTURE.rig.clips;
    expect(() => parseSkinList([{ ...RARE_FIXTURE, rig: { clips } }], 'skins.list')).toThrow(/skins\.list\[0\]\.rig\.clips\.fidget1Ms is required/);
    expect(() => parseSkinList([{ ...RARE_FIXTURE, rig: { clips: { ...clips, fidget2Ms: 1500 } } }], 'skins.list')).toThrow(/fidget1Ms is required/);
    expect(() => parseSkinList([{ ...RARE_FIXTURE, rig: { clips: { ...RARE_FIXTURE.rig.clips, fidget3Ms: 1500 } } }], 'skins.list')).toThrow(/fidget3Ms a fidget time needs a fidget slot/);
  });
  it('SKA-W1-R2 a fidget time needs a fidget slot: no more times than fidgets', () => {
    expect(() => parseSkinList([{ ...COMMON_FIXTURE, rig: { clips: { ...COMMON_FIXTURE.rig.clips, fidget1Ms: 1500 } } }], 'skins.list'))
      .toThrow(/fidget1Ms/);
  });
});

describe('SKA-R15 SKA-R18 skins.list in the balance', () => {
  it('SKA-R15 SKA-W1 parseBalance reads skins.list: the 15 shipped skins in shop order with their tiers', () => {
    const list = loadBalance().skins.list;
    expect(list.map(p => [p.id, p.tier, p.rig, p.marking, p.fidgets])).toEqual([
      ['snake', 'common', true, 'none', 0], ['ginger', 'common', true, 'tabby', 0], ['pup', 'common', true, 'spots', 0],
      ['tuxedo', 'common', true, 'none', 0], ['capy', 'rare', true, 'spineDots', 1],
      ['duck', 'common', true, 'none', 0], ['frog', 'common', true, 'spots', 0], ['panda', 'common', true, 'patches', 0],
      ['fox', 'common', true, 'none', 0], ['pig', 'common', true, 'none', 0],
      ['hamster', 'rare', true, 'spots', 1], ['mangocat', 'rare', true, 'tabby', 1], ['axolotl', 'rare', true, 'spineDots', 3],
      ['otter', 'rare', true, 'none', 1], ['envcat', 'rare', true, 'none', 1],
    ]);
    expect(list.find(p => p.id === 'capy')!.fx).toEqual({ eat: { shape: 'star4', colour: null }, trail: { shape: 'leaf', colour: null } });
  });
  it('SKA-R15 parseBalance rejects a bad profile, a duplicate id and a price field in skins.list', () => {
    expect(() => loadBalance(j => { j.skins.list[1].tier = 'legendary'; })).toThrow(/skins\.list\[1\]\.tier/);
    expect(() => loadBalance(j => { j.skins.list.push({ ...j.skins.list[1] }); })).toThrow(/duplicate skin id "ginger"/);
    expect(() => loadBalance(j => { j.skins.list[1].price = 300; })).toThrow(/price comes from the tier/);
    expect(() => loadBalance(j => { j.skins.list[4].fidgets = 0; delete j.skins.list[4].rig.clips.fidget1Ms; })).toThrow(/capy, SKA-R16/);
  });
  it('SKA-W1-R1 ui.snakeRig holds only shared rig tuning', () => {
    expect(Object.keys(loadBalance().ui.snakeRig).sort()).toEqual(['deathDimAlpha', 'deathDimColor', 'designHeight', 'eatProp', 'evenHead', 'metaFeetFrac', 'metaHeadFrac', 'metaPedestalHeightFrac', 'metaPedestalOverlapFrac', 'metaPedestalWidthFrac']);
    expect(() => loadBalance(j => { j.ui.snakeRig.skins = {}; })).toThrow(/ui\.snakeRig\.skins/);
  });
  it('SKA-W1-R2 the eat-prop window is checked per entry', () => {
    expect(() => loadBalance(j => { entryOf(j, 'tuxedo').rig.clips.eatMs = 100; })).toThrow(/skins\.list\[\d\]\.rig\.eatProp\.(mangoEndMs|burstEndMs)/);
  });
  it('SKA-R18 skins.prices has epic 2000; marble rarity weights and duplicate coins stay common and rare only', () => {
    const b = loadBalance();
    expect(b.skins.prices).toEqual({ common: 300, rare: 800, epic: 2000 });
    expect(Object.keys(b.marbleMachine.rarityWeights).sort()).toEqual(['common', 'rare']);
    expect(Object.keys(b.marbleMachine.duplicateCoins).sort()).toEqual(['common', 'rare']);
    expect(() => loadBalance(j => { delete j.skins.prices.epic; })).toThrow(/skins\.prices\.epic/);
  });
  it('SKA-W1-R2 an already parsed fx colour must be an integer 0..0xFFFFFF or null', () => {
    const parsed = (colour: unknown) => ({ ...RARE_FIXTURE, fx: { eat: { shape: 'star4', colour }, trail: { shape: 'crumb', colour: null } } });
    for (const ok of [null, 0, 0xFFFFFF]) expect(P(parsed(ok)).fx.eat!.colour).toBe(ok);
    for (const bad of [-1, 0x1000000, 1.5, NaN, '#FF0000']) expect(() => P(parsed(bad))).toThrow(/fx\.eat must be a parsed fx spec/);
  });
  it('SKA-W1-R10 fx slot is "<shape>" or "<shape>:#RRGGBB"', () => {
    expect(P({ ...RARE_FIXTURE, fx: { eat: 'star4:#FF9BA8', trail: 'crumb' } }).fx).toEqual({ eat: { shape: 'star4', colour: 0xFF9BA8 }, trail: { shape: 'crumb', colour: null } });
    expect(() => P({ ...RARE_FIXTURE, fx: { eat: 'heart', trail: 'crumb' } })).toThrow(/fx\.eat unknown shape "heart"/);
    expect(() => P({ ...RARE_FIXTURE, fx: { eat: 'star4:#FF9', trail: 'crumb' } })).toThrow(/fx\.eat colour must be #RRGGBB/);
  });
});
