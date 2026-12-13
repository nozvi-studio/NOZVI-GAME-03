import { en } from './en';
import { isLocale, LOCALES } from './locales';
import { isPseudoLocale } from './detect';
export { LOCALES } from './locales';

// I18N-R10 English is deterministic until the application explicitly resolves the device locale.
export let activeLocale = 'en';
let plurals = new Intl.PluralRules('en');
const logged = new Set<string>();

// I18N-R6 I18N-R7 xx requires both debug query flags even for direct callers.
export function setLocale(id: string, search = typeof location === 'undefined' ? '' : location.search): void {
  activeLocale = id === 'xx' && isPseudoLocale(search) ? 'xx' : isLocale(id) ? id : 'en';
  plurals = new Intl.PluralRules(activeLocale === 'xx' ? 'en' : activeLocale);
  if (typeof document !== 'undefined') document.documentElement.lang = activeLocale;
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

// I18N-R7 Transform the template before substitution so parameter values stay untouched.
function pseudo(text: string): string {
  const accents: Record<string, string> = { a: 'á', e: 'é', i: 'î', o: 'ö', u: 'û', A: 'Á', E: 'É', I: 'Î', O: 'Ö', U: 'Û', s: 'š', S: 'Š', n: 'ñ', t: 'ţ' };
  const parts = text.split(/(\{\w+\})/g);
  let length = 0;
  const result = parts.map(part => {
    if (/^\{\w+\}$/.test(part)) return part;
    length += part.length;
    return part.replace(/[aeiouAEIOUSsnt]/g, char => accents[char] ?? char);
  }).join('');
  return `[${result}${'~'.repeat(Math.ceil(length * 0.35))}]`;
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
  if (activeLocale === 'xx') text = pseudo(text);
  return params ? text.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match) : text;
}
