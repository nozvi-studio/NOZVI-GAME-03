import { describe, expect, it } from 'vitest';
import { skinsFixture } from '../support/skins';
import { oddsSheetRows, pushState, fmtPercent, toPct, shotReaction, marbleTransform, duplicateShowcase } from '../../src/game/flow/marbleView';
import { loadBalance } from '../support/balance';
import { oddsTable, rarityOdds } from '../../src/meta';
import type { MarbleModel } from '../../src/session';

const model = (marbles: number): MarbleModel => {
  const cfg = loadBalance().marbleMachine;
  return { marbleUnlocked: true, marbles, coins: 0, equipped: 'snake', odds: oddsTable(cfg), rarityOdds: rarityOdds(cfg), pityLimit: cfg.pityLimit };
};

describe('MM-R4 push state', () => {
  it('MM-R4 disabled at 0 marbles, pressed while firing, otherwise idle', () => {
    expect(pushState(model(0), false)).toBe('disabled');
    expect(pushState(model(3), false)).toBe('idle');
    expect(pushState(model(3), true)).toBe('pressed');
    expect(pushState(model(0), true)).toBe('disabled');
  });
});

describe('MM-R6 odds sheet rows follow the config', () => {
  it('MM-R6 rows are GDD 30 / 17.5 / 5 / 17.5 / 30 and sum to 100', () => {
    const rows = oddsSheetRows(model(1));
    expect(rows.map(r => r.percent)).toEqual(['30%', '17.5%', '5%', '17.5%', '30%']);
    expect(rows.map(r => r.kind)).toEqual(['coins', 'coins', 'mystery', 'coins', 'coins']);
    expect(rows.map(r => r.amount)).toEqual([10, 25, 0, 25, 10]);
  });
  it('MM-R6 formats percentages without trailing zeros', () => {
    expect(fmtPercent(30)).toBe('30%');
    expect(fmtPercent(17.5)).toBe('17.5%');
    expect(fmtPercent(73.68421)).toBe('73.7%');
  });
});

describe('MM-R3 percent of canvas', () => {
  it('MM-R3 toPct converts canvas px to a CSS percentage', () => {
    expect(toPct(509.5, 1019)).toBe('50%');
    expect(toPct(0, 1544)).toBe('0%');
  });
});

describe('MM-R5 mascot reaction to a shot (owner 2026-12-11)', () => {
  it('MM-R5 Mystery (new skin or duplicate) celebrates, even on the last marble', () => {
    expect(shotReaction({ kind: 'skin', skinId: 'pup', rarity: 'common' }, 3)).toBe('celebrate');
    expect(shotReaction({ kind: 'duplicate', rarity: 'rare', amount: 100 }, 0)).toBe('celebrate');
  });
  it('MM-R5 a coin slot pokes, and the last marble spent on coins shakes the head (denied, owner: no grey face)', () => {
    expect(shotReaction({ kind: 'coins', amount: 10 }, 5)).toBe('poke');
    expect(shotReaction({ kind: 'coins', amount: 25 }, 0)).toBe('denied');
  });

  it('MM-R21 marbleTransform moves the marble by its own size so only transform changes', () => {
    // A marble element of 28 cabinet px placed at left 0 / top 0: translate by (x - r) / (2r) of its size.
    expect(marbleTransform(14, 14, 14)).toBe('translate(0%, 0%)');
    expect(marbleTransform(42, 70, 14)).toBe('translate(100%, 200%)');
  });
});

const SHOWCASE_SKINS = skinsFixture(['snake', 'ginger', 'capy', 'pup', 'tux'], { tux: 'rare' }, { common: 100, rare: 300, epic: 1000 });
describe('MM-R41 duplicateShowcase', () => {
  it('MM-R41 picks an owned skin of the rolled rarity, never the default skin', () => {
    const owned = ['snake', 'ginger', 'capy', 'pup'];
    for (let seed = 0; seed < 50; seed++) {
      const id = duplicateShowcase(owned, 'common', SHOWCASE_SKINS, seed);
      expect(['ginger', 'capy', 'pup']).toContain(id);
    }
  });
  it('MM-R41 is deterministic and ignores the order of ownedSkins', () => {
    const a = duplicateShowcase(['snake', 'pup', 'ginger', 'capy'], 'common', SHOWCASE_SKINS, 12345);
    const b = duplicateShowcase(['capy', 'ginger', 'snake', 'pup'], 'common', SHOWCASE_SKINS, 12345);
    expect(a).toBe(b);
  });
  it('MM-R41 uses a stream derived from the seed, not the raw seed', () => {
    const owned = ['ginger', 'capy', 'pup'];
    const same = Array.from({ length: 30 }, (_, s) => duplicateShowcase(owned, 'common', SHOWCASE_SKINS, s) === ['ginger', 'capy', 'pup'][s % 3]);
    expect(same.every(Boolean)).toBe(false);
  });
  it('MM-R41 returns null when no owned skin has that rarity', () => {
    expect(duplicateShowcase(['snake', 'ginger'], 'rare', SHOWCASE_SKINS, 1)).toBeNull();
  });
});
