import { describe, expect, it } from 'vitest';
import { charactersView } from '../../../src/game/flow/charactersView';

const m = { coins: 500, equipped: 'snake', skins: [
  { id: 'snake', owned: true, price: 0, rarity: 'common' },
  { id: 'ginger', owned: true, price: 300, rarity: 'common' },
  { id: 'capy', owned: false, price: 800, rarity: 'rare' },
] } as never;

describe('charactersView', () => {
  it('META3-R11 a locked preview is flagged; owned count over total', () => {
    expect(charactersView(m, 'capy')).toMatchObject({ locked: true, ownedCount: 2, total: 3, action: { kind: 'need' } });
    expect(charactersView(m, 'ginger')).toMatchObject({ locked: false, action: { kind: 'equip' } });
  });
});
