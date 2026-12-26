import { expect, it } from 'vitest';
import terrain from '../../config/terrain.json';
import { BAR_TEXT_MAX, levelUpSteps, rejectMsg, skillNewMsg, tipMsg } from '../../src/game/hud/barMessages';
import { TEXT_TABLE } from '../../src/game/i18n/en';
import { t } from '../../src/game/text';
import type { IntroKey } from '../../src/core';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const worst = { n: 30, level: 30, cost: 80, skill: 'Mango Rain', name: '' };
const terrainNames: string[] = terrain.blueprints.map(x => x.name); // BP-R1 one name per biome blueprint

it('HUD-TOP-R8 every bar string fits BAR_TEXT_MAX characters in the worst case, no ellipsis', () => {
  const keys = Object.keys(TEXT_TABLE).filter(k => k.startsWith('bar.'));
  expect(keys.length).toBeGreaterThan(20);
  expect(terrainNames.length).toBeGreaterThan(0);
  for (const k of keys) {
    const names = k === 'bar.terrain' ? terrainNames : [''];
    for (const name of names) { const s = t(k, { ...worst, name }); expect(s.length, `${k} "${s}"`).toBeLessThanOrEqual(BAR_TEXT_MAX); expect(s).not.toContain('…'); }
  }
});
it('HUD-TOP-R8 every hazard intro has a short bar text', () => {
  const intros: Record<IntroKey, true> = { rock: true, rottenRock: true, fence: true, terrain: true, maze: true, mud: true, ice: true, coconut: true, spike: true, gate: true, npc: true, bird: true, bomb: true, shrink: true };
  for (const k of Object.keys(intros)) expect(TEXT_TABLE[`bar.new.${k}`], k).toBeTruthy();
});
it('HUD-TOP-R6 level-up: fill, Level n!, challenge, biome, shrink, checkpoint, hazard intro, then drain', () => {
  const e = { type: 'levelUp', level: 10, biome: 3, challenge: true, biomeChanged: true, unlocked: 'fence', clearedLevelTimeMs: 1 } as const;
  const steps = levelUpSteps(e, { shrunkTo: 5, newCheckpoint: 10 }, b, t);
  expect(steps.map(s => s.kind)).toEqual(['fill', 'msg', 'msg', 'msg', 'msg', 'msg', 'msg', 'drain']);
  expect(steps[0]).toEqual({ kind: 'fill', ms: b.ui.topBar.fillMs });
  expect(steps[1]).toEqual({ kind: 'msg', msg: { text: 'Level 10!', icon: 'up', tone: 'gold' }, ms: b.ui.topBar.msgMs });
  expect(steps.at(-1)).toEqual({ kind: 'drain', ms: b.ui.topBar.drainMs });
  const plain = levelUpSteps({ ...e, challenge: false, biomeChanged: false, unlocked: undefined }, { shrunkTo: null, newCheckpoint: null }, b, t);
  expect(plain.map(s => s.kind)).toEqual(['fill', 'msg', 'drain']);
});
it('HUD-TOP-R8 messages carry an icon (never colour alone)', () => {
  expect(rejectMsg('energy', 40, t)).toEqual({ text: 'Need 40 energy', icon: 'bolt', tone: 'warn' });
  expect(tipMsg('orb', t).icon).toBe('bolt');
  expect(skillNewMsg('shield', t)).toEqual({ text: 'Shield unlocked!', icon: 'star', tone: 'cyan' });
});
it('MEC-008 §8 HUD-TOP-R7 the first checkpoint adds a sticky "Energy carries over" tip right after the checkpoint message', () => {
  const e = { type: 'levelUp', level: 10, biome: 3, challenge: true, biomeChanged: true, unlocked: 'fence', clearedLevelTimeMs: 1 } as const;
  const steps = levelUpSteps(e, { shrunkTo: 5, newCheckpoint: 4, firstCheckpoint: true }, b, t);
  const texts = steps.map(s => s.kind === 'msg' ? s.msg.text : s.kind);
  expect(texts.indexOf('Energy carries over')).toBe(texts.indexOf('Next run: L4') + 1);
  expect(steps.find(s => s.kind === 'msg' && s.msg.text === 'Energy carries over')).toMatchObject({ sticky: true, msg: { icon: 'flag', tone: 'mint' } });
  expect(steps.length).toBeLessThanOrEqual(b.ui.topBar.queueMax); // the worst case fits the queue
  expect(levelUpSteps(e, { shrunkTo: 5, newCheckpoint: 4 }, b, t).some(s => s.kind === 'msg' && s.sticky)).toBe(false);
});
