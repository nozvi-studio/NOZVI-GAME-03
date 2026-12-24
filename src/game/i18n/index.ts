import { en } from './en';
import { isLocale, LOCALES } from './locales';
export { LOCALES } from './locales';

// I18N-R10 English is deterministic until the application explicitly resolves the device locale.
export let activeLocale = 'en';
let plurals = new Intl.PluralRules('en');
const logged = new Set<string>();

/** DBG-R3 a locale that exists only while set: it replaces the chosen one and transforms the English templates. */
export interface LocaleOverride { id: string; render(template: string): string }
let override: LocaleOverride | null = null;
export function setLocaleOverride(next: LocaleOverride | null): void { override = next; }

export function setLocale(id: string): void {
  activeLocale = override ? override.id : isLocale(id) ? id : 'en';
  plurals = new Intl.PluralRules(isLocale(activeLocale) ? activeLocale : 'en');
}

const own = (catalogue: Readonly<Record<string, string>>, key: string): string | undefined =>
  Object.hasOwn(catalogue, key) ? catalogue[key] : undefined;

function warnMissing(key: string): void {
  const id = `${activeLocale}:${key}`;
  if (import.meta.env.DEV && !logged.has(id)) {
    logged.add(id);
    console.warn(`[i18n] Missing ${id}`);
  }
}

// I18N-R3 I18N-R4 Locale plural -> English plural -> base key; missing everywhere returns the key.
export function t(key: string, params?: Record<string, string | number>): string {
  const catalogue = LOCALES.find(locale => locale.id === activeLocale)?.catalogue ?? en;
  const n = params?.n;
  const plural = typeof n === 'number' ? `${key}.${plurals.select(n) === 'one' ? 'one' : 'other'}` : undefined;
  let text: string | undefined;
  for (const candidate of plural ? [plural, key] : [key]) {
    text = own(catalogue, candidate);
    if (text !== undefined) break;
    text = own(en, candidate);
    if (text !== undefined) { warnMissing(candidate); break; }
  }
  if (text === undefined) { warnMissing(key); return key; }
  if (override && activeLocale === override.id) text = override.render(text); // I18N-R7 before substitution: values stay untouched
  return params ? text.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match) : text;
}
