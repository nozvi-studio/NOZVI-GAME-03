import { describe, expect, it } from 'vitest';
import { simulateShot, type PrizeSlot } from '../../src/game/marble/marbleSim';
import { LAUNCH_TABLE, LAUNCH_TABLE_SIZE, launchSeed } from '../../src/game/marble/launchTable';

const TABLE_TIMEOUT_MS = 300_000;
const EARLY_WALL_FRAMES = 3; // MM-R46 same window as tests/game/marbleSim.test.ts (early wall contact at the gate mouth, frames 1-3)

describe('MM-R47 launch-seed table', () => {
  it('MM-R47 every table seed lands in its slot on the first trial', () => {
    for (let slot = 0; slot < 5; slot++) {
      for (const seed of LAUNCH_TABLE[slot]) {
        const shot = simulateShot(slot as PrizeSlot, seed);
        expect(shot.ok, `slot ${slot} seed ${seed}`).toBe(true);
        expect(shot.landedSlot).toBe(slot);
        expect(shot.tries).toBe(1);
      }
    }
  }, TABLE_TIMEOUT_MS);

  it('MM-R46 / MM-R47 no table seed touches a wall in the first frames (early wall contact at the mouth)', () => {
    for (let slot = 0; slot < 5; slot++) {
      for (const seed of LAUNCH_TABLE[slot]) {
        const early = simulateShot(slot as PrizeSlot, seed).hits.filter(h => h.kind === 'wall' && h.frame <= EARLY_WALL_FRAMES);
        expect(early, `slot ${slot} seed ${seed}`).toHaveLength(0);
      }
    }
  }, TABLE_TIMEOUT_MS);

  it('MM-R47 table shape is 5 slots of unique uint32 seeds', () => {
    expect(LAUNCH_TABLE).toHaveLength(5);
    for (const row of LAUNCH_TABLE) {
      expect(row).toHaveLength(LAUNCH_TABLE_SIZE);
      expect(new Set(row).size).toBe(row.length);
      for (const seed of row) {
        expect(Number.isInteger(seed)).toBe(true);
        expect(seed).toBeGreaterThanOrEqual(0);
        expect(seed).toBeLessThanOrEqual(0xffffffff);
      }
    }
  });

  it('MM-R47 launchSeed is deterministic, in-table and spread', () => {
    const seen = new Set<number>();
    for (let s = 1; s <= 2000; s++) {
      for (let slot = 0; slot < 5; slot++) {
        const a = launchSeed(slot, s);
        expect(launchSeed(slot, s)).toBe(a);
        expect(LAUNCH_TABLE[slot]).toContain(a);
        if (slot === 2) seen.add(a);
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(200);
  });

  it('MM-R47 launchSeed falls back to the shot seed for an unknown slot', () => {
    expect(launchSeed(-1, 1234)).toBe(1234);
    expect(launchSeed(5, 1234)).toBe(1234);
    expect(launchSeed(1.5, 1234)).toBe(1234);
  });
});
