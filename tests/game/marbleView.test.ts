import { describe, expect, it } from 'vitest';
import { eggColours, eggOddsRows, oddsSheetRows, pushState, fmtPercent, toPct, shotReaction, marbleTransform, coinsOf, wonSkin, type OkShot } from '../../src/game/flow/marbleView';
import { loadBalance } from '../support/balance';
import { createSession, type MarbleModel } from '../../src/session';
import { playerStore } from '../support/playerStore';
import { coinEgg, coinPocket, shardEgg, skinEgg, wildEgg } from '../support/shots';

const model = (marbles: number): MarbleModel => createSession({
  balance: loadBalance(), store: playerStore({ marbles, ownedSkins: ['snake', 'pup'] }), newSeed: () => 1, today: () => 20_000, now: () => 0,
}).marbleModel();

describe('MM-R4 push state', () => {
  it('MM-R4 disabled at 0 marbles, pressed while firing, otherwise idle', () => {
    expect(pushState(model(0), false)).toBe('disabled');
    expect(pushState(model(3), false)).toBe('idle');
    expect(pushState(model(3), true)).toBe('pressed');
    expect(pushState(model(0), true)).toBe('disabled');
  });
});

describe('MM-R6 odds sheet rows follow the config', () => {
  it('MM-R6 ECO-R25 pockets that pay the same share a row: 60 / 35 / 5, the egg last', () => {
    const rows = oddsSheetRows(model(1));
    expect(rows.map(r => r.percent)).toEqual(['60%', '35%', '5%']);
    expect(rows.map(r => r.kind)).toEqual(['coins', 'coins', 'mystery']);
    expect(rows.map(r => r.amount)).toEqual([10, 25, 0]);
  });
  it('ECO-R25 the colours have their real odds and say what they give; a colour without a skin is left out', () => {
    const m = model(1);
    const ROOM = { pack: 10, wildMax: 500 };
    expect(eggColours(m)).toEqual(['common', 'rare']);
    expect(eggOddsRows({ ...m, wild: 490 }, ROOM).map(r => r.full)).toEqual([null, null]); // ECO-R6
    expect(eggOddsRows({ ...m, wild: 500 }, ROOM).map(r => r.full)).toEqual([null, 200]);
    expect(eggOddsRows(m, ROOM).map(({ tier, percent, gives }) => [tier, percent, gives.key, gives.params])).toEqual([
      ['common', '73.7%', 'marble.odds.gives.common', { n: 160 }], ['rare', '26.3%', 'marble.odds.gives.rare', { pack: 10, n: 10 }],
    ]);
    const all = eggOddsRows({ ...m, eggOdds: { common: 70, rare: 25, epic: 5 } }, ROOM);
    expect(all.map(r => r.gives.key.split('.').at(-1))).toEqual(['common', 'rareUp', 'epic']); // ECO-R5 a complete purple becomes gold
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

describe('ECO-R5 what a shot brought', () => {
  it('ECO-R5 coins come from a coin pocket or from an egg', () => {
    const coins = [coinPocket(10), coinEgg(160), skinEgg(), shardEgg(), wildEgg()].map(s => coinsOf(s as OkShot));
    expect(coins).toEqual([10, 160, 0, 0, 0]);
  });
  it('ECO-R8 a skin comes from a green egg or with the last pack', () => {
    const won = [skinEgg('pup'), skinEgg('otter', 'rare'), shardEgg('otter'), wildEgg(), coinEgg()]
      .map(s => s.pocket === 'egg' ? wonSkin(s.egg.prize) : null);
    expect(won).toEqual(['pup', 'otter', null, null, null]);
  });
});

describe('MM-R5 mascot reaction to a shot (owner 2026-12-11)', () => {
  it('MM-R5 an egg celebrates, even on the last marble', () => {
    expect(shotReaction('egg', 3)).toBe('celebrate');
    expect(shotReaction('egg', 0)).toBe('celebrate');
  });
  it('MM-R5 a coin slot pokes, and the last marble spent on coins shakes the head (denied, owner: no grey face)', () => {
    expect(shotReaction('coins', 5)).toBe('poke');
    expect(shotReaction('coins', 0)).toBe('denied');
  });

  it('MM-R21 marbleTransform moves the marble by its own size so only transform changes', () => {
    // A marble element of 28 cabinet px placed at left 0 / top 0: translate by (x - r) / (2r) of its size.
    expect(marbleTransform(14, 14, 14)).toBe('translate(0%, 0%)');
    expect(marbleTransform(42, 70, 14)).toBe('translate(100%, 200%)');
  });
});
