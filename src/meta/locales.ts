// I18N-R1 I18N-R5 shipped locale ids (pure: the settings validator needs them without loading catalogues).
export const LOCALE_IDS = ['en', 'es', 'pt', 'fr', 'de', 'ja', 'ko', 'zh-Hans', 'id', 'vi'] as const;
export type LocaleId = typeof LOCALE_IDS[number];
export const isLocale = (id: unknown): id is LocaleId => typeof id === 'string' && (LOCALE_IDS as readonly string[]).includes(id);
