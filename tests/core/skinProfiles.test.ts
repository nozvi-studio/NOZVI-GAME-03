import { describe, expect, it } from 'vitest';
import { parseSkinList } from '../../src/core/skinProfiles';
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
