import { describe, expect, it } from 'vitest';
import { addEnergy, orbTick } from '../../src/core/energy';
import { createSim } from '../../src/core';
import { applyMidRunUnlocks } from '../../src/core/skillUnlocks';
import { initialState } from '../../src/core/sim';
import type { SimEvent } from '../../src/core/types';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const orbTickOf = (s: ReturnType<typeof initialState>, events: SimEvent[]): void => orbTick(s, b, { emit: (e: SimEvent) => { events.push(e); } } as never);

describe('ONB-R9 a run without skills', () => {
  it('ONB-R9 no orb comes, with the switch off it does', () => {
    const orbs = (skillsOff: boolean): number => {
      const state = initialState(b, 3, { startLevel: 2, skillsOff }), events: SimEvent[] = [];
      for (let ms = 0; ms < b.energy.orbSpawnIntervalMs; ms++) orbTickOf(state, events);
      return events.filter(e => e.type === 'orbSpawned').length;
    };
    expect([orbs(true), orbs(false)]).toEqual([0, 1]);
  });
  it('ONB-R9 no gain fills the energy', () => {
    const off = initialState(b, 1, { skillsOff: true }), on = initialState(b, 1);
    expect([addEnergy(off, b, b.energy.goldenGain), off.energy]).toEqual([0, 0]);
    expect(addEnergy(on, b, b.energy.goldenGain)).toBe(b.energy.goldenGain);
  });
  it('ONB-R9 levels that open a skill or the second slot say nothing', () => {
    for (const level of [b.loadout.secondSlotLevel, b.skills.shield.unlockLevel]) {
      const s = initialState(b, 1, { skillsOff: true }), events: SimEvent[] = [];
      s.level = level;
      applyMidRunUnlocks(s, b, { emit: (e: SimEvent) => { events.push(e); } } as never);
      expect([events, s.loadout]).toEqual([[], [null, null]]);
    }
  });
  it('ONB-R9 the snapshot tells the screen, and a skill in the loadout is refused', () => {
    expect(createSim(b, 1, { skillsOff: true }).snapshot().skillsOff).toBe(true);
    expect(createSim(b, 1).snapshot()).not.toHaveProperty('skillsOff');
    expect(() => createSim(b, 1, { skillsOff: true, bestLevel: 12, loadout: ['slowmo', null] })).toThrow(RangeError);
  });
  it('ONB-R9 the same seed gives the same run', () => {
    const run = () => { const sim = createSim(b, 9, { skillsOff: true }); sim.advance(3000); return JSON.stringify(sim.snapshot()); };
    expect(run()).toBe(run());
  });
});
