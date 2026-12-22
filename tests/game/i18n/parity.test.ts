import { expect, it } from 'vitest';
import { en } from '../../../src/game/i18n/en';
import { LOCALES } from '../../../src/game/i18n/locales';

const placeholders = (value: string): string[] => [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]!).sort();

// I18N-R1/R4/R10 Shipped catalogues must be complete, with compatible interpolation.
it.each(LOCALES)('I18N-R4 $id matches English keys and placeholders without empty or raw-key values', ({ catalogue }) => {
  expect(Object.keys(catalogue).sort()).toEqual(Object.keys(en).sort());
  for (const [key, value] of Object.entries(catalogue)) {
    expect(value.trim(), key).not.toBe('');
    expect(value, key).not.toBe(key);
    expect(placeholders(value), key).toEqual(placeholders(en[key]!));
  }
});

it.each([["es", "Jugar"], ["pt", "Jogar"], ["fr", "Jouer"], ["de", "Spielen"], ["ja", "プレイ"], ["ko", "플레이"], ["zh-Hans", "开始"], ["id", "Main"], ["vi", "Chơi"]])('I18N-R11 %s resolves its provisional translated Play label', (id, expected) => {
  expect(LOCALES.find(locale => locale.id === id)!.catalogue['home.play']).toBe(expected);
});

// I18N-R9 Keep both large Play again buttons short without shrinking shared CTA typography.
it('I18N-R9 German Results and death-card replay labels use compact copy', () => {
  const de = LOCALES.find(locale => locale.id === 'de')!.catalogue;
  expect(de['playAgain']).toBe('NOCHMAL!');
  expect(de['death.again']).toBe('Nochmal!');
  expect(de['text.playAgain']).toBe('Nochmal!');
  expect(de['death.results']).toBe('Ergebnis');
});

// I18N-R9 layout sweep 2026-12-20 (docs/i18n/layout-2026-12-20.md): the death-card replay button is half the row wide at
// 360 px, so its label stays compact in every locale (Latin <= 10 chars, CJK <= 5 chars).
it('I18N-R9 death-card replay labels fit the half-width button in every locale', () => {
  for (const { id, catalogue } of LOCALES) {
    const label = catalogue['death.again']!;
    const cjk = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(label);
    expect([id, label, [...label].length <= (cjk ? 5 : 10)]).toEqual([id, label, true]);
  }
});
