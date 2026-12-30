import { describe, expect, it } from 'vitest';
import { charactersView } from '../../src/game/flow/charactersView';
import { createSession, type SkinsModel } from '../../src/session';
import type { SaveDataV2 } from '../../src/meta';
import { loadBalance } from '../support/balance';
import { playerStore } from '../support/playerStore';

const TODAY = 20_000;
const model = (coins: number, owned: string[], equipped: string, patch: Partial<SaveDataV2> = {}): SkinsModel => createSession({
  balance: loadBalance(), store: playerStore({ coins, ownedSkins: owned, equippedSkin: equipped, ...patch }),
  newSeed: () => 1, today: () => TODAY, now: () => 0,
}).skinsModel();

describe('MEC-011 characters view', () => {
  it('MEC-011-R16 token states: equipped, owned, locked; the previewed token is selected', () => {
    const v = charactersView(model(120, ['snake', 'ginger'], 'snake'), 'ginger');
    expect(v.tokens.slice(0, 5).map(t => t.state)).toEqual(['equipped', 'owned', 'locked', 'locked', 'locked']);
    expect(v.tokens.filter(t => t.selected).map(t => t.id)).toEqual(['ginger']);
  });
  it('MEC-011-R17 ECO-R26 action button per state of the previewed Common', () => {
    const m = model(850, ['snake', 'ginger'], 'snake'), poor = model(350, ['snake'], 'snake');
    expect(charactersView(m, 'snake').action).toEqual({ kind: 'equipped', pack: false, price: 0, missing: 0 });
    expect(charactersView(m, 'ginger').action).toEqual({ kind: 'equip', pack: false, price: 800, missing: 0 });
    expect(charactersView(m, 'pup').action).toEqual({ kind: 'buy', pack: false, price: 800, missing: 0 });
    expect(charactersView(poor, 'pup').action).toEqual({ kind: 'need', pack: false, price: 800, missing: 450 });
    expect(charactersView(m, 'pup').shards).toBeNull();
  });
  it('ECO-R27 a locked Rare sells a pack: buy, too few coins, bought today', () => {
    const save = { shards: { capy: 40 } }, bought = { ...save, packDay: { rare: TODAY, epic: 0 } };
    const rich = charactersView(model(700, ['snake'], 'snake', save), 'capy');
    expect(rich).toMatchObject({ locked: true, shards: { have: 40, need: 80 }, action: { kind: 'buy', pack: true, price: 600 } });
    expect(charactersView(model(450, ['snake'], 'snake', save), 'capy').action).toEqual({ kind: 'need', pack: true, price: 600, missing: 150 });
    for (const coins of [0, 700]) // the day counts before the coins
      expect(charactersView(model(coins, ['snake'], 'snake', bought), 'capy').action.kind).toBe('today');
  });
  it('ECO-R27 an owned Rare has no shards and is put on', () => {
    const v = charactersView(model(0, ['snake', 'capy'], 'snake'), 'capy');
    expect(v).toMatchObject({ shards: null, action: { kind: 'equip', pack: false } });
  });
  it('META3-R11 a locked preview is flagged; owned count over total', () => {
    const m = model(500, ['snake', 'ginger'], 'snake');
    expect(charactersView(m, 'capy')).toMatchObject({ locked: true, ownedCount: 2, total: 15 });
    expect(charactersView(m, 'ginger').locked).toBe(false);
  });
  it('MEC-011-R15 an unknown preview id falls back to the equipped skin', () => {
    expect(charactersView(model(0, ['snake'], 'snake'), 'dragon').preview).toBe('snake');
  });
  it('MEC-011-R14 name, rarity and perk of the previewed skin', () => {
    const v = charactersView(model(0, ['snake'], 'snake'), 'capy');
    expect(v.name).toBe('Capybara'); expect(v.rarity).toBe('rare'); expect(v.perk).toBe('Sparkle bite · Leaf trail');
  });
});
