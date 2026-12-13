// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { activeLocale, setLocale, t } from '../../../src/game/i18n';

afterEach(() => { history.replaceState(null, '', '/'); setLocale('en'); });

it('I18N-R6 preserves the active locale id on html, including zh-Hans', () => {
  setLocale('zh-Hans');
  expect(activeLocale).toBe('zh-Hans');
  expect(document.documentElement.lang).toBe('zh-Hans');
  setLocale('en'); // I18N-R10 Pin English for exact-English copy assertions.
  expect(t('settings.title')).toBe('Settings');
});

it('I18N-R7 direct pseudo-locale selection respects the current URL debug gate', () => {
  history.replaceState(null, '', '/?lang=xx');
  setLocale('xx');
  expect(activeLocale).toBe('en');
  history.replaceState(null, '', '/?debug=1&lang=xx');
  setLocale('xx');
  expect(activeLocale).toBe('xx');
  expect(document.documentElement.lang).toBe('xx');
  expect(t('settings.title')).toMatch(/^\[/);
});
