import { isLocale, LOCALES } from './locales';

// I18N-R5 device preference order; Traditional Chinese is skipped until a locale exists (English if nothing matches).
export function detectLocale(languages: readonly string[] = [], language = ''): string {
  for (const candidate of [...languages, language]) {
    const tag = candidate.toLowerCase().split('-');
    const primary = tag[0] === 'in' ? 'id' : tag[0]; // I18N-R5 legacy Indonesian browser tags
    if (primary === 'zh') {
      if (tag.includes('hant')) continue; // no Traditional locale yet: try the next preference
      if (tag.includes('hans')) return 'zh-Hans';
      if (tag.includes('tw') || tag.includes('hk') || tag.includes('mo')) continue;
      if (tag.length === 1 || tag.includes('cn') || tag.includes('sg')) return 'zh-Hans';
      continue;
    }
    const locale = LOCALES.find(entry => entry.id === primary);
    if (locale) return locale.id;
  }
  return 'en';
}

export function isPseudoLocale(search: string): boolean {
  const query = new URLSearchParams(search);
  return query.get('debug') === '1' && query.get('lang') === 'xx';
}

// I18N-R5 I18N-R7 Debug override is transient and never enters saved settings.
export function resolveLocale(saved: string | null, languages: readonly string[] = [], language = '', search = ''): string {
  if (isPseudoLocale(search)) return 'xx';
  return isLocale(saved) ? saved : detectLocale(languages, language);
}
