import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (f: string) => readFileSync(`src/game/dom/styles/${f}`, 'utf8');

describe('META3-R30 owner rule: scrollbars hidden everywhere, lists still scroll', () => {
  it('META3-R30 one shared #ui-root rule hides every scrollbar (covers .d4-lang-list and .d4-chars-scroll)', () => {
    const c = read('components.css');
    expect(c).toMatch(/#ui-root \* \{ scrollbar-width: none; \}/);
    expect(c).toMatch(/#ui-root \*::-webkit-scrollbar \{ display: none; \}/);
    const m = read('mystic.css');
    expect(m).toMatch(/\.d4-lang-list \{[^}]*overflow-y: auto/); // still scrolls
    expect(read('nav.css')).toMatch(/\.d4-chars \.d4-chars-scroll \{[^}]*overflow-x: auto/);
  });

  it('META3-R30 the roster tray is two rows filled column by column, with a fixed middle band', () => {
    const n = read('nav.css');
    expect(n).toMatch(/\[data-layout="strip"\] \{[^}]*grid-auto-flow: column;[^}]*grid-template-rows: var\(--tile-h\) var\(--tile-h\)[^}]*row-gap: var\(--band-h\)/);
    expect(n).toMatch(/\.d4-chars-tray-nav \{ position: absolute;[^}]*top: calc\(var\(--tray-pt\) \+ var\(--strip-pad-y\) \+ var\(--tile-h\)\)/);
  });
  it('META3-R30 round 5: explicit column width, no inherited 3-column template, constrained thumbnail', () => {
    const n = read('nav.css');
    expect(n).toMatch(/\[data-layout="strip"\] \{[^}]*grid-template-columns: none[^}]*grid-auto-columns: calc\(/);
    expect(n).toMatch(/\.d4-tile-img \{ width: var\(--tile-img\); height: var\(--tile-img\); max-width: 100%; max-height: 100%; object-fit: contain/);
  });
});
