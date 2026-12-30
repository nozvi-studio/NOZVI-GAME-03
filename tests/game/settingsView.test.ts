import { afterEach, expect, it, vi } from 'vitest';
import { applySettings, settingsExit, settingsView, SETTINGS_CLOSED, togglePatch } from '../../src/game/flow/settingsView';
import { defaultSettings } from '../../src/meta/settings';
import { currentPalette, LIGHT, setDisplaySettings } from '../../src/game/render/palette';
const os = { dark: false, reducedMotion: false };
const disp = { theme: 'light' as const, reducedMotion: false };
afterEach(() => setDisplaySettings(null));

it('AUD-R13 P3b3-R6 rows list haptics, dpad and reduced motion with mockup keys', () => {
  const v = settingsView(defaultSettings(), disp);
  expect(v.rows.map(r => [r.id, r.titleKey, r.subKey, r.on, r.valueKey])).toEqual([
    ['haptics', 'settings.haptics', 'settings.haptics.sub', true, 'settings.on'],
    ['dpad', 'settings.dpad', 'settings.dpad.sub', false, 'settings.off'],
    ['reducedMotion', 'settings.motion', 'settings.motion.sub', false, 'settings.off'],
    ['showHints', 'settings.hints', 'settings.hints.sub', true, 'settings.on'],
    ['dailyGift', 'settings.dailyGift', 'settings.dailyGift.sub', true, 'settings.on'],
  ]);
});
it('AUD-R13 P3b3-R6 reduced motion shows the resolved (OS-following) value', () => {
  const v = settingsView(defaultSettings(), { theme: 'dark', reducedMotion: true });
  expect(v.rows[2]).toMatchObject({ on: true, valueKey: 'settings.on' });
});
it('AUD-R13 D3-R3 the settings view has no board theme', () => {
  const v = settingsView(defaultSettings(), disp);
  expect('theme' in v).toBe(false);
  expect(v.rows.map((r) => r.id)).not.toContain('boardTheme');
});
it('AUD-R13 P3b3-R6 toggling writes an explicit value (never null)', () => {
  expect(togglePatch(defaultSettings(), disp, 'dpad')).toEqual({ dpad: true });
  expect(togglePatch(defaultSettings(), { theme: 'light', reducedMotion: true }, 'reducedMotion')).toEqual({ reducedMotion: false });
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
  const d = applySettings(session, { dpad: true }, os);
  expect(d.reducedMotion).toBe(false);
  expect(updateSettings).toHaveBeenCalledWith({ dpad: true });
  expect(currentPalette()).toBe(LIGHT);
});
it('AUD-R13 D3-R3 settings rows contain no theme row', () => {
  expect(settingsView(defaultSettings(), disp).rows.map(r => r.id)).toEqual(['haptics', 'dpad', 'reducedMotion', 'showHints', 'dailyGift']);
});

it('AUD-R13 volume rows expose separate labels and current values', () => {
  expect(settingsView(defaultSettings(), disp).volumes).toEqual([
    { id: 'musicVolume', titleKey: 'settings.music', value: 0.65 },
    { id: 'sfxVolume', titleKey: 'settings.sfx', value: 0.95 },
  ]);
});
it('META3-R13 groups in order with Show Hints in gameplay', () => {
  const v = settingsView(defaultSettings(), { theme: 'light', reducedMotion: false });
  expect(v.groups.map(g => g.id)).toEqual(['audio', 'general', 'gameplay', 'about']);
  expect(v.groups.map(g => g.rows)).toEqual([['musicVolume', 'sfxVolume'], ['language', 'reducedMotion'], ['haptics', 'dpad', 'showHints', 'dailyGift'], ['legal', 'version', 'contact']]);
  expect(v.rows.find(r => r.id === 'showHints')!.on).toBe(true);
});

it('ECO-R18 only the daily gift stays out of the Pause sheet; its switch flips the setting', () => {
  expect(settingsView(defaultSettings(), disp).rows.filter(r => r.tabOnly).map(r => r.id)).toEqual(['dailyGift']);
  expect(togglePatch(defaultSettings(), disp, 'dailyGift')).toEqual({ dailyGift: false });
});
it('META3-R21 about group lists legal first', () => {
  const v = settingsView(defaultSettings(), { theme: 'light', reducedMotion: false });
  expect(v.groups.find(g => g.id === 'about')!.rows).toEqual(['legal', 'version', 'contact']);
});
