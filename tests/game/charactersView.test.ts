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
  it('ECO-R27 META3-R11 a locked Rare keeps its name, a locked Common does not', () => {
    const m = model(0, ['snake', 'ginger'], 'snake');
    expect(['capy', 'pup', 'ginger'].map(id => charactersView(m, id).nameHidden)).toEqual([false, true, false]);
  });
  it('ECO-R8 R9 the shards of the stage: tier, pack and whether eggs collect for this skin', () => {
    const m = model(0, ['snake'], 'snake', { shards: { capy: 40 }, collect: { rare: 'otter', epic: null } });
    expect(charactersView(m, 'capy').shards).toEqual({ tier: 'rare', have: 40, need: 80, pack: 10, collected: false });
    expect(charactersView(m, 'otter').shards).toEqual({ tier: 'rare', have: 0, need: 80, pack: 10, collected: true });
  });
  it('ECO-R13 R29 the exchange: none without "?" shards or for another skin, dimmed below the price, whatever the coin button says', () => {
    const at = (wild: number, id = 'capy', patch: Partial<SaveDataV2> = {}) => charactersView(model(0, ['snake'], 'snake', { wild, ...patch }), id);
    expect([at(0).exchange, at(40).exchange, at(50).exchange]).toEqual([null, { price: 50, ready: false }, { price: 50, ready: true }]);
    expect(at(60, 'pup').exchange).toBeNull();
    expect(at(60, 'snake').exchange).toBeNull();
    const today = at(60, 'capy', { packDay: { rare: TODAY, epic: 0 } });
    expect([today.action.kind, today.exchange?.ready, today.wild]).toEqual(['today', true, 60]);
  });
  it('ECO-R27 the tray: progress of locked skins with shards, and the mark of the collected one', () => {
    const v = charactersView(model(0, ['snake', 'hamster'], 'snake', { shards: { capy: 40 }, collect: { rare: 'otter', epic: null } }), 'snake');
    const token = (id: string) => v.tokens.find(x => x.id === id)!;
    expect(token('capy')).toMatchObject({ shards: { tier: 'rare', have: 40, need: 80 }, collected: false });
    expect(token('otter')).toMatchObject({ shards: { have: 0 }, collected: true });
    expect([token('hamster').shards, token('pup').shards]).toEqual([null, null]);
    expect(v.tokens.filter(x => x.collected).map(x => x.id)).toEqual(['otter']);
  });
  it('ECO-R12 R13 an Epic has the numbers of its own tier', () => {
    const base = model(1300, ['snake'], 'snake', { wild: 60 });
    const m: SkinsModel = { ...base, skins: base.skins.map(k => k.id === 'capy' ? { ...k, rarity: 'epic', shards: { have: 120, need: 200 } } : k) };
    expect(charactersView(m, 'capy')).toMatchObject({
      action: { kind: 'buy', pack: true, price: 1200 }, exchange: { price: 100, ready: false }, shards: { tier: 'epic', have: 120, need: 200 },
    });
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
