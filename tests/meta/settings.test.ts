import { createSession } from '../../src/session';
import { loadBalance } from '../support/balance';
import { expect, it } from 'vitest';
import { SHIPPED_ECONOMY, SHIPPED_SKINS } from '../support/skins';
import { defaultSettings, validSettings, resolveDisplay } from '../../src/meta/settings';
import { load, memoryStore, SAVE_KEY, SAVE_VERSION } from '../../src/meta';
it('I18N-R5 I18N-R10 validates saved language ids and round-trips without a save bump', () => {
  for (const language of ['en', 'es', 'pt', 'fr', 'de', 'ja', 'ko', 'zh-Hans', 'id', 'vi']) {
    expect(validSettings({ language }).language).toBe(language);
  }
  for (const language of [undefined, null, 'xx', 'pt-BR', 'EN', '', 1]) {
    expect(validSettings({ language }).language).toBeNull();
  }
  const store = memoryStore();
  const session = createSession({ balance: loadBalance(), store, newSeed: () => 1, today: () => 20_000, now: () => 0 });
  session.updateSettings({ language: 'vi' });
  expect(load(store).settings.language).toBe('vi');
  session.updateSettings({ language: null });
  expect(load(store).settings.language).toBeNull();
  expect(SAVE_VERSION).toBe(7);
});
it('AUD-R12 P3-0-R4 defaults follow the OS for theme and motion', () => {
  expect(defaultSettings()).toEqual({ musicVolume: 0.65, sfxVolume: 0.95, haptics: true, dpad: false, showHints: true, dailyGift: true, reducedMotion: null, boardTheme: null, language: null });
});
it('AUD-R12 P3-0-R4 invalid fields fall back one by one', () => {
  expect(validSettings({ sound: false, haptics: 'x', dpad: true, reducedMotion: true, boardTheme: 'neon' }))
    .toEqual({ musicVolume: 0, sfxVolume: 0, haptics: true, dpad: true, showHints: true, dailyGift: true, reducedMotion: true, boardTheme: null, language: null });
  expect(validSettings(null)).toEqual(defaultSettings());
});
it('AUD-R12 P3-0-R4 resolveDisplay: explicit choice wins, null follows the OS', () => {
  expect(resolveDisplay(defaultSettings(), { dark: true, reducedMotion: true })).toEqual({ theme: 'dark', reducedMotion: true });
  expect(resolveDisplay({ ...defaultSettings(), boardTheme: 'light', reducedMotion: false }, { dark: true, reducedMotion: true }))
    .toEqual({ theme: 'light', reducedMotion: false });
});
it('AUD-R12 P3-0-R4 legacy v2 saves preserve mute and progress without a new save version', () => {
  expect(SAVE_VERSION).toBe(7);
  const kv = memoryStore({ [SAVE_KEY]: JSON.stringify({ version: 2, data: { bestScore: 5, settings: { sound: false },
    bestLevel: 7, fullClear: false, unlockedCheckpoints: [6], carriedEnergy: 10, lastLoadout: [null, null] } }) });
  const s = load(kv, { skillIds: ['slowmo'], maxLevel: 30, carryMax: 50, skins: SHIPPED_SKINS, economy: SHIPPED_ECONOMY });
  expect(s.settings).toEqual({ ...defaultSettings(), musicVolume: 0, sfxVolume: 0 });
  expect(s.bestLevel).toBe(7);
});

it('AUD-R9 legacy enabled and missing sound use configured defaults', () => {
  expect(validSettings({ sound: true })).toEqual(defaultSettings());
  expect(validSettings({})).toEqual(defaultSettings());
});
it('AUD-R12 volumes clamp, round to 0.05, default invalid values and override legacy sound', () => {
  expect(validSettings({ musicVolume: -2, sfxVolume: 7 })).toMatchObject({ musicVolume: 0, sfxVolume: 1 });
  expect(validSettings({ musicVolume: 0.426, sfxVolume: 0.973 })).toMatchObject({ musicVolume: 0.45, sfxVolume: 0.95 });
  expect(validSettings({ musicVolume: NaN, sfxVolume: Infinity })).toEqual(defaultSettings());
  expect(validSettings({ musicVolume: '0.4', sfxVolume: null })).toEqual(defaultSettings());
  expect(validSettings({ sound: false, musicVolume: 0.4, sfxVolume: 0.8 })).toMatchObject({ musicVolume: 0.4, sfxVolume: 0.8 });
});

it('AUD-R12 exact half steps round upward consistently', () => {
  expect(validSettings({ musicVolume: 0.075, sfxVolume: 0.175 })).toMatchObject({ musicVolume: 0.1, sfxVolume: 0.2 });
});

it('AUD-R12 session compatibility mute and volume edits persist through reload without a save bump', () => {
  const store = memoryStore();
  const session = createSession({ balance: loadBalance(), store, newSeed: () => 1, today: () => 20_000, now: () => 0 });
  session.setSound(false);
  expect(load(store).settings).toMatchObject({ musicVolume: 0, sfxVolume: 0 });
  session.setSound(true);
  expect(load(store).settings).toEqual(defaultSettings());
  session.updateSettings({ musicVolume: 0.427, sfxVolume: 2 });
  expect(load(store).settings).toMatchObject({ musicVolume: 0.45, sfxVolume: 1 });
  expect(load(store).settings).not.toHaveProperty('sound');
  expect(SAVE_VERSION).toBe(7);
});
it('ECO-R18 the daily gift is on unless it was switched off', () => {
  expect(defaultSettings().dailyGift).toBe(true);
  expect(validSettings({ haptics: false }).dailyGift).toBe(true);
  expect(validSettings({ dailyGift: false }).dailyGift).toBe(false);
  expect(validSettings({ dailyGift: 'no' }).dailyGift).toBe(true);
});
it('META3-R15 showHints defaults on and survives old saves without a version bump', () => {
  expect(defaultSettings().showHints).toBe(true);
  expect(validSettings({ haptics: false }).showHints).toBe(true);
  expect(validSettings({ showHints: false }).showHints).toBe(false);
});
