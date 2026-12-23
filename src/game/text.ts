import type { CauseKey } from '../core';
import { t } from './i18n';
import { DEATH_LINES as EN_DEATH_LINES } from './i18n/en';
export { t } from './i18n';

// I18N-R1 resolves the active locale on every read.
export const DEATH_LINES: Record<CauseKey, readonly string[]> = Object.defineProperties(
  {} as Record<CauseKey, readonly string[]>, Object.fromEntries(Object.entries(EN_DEATH_LINES).map(([cause, lines]) =>
    [cause, { enumerable: true, get: () => lines.map((_, index) => t(`deathLine.${cause}.${index}`)) }])));

