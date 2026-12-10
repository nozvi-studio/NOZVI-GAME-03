import { describe, expect, it } from 'vitest';
import { Console } from 'node:console';
import { MARBLE_LAYOUT, simulateShot, type PrizeSlot } from '../../src/game/marble/marbleSim';

// Write statistics directly to the worker streams, independent of console interception.
const statsConsole = new Console(process.stdout, process.stderr);

describe('MEC-010 headless passive marble spike', () => {
  for (const slot of [0, 1, 2, 3, 4] as const) {
    it(`MEC-010 reaches slot ${slot} for 20 seeds within the caps`, () => {
      const results = Array.from({ length: 20 }, (_, seed) => simulateShot(slot, seed));
      const tries = results.map(result => result.tries).sort((a, b) => a - b);
      const mean = tries.reduce((sum, value) => sum + value, 0) / tries.length;
      const p95 = tries[Math.ceil(tries.length * 0.95) - 1];
      statsConsole.log(`MEC-010 slot=${slot} success=${results.filter(r => r.ok).length}/20 mean=${mean.toFixed(2)} p95=${p95}`);
      expect(p95).toBeLessThanOrEqual(200);
      for (const result of results) {
        expect(result.ok).toBe(true);
        expect(result.landedSlot).toBe(slot);
        expect(result.tries).toBeGreaterThanOrEqual(1);
        expect(result.tries).toBeLessThanOrEqual(200);
        expect(result.frames.length).toBeGreaterThan(1);
        expect(result.frames.length).toBeLessThanOrEqual(360);
        expect(result.frames[0]).toEqual({ x: 770, y: 402 });
        const last = result.frames[result.frames.length - 1];
        expect(last.y).toBeGreaterThanOrEqual(1170);
        expect(last.x).toBeGreaterThan(180 + slot * 133 + 20);
        expect(last.x).toBeLessThan(180 + (slot + 1) * 133 - 20);
        expect(result.frames.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
        expect(result.hits.length).toBeGreaterThan(0);
        for (const hit of result.hits) {
          expect(hit.frame).toBeGreaterThanOrEqual(1);
          expect(hit.frame).toBeLessThan(result.frames.length);
          expect(['peg', 'bumper', 'wall']).toContain(hit.kind);
        }
      }
    }, 60_000);
  }

  it('MEC-010 repeats identical frames and collision events independently of prior shots', () => {
    const first = simulateShot(0, 123456789);
    simulateShot(4, 987654321);
    expect(simulateShot(0, 123456789)).toEqual(first);
    expect(first.ok).toBe(true);
  });

  it('MEC-010 target only selects the accepted trial, never steers a trial', () => {
    const trials = ([0, 1, 2, 3, 4] as PrizeSlot[]).map(slot => simulateShot(slot, 42, { maxTries: 1 }));
    for (const result of trials) {
      expect(result.frames).toEqual(trials[0].frames);
      expect(result.hits).toEqual(trials[0].hits);
      expect(result.landedSlot).toBe(trials[0].landedSlot);
      expect(result.tries).toBe(1);
    }
    expect(trials.filter(result => result.ok)).toHaveLength(1);
  });

  it('MEC-010 lower step budget returns a bounded unsuccessful replay', () => {
    const result = simulateShot(0, 42, { maxSteps: 2, maxTries: 1 });
    expect(result).toMatchObject({ ok: false, landedSlot: null, tries: 1 });
    expect(result.frames).toHaveLength(2);
    expect(MARBLE_LAYOUT.simulation.maxSteps).toBe(360);
  });

  it('MEC-010 rejects invalid inputs and options that would bypass the caps', () => {
    expect(() => simulateShot(5 as PrizeSlot, 0)).toThrow(RangeError);
    expect(() => simulateShot(0, NaN)).toThrow(RangeError);
    for (const maxTries of [0, -1, 1.5, 201, Infinity]) {
      expect(() => simulateShot(0, 0, { maxTries })).toThrow(RangeError);
    }
    for (const maxSteps of [0, -1, 1.5, 361, Infinity]) {
      expect(() => simulateShot(0, 0, { maxSteps })).toThrow(RangeError);
    }
  });
});
