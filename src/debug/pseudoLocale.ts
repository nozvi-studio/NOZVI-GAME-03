// I18N-R6 I18N-R7 the pseudo locale: accented and lengthened English that shows untranslated or clipped text. Never saved.
import { setLocaleOverride } from '../game/i18n';

const ACCENTS: Readonly<Record<string, string>> = {
  a: 'á', e: 'é', i: 'î', o: 'ö', u: 'û', A: 'Á', E: 'É', I: 'Î', O: 'Ö', U: 'Û', s: 'š', S: 'Š', n: 'ñ', t: 'ţ',
};
const PADDING = 0.35;

// I18N-R7 transforms the template, so parameter values stay untouched.
export function pseudo(template: string): string {
  let length = 0;
  const result = template.split(/(\{\w+\})/g).map(part => {
    if (/^\{\w+\}$/.test(part)) return part;
    length += part.length;
    return part.replace(/[aeiouAEIOUSsnt]/g, char => ACCENTS[char] ?? char);
  }).join('');
  return `[${result}${'~'.repeat(Math.ceil(length * PADDING))}]`;
}

export function installPseudoLocale(): void {
  setLocaleOverride({ id: 'xx', render: pseudo });
}
