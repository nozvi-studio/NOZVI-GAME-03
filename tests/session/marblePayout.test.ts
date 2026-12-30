import { expect, it } from 'vitest';
import { createSim } from '../../src/core';
import { createSession } from '../../src/session';
import { processEvents } from '../../src/session/session';
import { defaultSave, load, loadLog, memoryStore, save, SAVE_KEY } from '../../src/meta';
import type { KeyValueStore } from '../../src/meta';
import { loadBalance } from '../support/balance';
import { rules } from './support';

// Use a real sim with its first mango directly ahead, so payout is tested from actual eating.
const balance = loadBalance();
const seed = (() => {
  for (let n = 1; n <= 1000; n++) {
    const snap = createSim(balance, n).snapshot();
    if (snap.mango && snap.mango.y === 8 && snap.mango.x > 8) return n;
  }
  throw new Error('No straight-line mango seed');
})();
const make = (mangoesPerMarble = 1) => {
  const b = loadBalance(j => { j.economy.mangoesPerMarble = mangoesPerMarble; });
  const store = memoryStore();
  save(store, { ...defaultSave(), marbles: 7 });
  const writes: string[] = [];
  const recording: KeyValueStore = { get: key => store.get(key), set: (key, value) => {
    if (key === SAVE_KEY) writes.push(value);
    store.set(key, value);
  } };
  const s = createSession({ balance: b, store: recording, newSeed: () => seed, today: () => 20_000, now: () => 1000 });
  const eat = () => {
    const mango = s.snapshot().mango!;
    s.frame((mango.x - 8) * s.snapshot().tickMs);
    expect(s.snapshot().eatenInRun).toBe(1);
  };
  return { s, store, writes, eat };
};

for (const cause of ['death', 'clear', 'quit'] as const) {
  it(`MEC-009-R2 ${cause} ${cause === 'quit' ? 'pays nothing' : 'pays eaten mangoes'} including debug runs`, () => {
    for (const debug of [false, true]) {
      const { s, store, eat } = make();
      s.startRun(1, 'home', debug); eat();
      if (cause === 'death') processEvents(s, [{ type: 'died', cause: 'wall', x: 0, y: 0 }]);
      else if (cause === 'clear') processEvents(s, [{ type: 'runWon', score: s.snapshot().score, timeMs: s.snapshot().timeMs }]);
      else s.quit();
      // MEC-009-R2 owner 2026-12-13: quit pays nothing, including debug runs.
      const earned = cause === 'quit' ? 0 : 1;
      expect(load(store, rules)).toMatchObject({ marbles: 7 + earned, marbleUnlocked: true });
      expect(s.summary()).toMatchObject({ marblesEarned: earned, marblesTotal: 7 + earned });
      expect(loadLog(store).entries.at(-1)).toMatchObject({ type: 'run_end', marbles: earned });
      if (debug) expect(s.save()).toMatchObject({ bestLevel: 0, unlockedCheckpoints: [], fullClear: false });
    }
  });
}

it('MEC-009-R1 ECO-R1 the odd mango is kept, and quitting neither uses nor adds to it', () => {
  const { s, eat } = make(2);
  const die = () => processEvents(s, [{ type: 'died', cause: 'wall', x: 0, y: 0 }]);
  s.startRun(1); eat(); die();
  expect(s.summary()).toMatchObject({ marblesEarned: 0, marblesTotal: 7 });
  expect(s.save().mangoCarry).toBe(1);
  s.startRun(1); eat(); s.quit();
  expect(s.save()).toMatchObject({ marbles: 7, mangoCarry: 1 });
  s.startRun(1); eat(); die();
  expect(s.summary()).toMatchObject({ marblesEarned: 1, marblesTotal: 8 });
  expect(s.save()).toMatchObject({ marbles: 8, mangoCarry: 0 });
});

it('MEC-009-R1/R2 quit pays zero at any rate or with zero eaten', () => {
  const { s, eat } = make();
  s.startRun(1); eat(); s.quit();
  // MEC-009-R2 owner 2026-12-13 supersedes quit payout at any rate.
  expect(s.save().marbles).toBe(7);
  expect(s.summary()).toMatchObject({ marblesEarned: 0, marblesTotal: 7 });
  s.startRun(1); s.quit();
  expect(s.summary()).toMatchObject({ marblesEarned: 0, marblesTotal: 7 });
});

it('MEC-009-R2/R3 quit preserves marbles, best score and carried energy in the same write', () => {
  const { s, store, writes, eat } = make();
  s.startRun(1); eat();
  const score = s.snapshot().score;
  expect(score).toBeGreaterThan(0);
  writes.length = 0;
  s.quit();
  expect(writes).toHaveLength(1);
  // MEC-009-R2 owner 2026-12-13: quit still saves progression but pays no marbles.
  expect(JSON.parse(writes[0]!).data).toMatchObject({ bestScore: score, marbles: 7, carriedEnergy: s.summary()!.carriedEnergy });
  expect(load(store, rules)).toMatchObject({ bestScore: score, marbles: 7 });
  expect(createSession({ balance, store, newSeed: () => seed, today: () => 20_000, now: () => 0 }).marbleModel().marbles).toBe(7);
});

it('MEC-009-R2 abandoning an active run and quitting twice pay nothing', () => {
  const { s, store, eat } = make();
  s.startRun(1); eat(); s.startRun(1);
  // MEC-009-R2 owner 2026-12-13: abandoned runs and quit pay nothing.
  expect(s.save()).toMatchObject({ marbles: 7, marbleUnlocked: true });
  expect(loadLog(store).entries.filter(r => r.type === 'run_end')).toHaveLength(1);
  eat(); s.quit(); s.quit();
  processEvents(s, [{ type: 'died', cause: 'wall', x: 0, y: 0 }]);
  expect(s.save().marbles).toBe(7);
  expect(loadLog(store).entries.filter(r => r.type === 'run_end')).toHaveLength(2);
});

it('MEC-009-R5 first zero-mango run end unlocks both public models and survives reload', () => {
  const { s, store } = make();
  expect(s.homeModel()).toMatchObject({ marbleUnlocked: false, marbles: 7 });
  expect(s.marbleModel()).toMatchObject({ marbleUnlocked: false });
  s.startRun(1);
  expect(s.save().marbleUnlocked).toBe(false);
  s.quit();
  expect(s.homeModel()).toMatchObject({ marbleUnlocked: true, marbles: 7 });
  expect(s.marbleModel()).toMatchObject({ marbleUnlocked: true });
  expect(load(store, rules).marbleUnlocked).toBe(true);
});

it('MEC-009-R2 pausing, hiding and reloading an unfinished run pay nothing', () => {
  const { s, store, eat } = make();
  s.startRun(1); eat(); s.pause(); s.hidden();
  expect(load(store, rules)).toMatchObject({ marbles: 7, marbleUnlocked: false });
  expect(createSession({ balance, store, newSeed: () => seed, today: () => 20_000, now: () => 0 }).save().marbles).toBe(7);
});
