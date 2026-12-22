import { expect, it } from 'vitest';
import { LOCALES } from '../../../src/game/i18n/locales';
import { readFileSync } from 'node:fs';

// RENAME-R1..R4 (owner 2026-12-20): the game is "Mango & Snake", the default skin is "Snake" (English source),
// and biome names follow the art direction (DECISIONS 2026-12-20).
const OLD_BIOMES = ['Mango Orchard', 'Rice Paddy', 'Frozen Pond', 'Rocky Hills', 'Backyard', 'Storm Garden'];
const NEW_BIOMES = ['Aqua Marsh', 'Berry Jelly', 'Mint Frost', 'Sunny Pop', 'Indigo Plaza', 'Cosmic Fruit'];

it('RENAME-R1 every locale names the game "Mango & Snake" (brand, not translated)', () => {
  for (const { id, catalogue } of LOCALES) {
    expect([id, catalogue['text.title'], catalogue['text.header']]).toEqual([id, 'Mango & Snake', 'Mango & Snake']);
  }
});

it('RENAME-R2 the page title is "Mango & Snake"', () => {
  expect(readFileSync('index.html', 'utf8')).toMatch(/<title>Mango &amp; Snake<\/title>/);
});

it('RENAME-R3 English biome names follow the art direction; no locale keeps an old name or the old skin name', () => {
  const en = LOCALES.find(l => l.id === 'en')!.catalogue;
  expect([1, 2, 3, 4, 5, 6].map(n => en[`banner.biome.${n}`])).toEqual(NEW_BIOMES);
  expect(en['skin.snake.name']).toBe('Snake');
  for (const { id, catalogue } of LOCALES) {
    for (let n = 1; n <= 6; n++) expect([id, n, OLD_BIOMES.includes(catalogue[`banner.biome.${n}`]!)]).toEqual([id, n, false]);
    expect([id, catalogue['skin.snake.name']]).not.toEqual([id, 'Mango Snake']);
  }
});
