import { describe, expect, it } from 'vitest';
import { defaultSave, load, memoryStore, save, type SaveDataV2 } from '../../src/meta';
import { createSession, saveRulesOf } from '../../src/session';
import { processEvents } from '../../src/session/session';
import { loadBalance } from '../support/balance';

const b = loadBalance(), TODAY = 20_000;
const DIED = [{ type: 'died', cause: 'wall', x: 0, y: 0 }] as const;

function player(patch: Partial<SaveDataV2> | null = null, seed = () => 1) {
  const store = memoryStore();
  if (patch) save(store, { ...defaultSave(), skillCast: false, ...patch });
  const open = () => createSession({ balance: b, store, newSeed: seed, today: () => TODAY, now: () => 0 });
  const s = open();
  const run = (session = s): void => { session.startRun(1); processEvents(session, [...DIED]); };
  return { s, store, open, run };
}

describe('ONB-R14 R15 the first run', () => {
  it('ONB-R9 starts without a skill and without energy', () => {
    const { s } = player();
    expect(s.onboarding()).toEqual({ step: 'intro', firstRun: true, skillCast: false });
    expect(s.loadoutModel()).toEqual({ unlocked: [], slotCount: 1, selection: [null, null] });
    s.startRun(1);
    expect(s.snapshot()).toMatchObject({ skillsOff: true, energy: 0 });
    expect(s.snapshot().skills.map(k => k.id)).toEqual([null, null]);
  });
  it('ONB-R15 brings 10 marbles near the guarantee, energy for one cast and the next step, but no gift of the day', () => {
    const { s, run } = player({ onboarding: 'play' });
    run();
    expect(s.summary()).toMatchObject({ firstRun: true, gift: null, marblesTotal: 10 });
    expect(s.save()).toMatchObject({ onboarding: 'skill', marbles: 10, pity: 30, carriedEnergy: 40, marbleUnlocked: true, giftStep: 0, coins: 0 });
  });
  it('ONB-R20 after a skip the gifts are the same and only a dot is left', () => {
    const { s, run } = player({ onboarding: 'play' });
    s.skipOnboarding();
    expect(s.onboarding()).toMatchObject({ step: 'free', firstRun: true });
    run();
    expect(s.save()).toMatchObject({ onboarding: 'dot', marbles: 10, pity: 30, carriedEnergy: 40 });
  });
  it('ONB-R14 a run that is broken off brings nothing and is played again as the first', () => {
    const { s, open } = player({ onboarding: 'play' });
    s.startRun(1);
    s.quit();
    expect(s.save()).toMatchObject({ onboarding: 'play', marbles: 0, marbleUnlocked: false });
    const again = open();
    again.startRun(1);
    expect(again.snapshot().skillsOff).toBe(true);
  });
  it('ONB-R27 a debug run is no first run', () => {
    const { s } = player({ onboarding: 'play' });
    s.startRun(12, 'home', true);
    expect(s.snapshot()).not.toHaveProperty('skillsOff');
    processEvents(s, [...DIED]);
    expect(s.save()).toMatchObject({ onboarding: 'play', pity: 0 });
  });
});

describe('ONB-R17 R22 R23 the second run', () => {
  it('ONB-R17 Slow-mo is there and its slot is empty until EQUIP; a run fills it anyway', () => {
    const { s, run } = player({ onboarding: 'play' });
    run();
    expect(s.loadoutModel()).toEqual({ unlocked: ['slowmo'], slotCount: 1, selection: [null, null] });
    s.confirmLoadout(['slowmo', null]);
    expect(s.loadoutModel().selection).toEqual(['slowmo', null]);
    const other = player({ onboarding: 'play' });
    other.run();
    other.s.startRun(1);
    expect(other.s.snapshot()).toMatchObject({ energy: 40 });
    expect(other.s.snapshot()).not.toHaveProperty('skillsOff');
    expect(other.s.snapshot().skills[0]).toMatchObject({ id: 'slowmo', affordable: true });
  });
  it('ONB-R15 brings the first gift of the day', () => {
    const { s, run } = player({ onboarding: 'play' });
    run();
    run();
    expect(s.summary()).toMatchObject({ firstRun: false, gift: { day: 1, kind: 'coins' } });
    expect(s.save().pity).toBe(30); // the gifts of the first run come once
  });
  it('ONB-R23 the first cast is saved at once', () => {
    const { s, store, run } = player({ onboarding: 'play' });
    run();
    s.startRun(1);
    processEvents(s, [{ type: 'skillUsed', slot: 0, skill: 'slowmo', level: 1, energyBefore: 40, energyAfter: 0 } as never]);
    expect(load(store, saveRulesOf(b)).skillCast).toBe(true);
  });
  it('ONB-R3 each step is saved at once', () => {
    const { s, open } = player({ onboarding: 'skill' });
    s.advanceOnboarding();
    expect(open().onboarding().step).toBe('shop');
    s.advanceOnboarding();
    expect(open().onboarding()).toMatchObject({ step: 'done', firstRun: false });
  });
});

it('ONB-R24 1,000 new players get a green egg with a new Common within the first 10 marbles', () => {
  for (let i = 1; i <= 1000; i++) {
    let n = i * 7919;
    const { s, run } = player({ onboarding: 'play' }, () => (n = (n * 16807) % 2147483647));
    run();
    let skin = false;
    for (let shot = 0; shot < 10 && !skin; shot++) {
      const r = s.shoot();
      if (r.ok && r.pocket === 'egg') {
        expect(r.egg).toMatchObject({ colour: 'common', prize: { kind: 'skin' } });
        skin = true;
      }
    }
    expect(skin, `player ${i}`).toBe(true);
  }
});
