import { expect, it } from 'vitest';
import { hudView, scoreLabel, type HudSnap } from '../../src/game/hud/hudModel';
import { stack } from '../../src/game/hud/stack';
import { t } from '../../src/game/text';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const snap = (o: Partial<HudSnap> = {}): HudSnap => ({
  level: 7, biome: 2, challenge: false, progress: 3, need: 6, score: 44, energy: 35, energyMax: 100,
  rampActive: false, rampMangoesLeft: 0, startLevel: 1,
  skills: [{ slot: 0, id: 'slowmo', cost: 40, affordable: false, active: false, leftMs: 0 },
    { slot: 1, id: 'tailSnip', cost: 30, affordable: true, active: false, leftMs: 0 }], ...o });

it('P3b2-R7 GameD2 default state: level, biome, quota, score, energy, skills, no chip', () => {
  expect(hudView(snap(), b, t)).toEqual({
    level: 7, challenge: false, maxed: false, biomeName: 'Berry Jelly', quota: { done: '3', total: '/6' }, score: '44',
    scoreValue: 44, quotaFill: 0.5, quotaLast: false,
    energy: { text: '35', fill: 0.35 },
    skills: [{ slot: 0, id: 'slowmo', cost: 40, state: 'off', ring: null, charge: 35 / 40, leftMs: 0 }, { slot: 1, id: 'tailSnip', cost: 30, state: 'ready', ring: null, charge: 1, leftMs: 0 }],
    wait: null });
});
it('P3b2-R7 empty slot is null; max level shows Max', () => {
  const v = hudView(snap({ challenge: true, level: b.level.maxLevel, skills: [{ slot: 0, id: null, cost: 0, affordable: false, active: false, leftMs: 0 },
    { slot: 1, id: null, cost: 0, affordable: false, active: false, leftMs: 0 }] }), b, t);
  expect(v.skills).toEqual([null, null]);
  expect(v.quota).toEqual({ done: 'Max', total: '' });
});
it('P3b2-R7 timed skills show a countdown ring from balance durations, Tail Snip has no ring; HUD-TOP-R11 leftMs while active', () => {
  const v = hudView(snap({ skills: [{ slot: 0, id: 'slowmo', cost: 40, affordable: true, active: true, leftMs: b.skills.slowmo.durationMs / 2 },
    { slot: 1, id: 'tailSnip', cost: 30, affordable: true, active: true, leftMs: 1000 }] }), b, t);
  expect(v.skills[0]).toMatchObject({ state: 'active', ring: 0.5, leftMs: b.skills.slowmo.durationMs / 2 });
  expect(v.skills[1]).toMatchObject({ state: 'active', ring: null, leftMs: 1000 });
});
it('P3b2-R7 energy fill clamps', () => {
  expect(hudView(snap({ energy: 140, energyMax: 100 }), b, t).energy.fill).toBe(1);
});
it('HUD-TOP-R2/R3 hudView exposes level number, challenge flag and maxed; no chip (HUD-TOP-R12)', () => {
  const v = hudView(snap({ level: 15, challenge: true }), b, t);
  expect(v).toMatchObject({ level: 15, challenge: true, maxed: false, wait: null });
  expect('chip' in v).toBe(false);
  expect(hudView(snap({ level: b.level.maxLevel }), b, t)).toMatchObject({ maxed: true, quotaFill: 1 });
});
it('HUD-TOP-R12 wait prompt only while waiting', () => {
  expect(hudView(snap(), b, t, { touch: true }).wait).toBe(t('hud.wait.touch'));
  expect(hudView(snap(), b, t, { touch: false }).wait).toBe(t('hud.wait.keys'));
  expect(hudView(snap(), b, t, null).wait).toBeNull();
});
it('HUD-TOP-R4 scoreLabel: up to 4 digits as is, then one-decimal k', () => {
  expect(scoreLabel(9999)).toBe('9999'); expect(scoreLabel(10000)).toBe('10k'); expect(scoreLabel(12450)).toBe('12.4k'); expect(scoreLabel(100000)).toBe('100k');
});
it('P3b2-R9 stack places items with gap, margins and padding', () => {
  const r = stack([{ h: 37.4 }, { h: 19 }, { h: 34, mt: 6 }, { h: 66, mt: 16 }, { h: 52, mt: 8 }, { h: 52 }], { gap: 6, padTop: 26, padBottom: 20 });
  expect(r.height).toBeCloseTo(366.4, 5); expect(r.ys[0]).toBe(26); expect(r.ys[2]).toBeCloseTo(100.4, 5);
  expect(stack([], { gap: 6, padTop: 3, padBottom: 4 })).toEqual({ ys: [], height: 7 });
});
it('UIFIX-R12 charge is clamp01(energy / cost); full when ready; guarded for cost 0', () => {
  const v = hudView(snap(), b, t);
  expect(v.skills[0]!.charge).toBeCloseTo(35 / 40, 9);
  expect(v.skills[1]!.charge).toBe(1);
  const e = (energy: number, cost: number) => hudView(snap({ energy, skills: [{ slot: 0, id: 'slowmo', cost, affordable: energy >= cost, active: false, leftMs: 0 },
    { slot: 1, id: null, cost: 0, affordable: false, active: false, leftMs: 0 }] }), b, t).skills[0]!.charge;
  expect(e(0, 40)).toBe(0); expect(e(20, 40)).toBe(0.5); expect(e(99, 40)).toBe(1); expect(e(5, 0)).toBe(1);
});
it('UIFIX-R12 cost text colour never changes with affordability (view model carries no costShort)', () => {
  const v = hudView(snap(), b, t);
  expect(v.skills[0]).not.toHaveProperty('costShort'); expect(v.skills[1]).not.toHaveProperty('costShort');
});

it('MOT-4-R8 quotaFill / quotaLast: fill = progress/need, last mango flagged, max level fills the bar', () => {
  expect(hudView(snap({ progress: 5, need: 6 }), b, t)).toMatchObject({ quotaFill: 5 / 6, quotaLast: true });
  expect(hudView(snap({ progress: 0, need: 6 }), b, t)).toMatchObject({ quotaFill: 0, quotaLast: false });
  expect(hudView(snap({ level: 30, progress: 2, need: 8 }), b, t)).toMatchObject({ quotaFill: 1, quotaLast: false });
});
