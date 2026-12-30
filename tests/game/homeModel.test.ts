// tests/game/homeModel.test.ts — MEC-008-R4 D4-P3 simplified Home (owner ruling 2026-11-23)
import { describe, expect, it } from 'vitest';
import { canAffordUnowned, homeView } from '../../src/game/flow/homeModel';
import { createSession, type HomeModel } from '../../src/session';
import type { SaveDataV2 } from '../../src/meta';
import { loadBalance } from '../support/balance';
import { playerStore } from '../support/playerStore';

const base: HomeModel = {
  marbleUnlocked: false, marbles: 0,
  checkpoints: [],
  defaultStart: 1,
  carriedEnergy: 0,
  nextMilestone: { reach: 10, requiresClear: false },
  showLoadout: false,
};

describe('homeModel (D4-P3 simplified Home)', () => {
  it('MEC-008-R4 simplified Home plays L1 without checkpoints', () => {
    const v = homeView(base);
    expect(v.playLevel).toBe(1);
  });

  it('MEC-008-R4 simplified Home plays the highest unlocked checkpoint', () => {
    const v = homeView({ ...base, checkpoints: [5, 10], defaultStart: 10 });
    expect(v.playLevel).toBe(10);
  });

  it('MEC-008-R11 status pill shows next checkpoint L10, then L15, then clear L30, then Starts at', () => {
    expect(homeView({ ...base, nextMilestone: { reach: 10, requiresClear: false } }).status)
      .toEqual({ key: 'home.status.next', level: 10 });
    expect(homeView({ ...base, nextMilestone: { reach: 15, requiresClear: false } }).status)
      .toEqual({ key: 'home.status.next', level: 15 });
    expect(homeView({ ...base, nextMilestone: { reach: 30, requiresClear: true } }).status)
      .toEqual({ key: 'home.status.nextClear', level: 30 });
    expect(homeView({ ...base, checkpoints: [30], defaultStart: 30, nextMilestone: null }).status)
      .toEqual({ key: 'home.status.startsAt', level: 30 });
  });

  it('D4-P3-R2 bubble says Lets eat on first run and Ready for Ln otherwise', () => {
    expect(homeView(base).bubble).toEqual({ key: 'home.bubble.first', level: 1 });
    expect(homeView({ ...base, checkpoints: [10], defaultStart: 10 }).bubble)
      .toEqual({ key: 'home.bubble.ready', level: 10 });
  });

  describe('ECO-R32 the dot of the Skin tab', () => {
    const TODAY = 20_000, RARES = loadBalance().skins.list.filter(k => k.tier === 'rare').map(k => k.id);
    const COMMONS = loadBalance().skins.list.filter(k => k.tier === 'common').map(k => k.id);
    const dot = (patch: Partial<SaveDataV2>): boolean => canAffordUnowned(createSession({
      balance: loadBalance(), store: playerStore(patch), newSeed: () => 1, today: () => TODAY, now: () => 0,
    }).skinsModel());
    it('D4-P3-R2 ECO-R32 a Common that can be paid lights it', () => {
      expect([dot({ coins: 799, ownedSkins: RARES }), dot({ coins: 800, ownedSkins: RARES })]).toEqual([false, true]);
      expect(dot({ coins: 9999, ownedSkins: [...COMMONS, ...RARES] })).toBe(false);
    });
    it('ECO-R32 a pack lights it until it is bought today; "?" shards never do', () => {
      expect([dot({ coins: 599, ownedSkins: COMMONS }), dot({ coins: 600, ownedSkins: COMMONS })]).toEqual([false, true]);
      expect(dot({ coins: 600, ownedSkins: COMMONS, packDay: { rare: TODAY, epic: 0 } })).toBe(false);
      expect(dot({ wild: 500, ownedSkins: COMMONS })).toBe(false);
    });
  });
});
