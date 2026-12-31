import { describe, expect, it } from 'vitest';
import {
  defaultSave, firstRunOpen, giftShown, load, memoryStore, nextStep, ONBOARDING_STEPS, save, SAVE_KEY, SAVE_VERSION, skippedStep, stepAfterFirstRun, validStep,
  type OnboardingStep,
} from '../../src/meta';
import { saveRulesOf } from '../../src/session/saveRules';
import { loadBalance } from '../support/balance';

const rules = saveRulesOf(loadBalance());
const table = (f: (s: OnboardingStep) => unknown): Record<string, unknown> => Object.fromEntries(ONBOARDING_STEPS.map(s => [s, f(s)]));

describe('ONB-R1 the steps', () => {
  it('ONB-R1 the guided way ends at done; what only a run or a skip can change stays', () => {
    expect(table(nextStep)).toEqual({ intro: 'egg', egg: 'play', play: 'play', free: 'free', skill: 'shop', shop: 'done', dot: 'done', done: 'done' });
  });
  it('ONB-R20 a skip before the first run leaves the run to play, later it leaves a dot or nothing', () => {
    expect(table(skippedStep)).toEqual({ intro: 'free', egg: 'free', play: 'free', free: 'free', skill: 'dot', shop: 'done', dot: 'dot', done: 'done' });
  });
  it('ONB-R4 the first run is open until it was played', () => {
    expect(ONBOARDING_STEPS.filter(firstRunOpen)).toEqual(['intro', 'egg', 'play', 'free']);
  });
  it('ONB-R21 the icon of the daily gift appears with done or dot', () => {
    expect(ONBOARDING_STEPS.filter(giftShown)).toEqual(['dot', 'done']);
  });
  it('ONB-R15 after the first run the guide goes on, after a skip only a dot is left', () => {
    expect([stepAfterFirstRun('play'), stepAfterFirstRun('free'), stepAfterFirstRun('intro')]).toEqual(['skill', 'dot', 'dot']);
  });
  it('ONB-R2 anything unknown is done', () => {
    expect([undefined, null, 3, 'Play', ''].map(validStep)).toEqual(Array(5).fill('done'));
    expect(validStep('shop')).toBe('shop');
  });
});

describe('ONB-R2 who sees it', () => {
  it('ONB-R2 only a player without any save starts at the intro, without marbles', () => {
    expect(load(memoryStore(), rules)).toEqual({ ...defaultSave(), onboarding: 'intro', skillCast: false });
  });
  it('ONB-R2 an older, a damaged and a foreign save are done', () => {
    const stored = (raw: string) => load(memoryStore({ [SAVE_KEY]: raw }), rules);
    const old = { ...defaultSave(), bestScore: 5 } as Partial<ReturnType<typeof defaultSave>>;
    delete old.onboarding;
    delete old.skillCast;
    for (const raw of [JSON.stringify({ version: SAVE_VERSION, data: old }), '{', JSON.stringify({ version: 2, data: { bestScore: 5 } }),
      JSON.stringify({ version: SAVE_VERSION, data: { ...old, onboarding: 'x', skillCast: 'y' } })])
      expect(stored(raw)).toMatchObject({ onboarding: 'done', skillCast: true });
    expect(SAVE_VERSION).toBe(7);
  });
  it('ONB-R3 every step survives a restart', () => {
    for (const onboarding of ONBOARDING_STEPS) {
      const store = memoryStore();
      save(store, { ...defaultSave(), onboarding, skillCast: false });
      expect(load(store, rules)).toMatchObject({ onboarding, skillCast: false });
    }
  });
});
