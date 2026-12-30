import { expect, it, vi } from 'vitest';
import { applySettings, settingsExit, settingsView, SETTINGS_CLOSED, togglePatch } from '../../src/game/flow/settingsView';
import { defaultSettings } from '../../src/meta/settings';
import { currentPalette, LIGHT } from '../../src/game/render/palette';

it('AUD-R13 P3b3-R6 rows list haptics, dpad, hints and the daily gift with mockup keys', () => {
  const v = settingsView(defaultSettings());
  expect(v.rows.map(r => [r.id, r.titleKey, r.subKey, r.on, r.valueKey])).toEqual([
    ['haptics', 'settings.haptics', 'settings.haptics.sub', true, 'settings.on'],
    ['dpad', 'settings.dpad', 'settings.dpad.sub', false, 'settings.off'],
    ['showHints', 'settings.hints', 'settings.hints.sub', true, 'settings.on'],
    ['dailyGift', 'settings.dailyGift', 'settings.dailyGift.sub', true, 'settings.on'],
  ]);
});
it('AUD-R13 D3-R3 the settings view has no board theme', () => {
  const v = settingsView(defaultSettings());
  expect('theme' in v).toBe(false);
  expect(v.rows.map((r) => r.id)).not.toContain('boardTheme');
});
it('AUD-R13 P3b3-R6 toggling writes an explicit value (never null)', () => {
  expect(togglePatch(defaultSettings(), 'dpad')).toEqual({ dpad: true });
});
it('AUD-R13 P3b3-R7 exit: Home start by default, overlay closes and keeps the caller scene', () => {
  expect(settingsExit({})).toEqual({ action: 'start', scene: 'Home' });
  expect(settingsExit({ returnTo: 'Results' })).toEqual({ action: 'start', scene: 'Results' });
  expect(settingsExit({ overlay: true })).toEqual({ action: 'close' });
  expect(SETTINGS_CLOSED).toBe('settings-closed');
});
it('AUD-R13 P3b3-R7 applySettings saves immediately; D3-R3 the palette stays light', () => {
  const saved = { current: defaultSettings() };
  const updateSettings = vi.fn((p: object) => { saved.current = { ...saved.current, ...p }; });
  const session = { updateSettings, save: () => ({ settings: saved.current }) } as never;
  applySettings(session, { dpad: true });
  expect(updateSettings).toHaveBeenCalledWith({ dpad: true });
  expect(currentPalette()).toBe(LIGHT);
});
it('AUD-R13 D3-R3 settings rows contain no theme row', () => {
  expect(settingsView(defaultSettings()).rows.map(r => r.id)).toEqual(['haptics', 'dpad', 'showHints', 'dailyGift']);
});

it('AUD-R13 volume rows expose separate labels and current values', () => {
  expect(settingsView(defaultSettings()).volumes).toEqual([
    { id: 'musicVolume', titleKey: 'settings.music', value: 0.65 },
    { id: 'sfxVolume', titleKey: 'settings.sfx', value: 0.95 },
  ]);
});
it('META3-R13 groups in order with Show Hints in gameplay', () => {
  const v = settingsView(defaultSettings());
  expect(v.groups.map(g => g.id)).toEqual(['audio', 'general', 'gameplay', 'about']);
  expect(v.groups.map(g => g.rows)).toEqual([['musicVolume', 'sfxVolume'], ['language'], ['haptics', 'dpad', 'showHints', 'dailyGift'], ['legal', 'version', 'contact']]);
  expect(v.rows.find(r => r.id === 'showHints')!.on).toBe(true);
});

it('ECO-R18 only the daily gift stays out of the Pause sheet; its switch flips the setting', () => {
  expect(settingsView(defaultSettings()).rows.filter(r => r.tabOnly).map(r => r.id)).toEqual(['dailyGift']);
  expect(togglePatch(defaultSettings(), 'dailyGift')).toEqual({ dailyGift: false });
});
it('META3-R21 about group lists legal first', () => {
  const v = settingsView(defaultSettings());
  expect(v.groups.find(g => g.id === 'about')!.rows).toEqual(['legal', 'version', 'contact']);
});
