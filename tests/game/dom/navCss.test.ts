import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/game/dom/styles/nav.css', 'utf8');
const html = readFileSync('index.html', 'utf8');

describe('NAV-R1 dock CSS contract', () => {
  it('NAV-R1 bottom padding is max(22px, OS inset), not the SAFE-R1 comfort margin', () => {
    expect(html).toContain('viewport-fit=cover');
    expect(css).toMatch(/--nav-pad-bottom:\s*max\(22px, var\(--os-inset-bottom\)\)/);
    expect(css).toMatch(/--os-inset-bottom:\s*calc\(env\(safe-area-inset-bottom, 0px\) \/ var\(--stage-scale, 1\)\)/);
    expect(css).not.toMatch(/--nav-pad-bottom:[^;]*--safe-bottom/);
  });
  it('NAV-R1 screens clear the coin ring by the clearance token', () => {
    expect(css).toMatch(/--nav-clear-gap:\s*14px/);
    expect(css).toMatch(/\.d4-screen \{ padding-bottom: calc\(var\(--nav-dock-h\) \+ var\(--nav-coin-rise\) \+ var\(--nav-clear-gap\) \+ var\(--nav-shadow-allow\)\)/);
  });
  it('NAV-R6 the lock glyph is a chip in the badge slot and the icon size rule never hits it', () => {
    expect(css).toMatch(/\.d4-nav-ico > svg \{ width: 34px/);
    expect(css).toMatch(/\.d4-nav-lock \{ position: absolute; top: -6px; right: -10px/);
  });
  it('NAV-R7 the dock reserve includes the shadow allowance', () => {
    expect(css).toMatch(/--nav-shadow-allow: 6px/);
    expect(css).toMatch(/\.d4-screen \{ padding-bottom: calc\([^;]*--nav-shadow-allow\)\)/);
  });
  it('NAV-R8 the Skill tab scrolls and its cards keep the approved size', () => {
    expect(css).toMatch(/\.d4-loadout\.is-tab > .d4-loadout-scroll \{[^}]*overflow-y: auto/);
    expect(css).not.toContain('--nav-skill-card');
  });
});
