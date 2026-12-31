import { describe, expect, it } from 'vitest';
import { STARTER_SKIN } from '../../src/core/economyBalance';
import { DEFAULT_SKIN } from '../../src/meta';
import { loadBalance } from '../support/balance';

type Json = { economy: any; marbleMachine: any; skins: any };

describe('ECO-R34 config of economy v2', () => {
  it('ECO-R34 the shipped config holds the agreed numbers', () => {
    expect(loadBalance().economy).toEqual({
      mangoesPerMarble: 2, welcomeMarbles: 10, welcomePity: 30, welcomeEnergy: 40,
      eggWeights: { common: 70, rare: 25, epic: 5 }, eggCoins: { common: 160, rare: 200, epic: 400 }, eggWild: { rare: 10, epic: 20 },
      commonPrice: 800,
      shards: { pack: 10, need: { rare: 80, epic: 200 }, packPrice: { rare: 600, epic: 1200 },
        wildPrice: { rare: 50, epic: 100 }, wildMax: 500 },
      dailyGift: { steps: [{ coins: 50, marbles: 0 }, { coins: 0, marbles: 10 }, { coins: 100, marbles: 0 },
        { coins: 0, marbles: 15 }, { coins: 150, marbles: 0 }, { coins: 0, marbles: 20 }] },
    });
  });
  it('the keys of the old economy are gone', () => {
    const b = loadBalance() as unknown as { marbleMachine: object; skins: object };
    expect(Object.keys(b.marbleMachine).sort()).toEqual(['pityLimit', 'shotCost', 'slots', 'weightTotal']);
    expect(Object.keys(b.skins)).toEqual(['list']);
  });
  it.each<[string, (j: Json) => void, RegExp]>([
    ['need.rare 85', j => { j.economy.shards.need.rare = 85; }, /economy\.shards\.need\.rare .*packs/],
    ['need.epic 195', j => { j.economy.shards.need.epic = 195; }, /economy\.shards\.need\.epic .*packs/],
    ['eggWild.epic 15', j => { j.economy.eggWild.epic = 15; }, /economy\.eggWild\.epic .*packs/],
    ['wildMax 505', j => { j.economy.shards.wildMax = 505; }, /economy\.shards\.wildMax .*packs/],
    ['wildPrice.rare 55', j => { j.economy.shards.wildPrice.rare = 55; }, /economy\.shards\.wildPrice\.rare .*packs/],
    ['pack 0', j => { j.economy.shards.pack = 0; }, /economy\.shards\.pack/],
    ['welcomePity 40', j => { j.economy.welcomePity = 40; }, /economy\.welcomePity/],
    ['welcomeMarbles 9', j => { j.economy.welcomeMarbles = 9; }, /economy\.welcomeMarbles/],
    ['welcomeEnergy below a cast', j => { j.economy.welcomeEnergy = 39; }, /economy\.welcomeEnergy/],
    ['welcomeEnergy over the carry', j => { j.economy.welcomeEnergy = 51; }, /economy\.welcomeEnergy/],
    ['shotCost 2', j => { j.marbleMachine.shotCost = 2; }, /economy\.welcomeMarbles/],
    ['eggWeights.common 0', j => { j.economy.eggWeights.common = 0; }, /economy\.eggWeights\.common/],
    ['snake as the only Common', j => {
      j.skins.list = j.skins.list.filter((s: { id: string; tier: string }) => s.id === 'snake' || s.tier !== 'common');
    }, /skins\.list .*Common/],
    ['no gift before the egg', j => { j.economy.dailyGift.steps = []; }, /economy\.dailyGift\.steps/],
    ['an empty gift', j => { j.economy.dailyGift.steps[2] = { coins: 0, marbles: 0 }; }, /economy\.dailyGift\.steps\[2\]/],
    ['no economy section', j => { delete j.economy; }, /economy/],
  ])('ECO-R34 refuses %s', (_name, patch, message) => {
    expect(() => loadBalance(patch)).toThrow(message);
  });
  it('ECO-R3 core and meta mean the same starter skin', () => {
    expect(STARTER_SKIN).toBe(DEFAULT_SKIN);
  });
});
