import type { DisplayPrefs, Settings } from '../../meta';
import type { IconId } from '../ui/icons';
import { LOCALES } from '../i18n/locales';
export { applySettings } from './settingsApply';

export type SettingsToggle = 'haptics' | 'dpad' | 'reducedMotion' | 'showHints' | 'dailyGift';
export interface SettingsRow { id: SettingsToggle; icon: IconId; titleKey: string; subKey: string; on: boolean; valueKey: 'settings.on' | 'settings.off';
  /** ECO-R18 not in the Pause sheet. */
  tabOnly: boolean }
export type VolumeSetting = 'musicVolume' | 'sfxVolume';
export type SettingsGroupId = 'audio' | 'general' | 'gameplay' | 'about';
export type SettingsGroupRow = VolumeSetting | 'language' | SettingsToggle | 'version' | 'contact' | 'legal';
export interface SettingsView {
  groups: { id: SettingsGroupId; rows: SettingsGroupRow[] }[];
  rows: SettingsRow[];
  volumes: { id: VolumeSetting; titleKey: string; value: number }[];
  language: { titleKey: string; value: string | null; options: { id: string; endonym: string }[] };
}
export const SETTINGS_CLOSED = 'settings-closed';
export interface SettingsEntry { overlay?: boolean; returnTo?: string }
export type SettingsExit = { action: 'start'; scene: string } | { action: 'close' };

const ROWS: { id: SettingsToggle; icon: IconId; key: string; tabOnly?: true }[] = [
  { id: 'haptics', icon: 'haptics', key: 'haptics' },
  { id: 'dpad', icon: 'dpad', key: 'dpad' }, { id: 'reducedMotion', icon: 'motion', key: 'motion' },
  { id: 'showHints', icon: 'hint', key: 'hints' }, { id: 'dailyGift', icon: 'check', key: 'dailyGift', tabOnly: true },
];

// P3b3-R6 Settings rows; reduced motion shows the resolved display value (null = follows the OS).
export function settingsView(s: Settings, d: DisplayPrefs): SettingsView {
  const on = (id: SettingsToggle): boolean => id === 'reducedMotion' ? d.reducedMotion : s[id];
  // AUD-R13 separate audio controls leave haptics independent.
  return {
    // META3-R13 Settings tab groups: Audio, General, Gameplay, About.
    groups: [
      { id: 'audio', rows: ['musicVolume', 'sfxVolume'] }, { id: 'general', rows: ['language', 'reducedMotion'] },
      { id: 'gameplay', rows: ['haptics', 'dpad', 'showHints', 'dailyGift'] }, { id: 'about', rows: ['legal', 'version', 'contact'] },
    ],
    // I18N-R6 Language follows the two audio sliders; endonyms stay literal.
    language: { titleKey: 'settings.language', value: s.language,
      options: LOCALES.map(({ id, endonym }) => ({ id, endonym })) },
    volumes: [{ id: 'musicVolume', titleKey: 'settings.music', value: s.musicVolume },
      { id: 'sfxVolume', titleKey: 'settings.sfx', value: s.sfxVolume }],
    rows: ROWS.map(r => ({ id: r.id, icon: r.icon, titleKey: `settings.${r.key}`, subKey: `settings.${r.key}.sub`,
      on: on(r.id), valueKey: on(r.id) ? 'settings.on' as const : 'settings.off' as const,
      tabOnly: r.tabOnly === true })),
  };
}
export function togglePatch(s: Settings, d: DisplayPrefs, id: SettingsToggle): Partial<Settings> {
  return id === 'reducedMotion' ? { reducedMotion: !d.reducedMotion } : { [id]: !s[id] } as Partial<Settings>;
}

// P3b3-R7 Back from Home starts the caller scene; as an overlay over a paused run it just closes.
export function settingsExit(e: SettingsEntry): SettingsExit {
  return e.overlay ? { action: 'close' } : { action: 'start', scene: e.returnTo ?? 'Home' };
}
