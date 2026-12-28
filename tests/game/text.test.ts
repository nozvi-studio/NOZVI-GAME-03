import { expect, it } from 'vitest';
import { t } from '../../src/game/text';

it('GDD-13 every cause has its text', () => {
  const texts = {
    wall: 'You hit the edge of the board.', self: 'You bit your own tail.',
    rotten: 'You hit a rock left by a rotten mango.', rock: 'A falling rock got you.',
    fence: 'You ran into a fence.', maze: 'You ran into a hedge.', ground: 'The ground rose in front of you.',
    snipWall: 'You hit your discarded tail.', terrain: 'You ran into the terrain.',
    coconut: 'Hit by a coconut.', gate: 'Crushed by a gate.', spike: 'Spiked.',
    cat: 'Ran into the one-eyed jelly.', chicken: 'Ran into the peeking pot.', bomb: 'Caught in the blast.', shrink: 'You hit the closed edge.',
    quit: 'Quit', clear: 'You cleared level 30!',
  };
  for (const [cause, text] of Object.entries(texts)) expect(t(`cause.${cause}`), cause).toBe(text);
});

it('UIFIX-R3 wait prompt strings', () => {
  expect(t('hud.wait.touch')).toBe('Swipe to steer!'); expect(t('hud.wait.keys')).toBe('Press an arrow to go!');
});

it('P1 text: MEC-003/006/007/008 §8 keys resolve to a string', () => {
  const keys = [
    ...[1, 2, 3, 4, 5, 6].map(b => `banner.biome.${b}`),
    'skill.slowmo.name', 'skill.tailSnip.name', 'skill.shield.name', 'skill.mangoRain.name',
    'loadout.title', 'loadout.back', 'loadout.slot1', 'loadout.slot2', 'home.playCheckpoint', 'home.play',
    'hud.nextCheckpoint', 'hud.nextCheckpointClear',
  ];
  for (const k of keys) expect(t(k), k).not.toBe(k);
  expect(t('home.playCheckpoint', { level: 8 })).toBe('Play from checkpoint L8');
  expect(t('banner.biome.6')).toBe('Cosmic Fruit');
  expect(t('no.such.key')).toBe('no.such.key');
});

it('P3b2-R6 HUD keys resolve and substitute', () => {
  expect(t('hud.quotaMax')).not.toBe('hud.quotaMax');
  expect(t('pause.settings')).not.toBe('pause.settings');
  expect(t('hud.levelTitle', { n: 7 })).toBe('Level 7');
  expect(t('pause.subtitle', { n: 7, biome: 'Berry Jelly' })).toBe('Level 7 · Berry Jelly');
  expect(t('pause.quit')).toBe('Quit run');
  expect(t('countdown.checkpoint', { level: 6 })).toBe('Starting at L6');
  expect(t('countdown.ramp', { n: 5 })).toBe('Speed ramps up over 5 mangoes');
});
