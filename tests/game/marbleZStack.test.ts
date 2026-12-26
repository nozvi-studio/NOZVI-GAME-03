// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
const z = (selector: string): number => {
  const rule = css.match(new RegExp(`${selector.replace('.', '\\.')}\\s*\\{[^}]*?z-index:\\s*(\\d+)`));
  if (!rule) throw new Error(`no z-index for ${selector}`);
  return Number(rule[1]);
};

describe('MM-R7 marble z stack', () => {
  it('MM-R7 pockets paint above the opaque-well frame, then plunger, then push', () => {
    expect(z('.mm-pocket')).toBeGreaterThan(z('.mm-frame'));
    expect(z('.mm-plunger')).toBeGreaterThan(z('.mm-pocket'));
    expect(z('.mm-push')).toBeGreaterThan(z('.mm-plunger'));
  });
  it('MM-R8 the coin burst paints above the marble (z 7)', () => {
    expect(z('.mm-coin-burst')).toBe(7);
    expect(z('.mm-coin-burst')).toBeGreaterThan(z('.mm-ball'));
  });
});

describe('MM-R4 PUSH look', () => {
  it('MM-R4 the grey disabled look selects data-state=disabled, not aria-disabled, so the in-flight press keeps its colour', () => {
    expect(css).toMatch(/\.mm-push\[data-state="disabled"\] \.mm-push-label\s*\{[^}]*background/);
    expect(css).not.toMatch(/\.mm-push\[aria-disabled/);
  });
});
