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

  it('META3-R32 the roster tray is two tight rows filled column by column; arrows ride the frame edges, no band', () => {
    const n = read('nav.css');
    expect(n).toMatch(/\[data-layout="strip"\] \{[^}]*grid-auto-flow: column;[^}]*grid-template-rows: var\(--tile-h\) var\(--tile-h\)[^}]*row-gap: var\(--row-gap\)/);
    expect(n).not.toMatch(/d4-chars-tray-nav|--band-h/);
    expect(n).toMatch(/\.d4-chars-arrow \{\s*position: absolute;/);
    expect(n).toMatch(/\.d4-chars-tray > \.d4-chars-arrow\.is-prev \{ left: calc\(var\(--chars-arrow-out\) \* -1\)/);
    expect(n).toMatch(/\.d4-chars-tray > \.d4-chars-arrow\.is-next \{ right: calc\(var\(--chars-arrow-out\) \* -1\)/);
    expect(n).toMatch(/--chars-arrow-out: 12px;/); // the arrows stay inside the screen (tray is 16 px from the edge)
  });
  it('META3-R33 tier tokens + border rules; the old purple is-rare rule is gone', () => {
    const n = read('nav.css'); const m = read('mystic.css');
    expect(n).toMatch(/--tier-common: #[0-9A-Fa-f]{6}; --tier-rare: #[0-9A-Fa-f]{6}; --tier-epic: #[0-9A-Fa-f]{6}/);
    for (const k of ['common', 'rare', 'epic']) expect(m).toContain(`.d4-tile.is-tier-${k} { border-color: var(--tier-${k}); }`);
    expect(m).not.toMatch(/\.d4-tile\.is-rare/);
  });
  it('META3-R34 no selected border or ring (gold is Epic now); the selected tile gets a ::before arrow marker', () => {
    const n = read('nav.css'); const m = read('mystic.css');
    expect(n).not.toContain('0 0 0 3px #FFC21A');
    expect(m).not.toMatch(/\.d4-tile\.is-selected \{[^}]*(border-color|box-shadow)/);
    expect(n).toMatch(/\.d4-tile\.is-selected::before \{[^}]*border-top: var\(--marker-h\) solid/);
  });
  it('META3-R35 the counter is absolutely placed in the tray top-right corner', () => {
    expect(read('nav.css')).toMatch(/\.d4-chars-tray > \.d4-chars-count \{ position: absolute; top: \d+px; right: \d+px;/);
  });
  it('META3-R30 round 5: explicit column width, no inherited 3-column template, constrained thumbnail', () => {
    const n = read('nav.css');
    expect(n).toMatch(/\[data-layout="strip"\] \{[^}]*grid-template-columns: none[^}]*grid-auto-columns: calc\(/);
    expect(n).toMatch(/\.d4-tile-img \{ width: var\(--tile-img\); height: var\(--tile-img\); max-width: 100%; max-height: 100%; object-fit: contain/);
  });
});
