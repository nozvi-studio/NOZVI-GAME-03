import { describe, expect, it } from 'vitest';
import { createSim, parseBalance } from '../../src/core';
import { rotMango } from '../../src/core/mango';
import { createSimInternal, stateOf } from '../../src/core/simInternal';
import { rngFrom, seedRng } from '../../src/core/rng';
import raw from '../../config/balance.json';

const shipped = parseBalance(structuredClone(raw));
const withDirector = (on: boolean) => { const j = structuredClone(raw); j.director.enabled = on; return parseBalance(j); };
const hazardCount = (sim: ReturnType<typeof createSim>) => {
  const s = sim.snapshot();
  return s.hazards.length + s.tiles.length + s.families.coconut.length + s.families.gate.length + s.families.spike.length
    + s.families.npc.length + s.families.bomb.length + (s.families.bird ? 1 : 0) + (s.families.shrink ? 1 : 0);
};

describe('BP-R8 director switch', () => {
  it('BP-R8 the internal directorEnabled override also enables rotten rocks and family intros', () => {
    const sim = createSimInternal(shipped, 1, { startLevel: 5 }, { directorEnabled: true, freezeSnake: true });
    sim.drainEvents();
    expect(sim.debugSkipTo(6)).toBe(true);
    const up = sim.drainEvents().find(e => e.type === 'levelUp');
    expect(up && 'unlocked' in up ? up.unlocked : undefined).toBeDefined();
    expect(sim.debugSkipTo(12)).toBe(true);
    const s = stateOf(sim);
    s.mango = { x: 1, y: 1, golden: false, leftMs: 1, totalMs: 1 };
    sim.drainEvents();
    sim.advance(1);
    expect(sim.drainEvents()).toContainEqual({ type: 'rotted', x: 1, y: 1, leftRock: true });
    expect(s.families.rottenRock).toHaveLength(1);
  });
  it('BP-R8 shipped balance has the director off', () => { expect(shipped.director.enabled).toBe(false); });
  it('BP-R8 director off: no random spawns over a long run on L23 (all families enabled)', () => {
    const sim = createSimInternal(withDirector(false), 3, { startLevel: 23 }, { freezeSnake: true, ignoreOutcomes: true });
    for (let i = 0; i < 60; i++) { sim.advance(1000); expect(hazardCount(sim)).toBe(0); }
  });
  it('BP-R8 director on: the same run spawns hazards', () => {
    const sim = createSimInternal(withDirector(true), 3, { startLevel: 23 }, { freezeSnake: true, ignoreOutcomes: true });
    let seen = 0; for (let i = 0; i < 60; i++) { sim.advance(1000); seen += hazardCount(sim); }
    expect(seen).toBeGreaterThan(0);
  });
  it('BP-R8 director off: levelUp carries no family intro', () => {
    const sim = createSim(withDirector(false), 1, { startLevel: 5 });
    sim.drainEvents(); expect(sim.debugSkipTo(6)).toBe(true);
    const up = sim.drainEvents().find(e => e.type === 'levelUp');
    expect(up && 'unlocked' in up ? up.unlocked : undefined).toBeUndefined();
  });
  it('BP-R8 director off: a rotted mango never becomes a rottenRock on L12', () => {
    const b = withDirector(false), s = structuredClone(stateOf(createSim(b, 1, { startLevel: 12 })));
    rotMango(s, b, rngFrom(seedRng(1)));
    expect(s.families.rottenRock.length).toBe(0);
  });
});
