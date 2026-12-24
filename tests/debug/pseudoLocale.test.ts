// I18N-R7 the pseudo locale of the debug build.
import { afterEach, expect, it } from 'vitest';
import { isPseudoLocale } from '../../src/debug/flags';
import { installPseudoLocale } from '../../src/debug/pseudoLocale';
import { activeLocale, setLocale, setLocaleOverride, t } from '../../src/game/i18n';

afterEach(() => { setLocaleOverride(null); setLocale('en'); });

it('I18N-R7 needs both query flags', () => {
  expect(isPseudoLocale('?debug=1&lang=xx')).toBe(true);
  for (const s of ['', '?lang=xx', '?debug=0&lang=xx', '?debug=1']) expect(isPseudoLocale(s)).toBe(false);
});

it('I18N-R7 replaces whatever language is chosen, keeps params verbatim and is gone without it', () => {
  setLocale('xx');
  expect(activeLocale).toBe('en');
  installPseudoLocale();
  setLocale('vi');
  expect(activeLocale).toBe('xx');
  expect(t('bar.terrain', { name: 'NAME {n} 123' })).toMatch(/^\[.*NAME \{n\} 123.*\]$/);
  expect(t('settings.title')).toMatch(/^\[.*~+\]$/);
  expect(t('settings.title')).toMatch(/[éîñţ]/);
  expect(t('settings.title').length).toBeGreaterThanOrEqual(Math.ceil('Settings'.length * 1.35));
  expect(t('cause.wall')).toMatch(/^\[/);
});
