// @vitest-environment node
// Code rules of CONTRIBUTING.md that a machine can check. The lists below hold what was there on 2026-12-24: they may only get shorter.
import { readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { describe, expect, it } from 'vitest';

const MAX_LINES = 300;
const MAX_COLUMNS = 140;
/** Files above MAX_LINES with the length they may not exceed. Split one: lower or remove its entry. */
const LONG_FILES: Readonly<Record<string, number>> = {
  'src/game/dom/screens/marbleScreen.ts': 669,
  'src/game/dom/screens/skinReveal.ts': 590,
  'src/game/art/snakeRigModel.ts': 407,
  'src/game/hud/HudTop.ts': 391,
  'src/game/dom/screens/charactersScreen.ts': 390,
  'src/game/hud/SkillRow.ts': 335,
  'src/core/balance.ts': 319,
  'src/game/scenes/HudScene.ts': 305,
};
/** Lines above MAX_COLUMNS in all of src. */
const LONG_LINES = 762;
/** Files named camelCase although they hold one class. */
const CLASS_IN_CAMEL_CASE: readonly string[] = [
  'src/game/art/capyHead.ts', 'src/game/art/skinRigLoader.ts', 'src/game/art/snakeRig.ts', 'src/game/bg/bgLoop.ts', 'src/game/bg/heroBackdrop.ts',
  'src/game/bg/heroPedestal.ts', 'src/game/bg/metaHero.ts', 'src/game/bg/metaLogo.ts', 'src/game/render/effects.ts', 'src/game/render/steerFx.ts',
];

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
/** Vendored code and the language tables are data to us. */
const files = walk('src').filter(f => f.endsWith('.ts') && !f.includes('/vendor/') && !f.includes('/locales/'));
const lines = new Map(files.map(f => [f, readFileSync(f, 'utf8').replace(/\r?\n$/, '').split(/\r?\n/)] as const));

describe('code rules (CONTRIBUTING.md)', () => {
  it(`no file is longer than ${MAX_LINES} lines, and the known long ones do not grow`, () => {
    expect([...lines].filter(([f, l]) => l.length > (LONG_FILES[f] ?? MAX_LINES)).map(([f, l]) => `${f}: ${l.length}`)).toEqual([]);
  });
  it('the list of long files names only files that are still long', () => {
    expect(Object.keys(LONG_FILES).filter(f => (lines.get(f)?.length ?? 0) <= MAX_LINES)).toEqual([]);
  });
  it(`lines longer than ${MAX_COLUMNS} columns do not become more`, () => {
    const count = [...lines.values()].flat().filter(l => l.length > MAX_COLUMNS).length;
    expect(count, `now ${count}: lower LONG_LINES when it falls`).toBeLessThanOrEqual(LONG_LINES);
  });
  it('a file named after its class is PascalCase', () => {
    const found = files.filter(f => {
      const name = basename(f, '.ts');
      const classes = [...lines.get(f)!.join('\n').matchAll(/^export class (\w+)/gm)].map(m => m[1]!);
      return classes.some(c => c !== name && c.toLowerCase() === name.toLowerCase());
    });
    expect(found.sort()).toEqual([...CLASS_IN_CAMEL_CASE].sort());
  });
});
