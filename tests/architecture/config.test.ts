// @vitest-environment node
// CA-04 the rules layers (core, meta, session) never read the presentation sections of the balance; src/game/config owns them.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Balance } from '../../src/core/balance';

const SECTIONS = 'audio|ui|juice|motion|skinAnim|flow';
/** `balance.ui`, `b.juice`, `this.balance?.motion`, `balance['flow']` and `const { ui } = balance`. */
const USES = [
  new RegExp(`\\b(?:b|bal|json|\\w*[Bb]alance)\\??!?(?:\\.|\\[['"])(${SECTIONS})\\b`, 'g'),
  new RegExp(`\\{[^{}]*\\b(${SECTIONS})\\b[^{}]*\\}\\s*=\\s*[\\w.]*(?:\\bb|[Bb]alance)\\b`, 'g'),
];
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
const noComments = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const usesIn = (file: string, code: string): string[] => USES.flatMap(re => [...noComments(code).matchAll(re)].map(m => `${file}: ${m[1]}`));
const files = ['src/core', 'src/meta', 'src/session'].flatMap(walk).filter(f => f.endsWith('.ts'));
/** The one exception: the save defaults read the audio volumes straight from the JSON file, not through Balance. */
const ALLOWED = ['src/meta/settings.ts: audio'];

describe('CA-04 config sections', () => {
  it('CA-04 the scan flags each way of reading a section', () => {
    expect(files.length).toBeGreaterThan(30);
    expect(usesIn('a.ts', "balance.ui.x; b.juice; this.balance?.motion; balance['flow']; const { skinAnim } = balance; // b.audio")).toEqual([
      'a.ts: ui', 'a.ts: juice', 'a.ts: motion', 'a.ts: flow', 'a.ts: skinAnim']);
  });
  it('CA-04 core, meta and session do not read the presentation sections', () => {
    const found = [...new Set(files.flatMap(f => usesIn(f, readFileSync(f, 'utf8'))))];
    expect(found.sort()).toEqual(ALLOWED);
  });
  it('CA-04 Balance lacks the presentation sections', () => {
    const lacks = (b: Balance): unknown[] => [
      // @ts-expect-error presentation section
      b.audio,
      // @ts-expect-error presentation section
      b.ui,
      // @ts-expect-error presentation section
      b.juice,
      // @ts-expect-error presentation section
      b.motion,
      // @ts-expect-error presentation section
      b.skinAnim,
      // @ts-expect-error presentation section
      b.flow,
    ];
    expect(lacks).toBeTypeOf('function'); // the check itself is the typecheck
  });
});
