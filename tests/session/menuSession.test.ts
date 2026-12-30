import { expect, it } from 'vitest';
import { loadBalance } from '../support/balance';
import { setup, WALL_DEATH_MS } from './support';
import { load, SAVE_KEY } from '../../src/meta';
import { defaultSettings } from '../../src/meta/settings';

it('P3b3-R4 updateSettings persists immediately and keeps other fields', () => {
  const { s, store } = setup();
  s.updateSettings({ dpad: true, boardTheme: 'dark' });
  expect(s.save().settings).toEqual({ ...defaultSettings(), dpad: true, boardTheme: 'dark' });
  const b = loadBalance();
  const again = load(store, { skillIds: b.loadout.order, maxLevel: b.level.maxLevel, carryMax: b.checkpoints.carryMax, skins: b.skins, economy: b.economy });
  expect(again.settings.boardTheme).toBe('dark');
  expect(JSON.parse(store.get(SAVE_KEY)!).data.settings.dpad).toBe(true);
});
it('P3b3-R4 updateSettings ignores invalid values field by field', () => {
  const { s } = setup();
  s.updateSettings({ boardTheme: 'neon' as never, haptics: false });
  expect(s.save().settings.boardTheme).toBeNull();
  expect(s.save().settings.haptics).toBe(false);
});
it('P3b3-R4 setSound still works and uses the same save', () => {
  const { s } = setup();
  s.setSound(false);
  expect(s.save().settings).toMatchObject({ musicVolume: 0, sfxVolume: 0 });
});
it('AUD-R12 M-key unmute restores the last non-zero slider volumes across repeated mutes', () => {
  const { s } = setup();
  s.updateSettings({ musicVolume: 0.3, sfxVolume: 0.8 });
  s.setSound(false); s.setSound(false); s.setSound(true);
  expect(s.save().settings).toMatchObject({ musicVolume: 0.3, sfxVolume: 0.8 });
  s.updateSettings({ musicVolume: 0, sfxVolume: 0.4 });
  s.updateSettings({ sfxVolume: 0 });
  s.setSound(true);
  expect(s.save().settings).toMatchObject({ musicVolume: 0.3, sfxVolume: 0.4 });
});
it('AUD-R12 M-key unmute remembers loaded volumes and defaults when no non-zero value exists', () => {
  const loaded = setup({ settings: { ...defaultSettings(), musicVolume: 0.2, sfxVolume: 0.6 } }).s;
  loaded.setSound(false); loaded.setSound(true);
  expect(loaded.save().settings).toMatchObject({ musicVolume: 0.2, sfxVolume: 0.6 });
  const muted = setup({ settings: { ...defaultSettings(), musicVolume: 0, sfxVolume: 0 } }).s;
  muted.setSound(true);
  expect(muted.save().settings).toMatchObject({ musicVolume: 0.65, sfxVolume: 0.95 });
});
it('P3b3-R5 summary reports eaten, biome, firstRun and no new checkpoints on a first wall death', () => {
  const { s } = setup();
  s.startRun(1);
  s.frame(WALL_DEATH_MS + 200);
  expect(s.summary()).toMatchObject({ eaten: 0, biome: 1, firstRun: true, newCheckpoints: [] });
});
it('P3b3-R5 firstRun is false once a best score is stored', () => {
  const { s } = setup({ bestScore: 12 });
  s.startRun(1);
  s.frame(WALL_DEATH_MS + 200);
  expect(s.summary()!.firstRun).toBe(false);
});
it('P3b3-R5 starting a run at an unlocked checkpoint reports no new checkpoints; quit keeps the fields', () => {
  const { s } = setup({ bestLevel: 20, unlockedCheckpoints: [4, 6, 8] });
  s.startRun(8);
  s.quit();
  expect(s.summary()).toMatchObject({ cause: 'quit', newCheckpoints: [], biome: 2 });
});
it('P3b3-R5 newCheckpoints reports a milestone unlocked during the run', () => {
  const { s } = setup({ bestLevel: 14, unlockedCheckpoints: [] });
  s.startRun(1);
  s.quit();
  expect(s.summary()!.newCheckpoints).toEqual([4]);
});
it('P3b3-R5 newCheckpoints sorts milestones that unlock out of config order', () => {
  // Reversed config: the run unlocks 8, 6, 4 in that order, so only the sort yields ascending output.
  const reversed = loadBalance(j => { j.checkpoints.milestones = [...j.checkpoints.milestones].reverse(); });
  const { s } = setup({ bestLevel: 20, unlockedCheckpoints: [] }, reversed);
  s.startRun(1);
  s.quit();
  expect(s.summary()!.newCheckpoints).toEqual([4, 6, 8]);
});
