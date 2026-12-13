import { afterEach, expect, it, vi } from 'vitest';
import { activeLocale, LOCALES, setLocale, t } from '../../../src/game/i18n';
import { detectLocale, resolveLocale } from '../../../src/game/i18n/detect';
import { en } from '../../../src/game/i18n/en';
import { TEXT, CAUSE_TEXT, DEATH_LINES, levelBanner, progressLabel, bestLine, deathMessage } from '../../../src/game/text';
import { catalogueIssues } from './parity';

afterEach(() => { setLocale('en'); vi.restoreAllMocks(); });

it.each([
  ['en', 'Applies after this run'],
  ['es', 'Se aplica al terminar la partida'],
  ['pt', 'Vale depois desta partida'],
  ['fr', "S'applique après cette partie"],
  ['de', 'Gilt nach dieser Runde'],
  ['ja', 'このプレイの後に反映'],
  ['ko', '이번 판이 끝나면 적용돼요'],
  ['zh-Hans', '本局结束后生效'],
  ['id', 'Berlaku setelah putaran ini'],
  ['vi', 'Áp dụng sau ván này'],
])('I18N-R6 renders the owner-approved after-run hint in %s', (locale, expected) => {
  setLocale(locale);
  expect(t('settings.language.afterRun')).toBe(expected);
});

it('I18N-R1 I18N-R10 registers exactly ten locales with matching keys and placeholders', () => {
  expect(LOCALES.map(l => l.id)).toEqual(['en', 'es', 'pt', 'fr', 'de', 'ja', 'ko', 'zh-Hans', 'id', 'vi']);
  for (const locale of LOCALES) expect(catalogueIssues(en, locale.catalogue), locale.id).toEqual([]);
  expect(catalogueIssues({ a: '{n} {name}' }, { a: '{count}', b: 'extra' })).toEqual(['Placeholders: a', 'Extra key: b']);
  expect(catalogueIssues({ a: 'hello' }, {})).toEqual(['Missing key: a']);
});

it.each([
  [['vi-VN'], 'vi'], [['vi'], 'vi'], [['en-US'], 'en'], [['fr-FR'], 'fr'],
  [['zh'], 'zh-Hans'], [['in'], 'id'], [['in-ID'], 'id'], [['IN-id'], 'id'],
  [['pt-BR'], 'pt'], [['zh-CN'], 'zh-Hans'], [['zh-SG'], 'zh-Hans'], [['zh-Hans-CN'], 'zh-Hans'],
  [['zh-Hans-TW'], 'zh-Hans'], [['zh-Hant-CN'], 'en'],
  [['zh-TW', 'vi'], 'vi'], [['zh-TW', 'ja'], 'ja'], [['zh-TW'], 'en'], [['zh-HK'], 'en'], [['zh-Hant-TW'], 'en'],
  [['ru', 'de-DE'], 'de'], [[], 'en'], [[''], 'en'], [['ja-JP'], 'ja'], [['ko-KR'], 'ko'],
] as const)('I18N-R5 detects %j as %s', (languages, expected) => {
  expect(detectLocale(languages)).toBe(expected);
});

it('I18N-R5 uses navigator.language when languages is empty and saved choice before device choice', () => {
  expect(detectLocale([], 'es-MX')).toBe('es');
  expect(detectLocale(['ru-RU'], 'vi-VN')).toBe('vi');
  expect(resolveLocale('de', ['vi'], 'en')).toBe('de');
  expect(resolveLocale(null, ['vi'], 'en')).toBe('vi');
  expect(resolveLocale('invalid', [], 'pt-BR')).toBe('pt');
});

it('I18N-R3 I18N-R4 substitutes params, falls back key by key, and logs missing keys once in dev', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const catalogue = LOCALES.find(l => l.id === 'vi')!.catalogue;
  const saved = catalogue['home.play'];
  delete catalogue['home.play'];
  try {
    setLocale('vi');
    expect(t('home.play')).toBe('Play');
    expect(t('home.play')).toBe('Play');
    expect(warn).toHaveBeenCalledTimes(1);
    setLocale('en'); // I18N-R10 Exact-English assertions explicitly pin English.
    expect(t('home.playCheckpoint', { level: 8 })).toBe('Play from checkpoint L8');
    expect(t('i18n.test.missing')).toBe('i18n.test.missing');
    expect(t('i18n.test.missing')).toBe('i18n.test.missing');
    expect(warn).toHaveBeenCalledTimes(2);
    expect(t('toString')).toBe('toString');
  } finally { catalogue['home.play'] = saved; }
});

it('I18N-R3 selects plurals with Intl.PluralRules and falls back to the base key', () => {
  Object.assign(en, { 'test.fruit': 'Fruit {n}', 'test.fruit.one': '{n} mango', 'test.fruit.other': '{n} mangoes' });
  try {
    expect(t('test.fruit', { n: 1 })).toBe('1 mango');
    expect(t('test.fruit', { n: 2 })).toBe('2 mangoes');
    setLocale('vi');
    expect(t('test.fruit', { n: 1 })).toBe('1 mangoes');
    setLocale('en'); // I18N-R10 This message assertion tests the English base key.
    expect(t('banner.levelUp', { n: 2 })).toBe('Level 2');
    delete en['test.fruit.other'];
    expect(t('test.fruit', { n: 2 })).toBe('Fruit 2');
  } finally { for (const key of ['test.fruit', 'test.fruit.one', 'test.fruit.other']) delete en[key]; }
});

it('I18N-R7 gates pseudo-locale behind both query flags and preserves params verbatim', () => {
  expect(resolveLocale(null, ['vi'], '', '?lang=xx')).toBe('vi');
  expect(resolveLocale(null, ['vi'], '', '?debug=0&lang=xx')).toBe('vi');
  expect(resolveLocale(null, ['vi'], '', '?debug=1&lang=xx')).toBe('xx');
  setLocale('xx'); expect(activeLocale).toBe('en');
  setLocale('xx', '?debug=1&lang=xx');
  const value = t('banner.terrain', { name: 'NAME {n} 123' });
  expect(value).toMatch(/^\[.*NAME \{n\} 123.*\]$/);
  expect(t('settings.title')).toMatch(/^\[.*~+\]$/);
  expect(t('settings.title')).toMatch(/[éîñţ]/);
  expect(t('settings.title').length).toBeGreaterThanOrEqual(Math.ceil('Settings'.length * 1.35));
  expect(TEXT.play).not.toBe('Play');
  expect(CAUSE_TEXT.wall).toMatch(/^\[/);
  expect(DEATH_LINES.wall[0]).toMatch(/^\[/);
  expect(levelBanner(2, 'rock')).toMatch(/^\[/);
  expect(progressLabel(1, 3, 1, 30)).toMatch(/^\[/);
  expect(bestLine('start', 2)).toMatch(/^\[/);
  expect(deathMessage(false, 'wall', 1, 2)).toMatch(/^\[/);
});
