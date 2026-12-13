import type { CauseKey, IntroKey, UnlockKey } from '../core';
import { t } from './i18n';
import { TEXT as EN_TEXT, CAUSE_TEXT as EN_CAUSES, DEATH_LINES as EN_DEATH_LINES, en } from './i18n/en';
export { t } from './i18n';

// I18N-R1 Legacy object exports keep their shape and resolve the active locale on every read.
function localized<T extends string>(keys: readonly T[], prefix: string): Record<T, string> {
  return Object.defineProperties({} as Record<T, string>, Object.fromEntries(keys.map(key =>
    [key, { enumerable: true, get: () => t(`${prefix}${key}`) }])));
}
export const TEXT = localized(Object.keys(EN_TEXT) as (keyof typeof EN_TEXT)[], 'text.');
export const CAUSE_TEXT = localized(Object.keys(EN_CAUSES) as CauseKey[], 'cause.');
export const TEXT_TABLE: Readonly<Record<string, string>> = localized(Object.keys(en), '');
export const DEATH_LINES: Record<CauseKey, readonly string[]> = Object.defineProperties(
  {} as Record<CauseKey, readonly string[]>, Object.fromEntries(Object.entries(EN_DEATH_LINES).map(([cause, lines]) =>
    [cause, { enumerable: true, get: () => lines.map((_, index) => t(`deathLine.${cause}.${index}`)) }])));

// I18N-R1 Legacy helpers delegate to catalogue templates without changing their English output.
export const levelLabel = (level: number): string => t('legacy.level', { level });
export const progressLabel = (progress: number, need: number, level: number, maxLevel: number): string =>
  level >= maxLevel ? t('legacy.maxLevel') : t('legacy.progress', { progress, need });
export const levelBanner = (level: number, unlocked?: IntroKey): string => t('legacy.levelBanner', {
  level: levelLabel(level), detail: unlocked ? t('legacy.unlocked', { name: t(`unlock.${unlocked}`) }) : t('legacy.faster'),
});
export const incomingBanner = (family: UnlockKey): string => t(`incoming.${family}`);
export const deathMessage = (won: boolean, cause: CauseKey | undefined, score: number, level: number): string =>
  t('legacy.deathMessage', { cause: won ? TEXT.wonWhy : cause ? CAUSE_TEXT[cause] : '', score, level });
export const bestLine = (kind: 'start' | 'over', best: number, newBest = false, score = 0): string =>
  kind === 'over' && newBest && score > 0 ? t('legacy.newBest') : best > 0 ? t('legacy.best', { best }) : '';
