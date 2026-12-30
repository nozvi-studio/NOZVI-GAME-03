import { isLocale } from './locales';
import balance from '../../config/balance.json';
// P3-0-R4 player settings (spec D7). Pure.
export type BoardTheme = 'light' | 'dark';
export interface Settings {
  musicVolume: number; sfxVolume: number; haptics: boolean; dpad: boolean; showHints: boolean;
  /** ECO-R18 off = no gift; its progress is kept. No row on the Settings screen yet. */
  dailyGift: boolean;
  reducedMotion: boolean | null; boardTheme: BoardTheme | null; language: string | null;
}
export interface DisplayPrefs { theme: BoardTheme; reducedMotion: boolean }
export const defaultSettings = (): Settings => ({
  musicVolume: balance.audio.defaults.music, sfxVolume: balance.audio.defaults.sfx, haptics: true, dpad: false, showHints: true,
  dailyGift: true, reducedMotion: null, boardTheme: null, language: null,
});
const bool = (v: unknown, d: boolean): boolean => typeof v === 'boolean' ? v : d;
const volume = (v: unknown, fallback: number): number => typeof v === 'number' && Number.isFinite(v)
  ? Number((Math.round((Math.max(0, Math.min(1, v)) + Number.EPSILON) / balance.audio.volumeStep) * balance.audio.volumeStep).toFixed(2)) : fallback;
// I18N-R5 Missing or unsupported language defaults to Auto without a save version bump.
// AUD-R12 legacy mute migrates without a save version change; volume fields take precedence.
export function validSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return d;
  const r = raw as Record<string, unknown>;
  const legacy = r.sound === false && !('musicVolume' in r) && !('sfxVolume' in r);
  return { musicVolume: volume(r.musicVolume, legacy ? 0 : d.musicVolume),
    sfxVolume: volume(r.sfxVolume, legacy ? 0 : d.sfxVolume), haptics: bool(r.haptics, d.haptics), dpad: bool(r.dpad, d.dpad), showHints: bool(r.showHints, d.showHints),
    dailyGift: bool(r.dailyGift, d.dailyGift),
    reducedMotion: typeof r.reducedMotion === 'boolean' ? r.reducedMotion : null,
    language: isLocale(r.language) ? r.language : null,
    boardTheme: r.boardTheme === 'light' || r.boardTheme === 'dark' ? r.boardTheme : null };
}
export function resolveDisplay(s: Settings, os: { dark: boolean; reducedMotion: boolean }): DisplayPrefs {
  return { theme: s.boardTheme ?? (os.dark ? 'dark' : 'light'), reducedMotion: s.reducedMotion ?? os.reducedMotion };
}
