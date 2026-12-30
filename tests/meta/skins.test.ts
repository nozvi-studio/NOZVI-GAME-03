import { describe, expect, expectTypeOf, it } from 'vitest';
import { SKIN_TIERS as CORE_SKIN_TIERS, type SkinTier as CoreSkinTier } from '../../src/core/skinProfiles';
import { SKIN_TIERS, addCoins, defaultSkinState, equipSkin, sanitizeSkins, skinRarity, type SkinTier } from '../../src/meta/skins';
import { loadBalance } from '../support/balance';
import { EPIC_FIXTURE } from '../support/skins';

const cfg = loadBalance().skins;
const st = (coins: number, owned: string[] = ['snake'], equipped = 'snake') => ({ coins, ownedSkins: owned, equippedSkin: equipped });

describe('MEC-011 skin rules', () => {
  it('MEC-011-R2 rarity comes from the balance', () => {
    expect(skinRarity(cfg, 'snake')).toBe('default');
    expect(skinRarity(cfg, 'ginger')).toBe('common');
    expect(skinRarity(cfg, 'capy')).toBe('rare');
  });
  it('MEC-011-R5 the default state owns and equips the snake with 0 coins', () => {
    expect(defaultSkinState()).toEqual({ coins: 0, ownedSkins: ['snake'], equippedSkin: 'snake' });
  });
  it('MEC-011-R7 equip works only for an owned skin; the equipped skin is a no-op', () => {
    expect(equipSkin(st(0, ['snake', 'pup']), 'pup')).toEqual({ ok: true, state: st(0, ['snake', 'pup'], 'pup') });
    expect(equipSkin(st(0), 'pup').ok).toBe(false);
    const same = st(0); expect(equipSkin(same, 'snake')).toEqual({ ok: true, state: same });
  });
  it('MEC-011-R10 addCoins adds whole coins and never goes below 0', () => {
    expect(addCoins(st(10), 500).coins).toBe(510); expect(addCoins(st(10), -50).coins).toBe(0); expect(addCoins(st(10), 1.9).coins).toBe(11);
  });
  it('MEC-011-R12 sanitise drops unknown ids, keeps the snake owned, fixes the equipped skin and clamps coins', () => {
    expect(sanitizeSkins({ coins: 12.7, ownedSkins: ['capy', 'dragon', 'capy', 7], equippedSkin: 'capy' }, cfg))
      .toEqual({ coins: 12, ownedSkins: ['snake', 'capy'], equippedSkin: 'capy' });
    expect(sanitizeSkins({ coins: -5, ownedSkins: 'x', equippedSkin: 'pup' }, cfg)).toEqual(defaultSkinState());
    expect(sanitizeSkins({}, cfg)).toEqual(defaultSkinState());
    expect(sanitizeSkins({ coins: Number.NaN, ownedSkins: ['ginger'], equippedSkin: 'tuxedo' }, cfg))
      .toEqual({ coins: 0, ownedSkins: ['snake', 'ginger'], equippedSkin: 'snake' });
  });
  it('SKA-R15 rarity comes from the tier in skins.list', () => {
    const withKoi = loadBalance(j => { j.skins.list.push(EPIC_FIXTURE); }).skins;
    expect(skinRarity(withKoi, 'koi')).toBe('epic');
  });
  it('SKA-R15 the meta tier list equals the core tier list (src/meta may not import src/core)', () => {
    expect([...SKIN_TIERS]).toEqual([...CORE_SKIN_TIERS]);
    expectTypeOf<SkinTier>().toEqualTypeOf<CoreSkinTier>();
  });
});
