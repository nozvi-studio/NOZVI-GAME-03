import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/game/dom/styles/nav.css', 'utf8');
const html = readFileSync('index.html', 'utf8');

describe('NAV-R1 dock CSS contract', () => {
  it('NAV-R1 the dock respects the OS inset (viewport-fit=cover)', () => {
    expect(html).toContain('viewport-fit=cover');
    expect(css).toMatch(/--os-inset-bottom:\s*calc\(env\(safe-area-inset-bottom, 0px\) \/ var\(--stage-scale, 1\)\)/);
    expect(css).toMatch(/\.d4-nav \{[^}]*bottom: calc\(var\(--nav-m\) \+ var\(--os-inset-bottom\)\)/);
  });
  it('META3-R1 dock sizes are custom properties and the reserve is bar + margins', () => {
    expect(css).toMatch(/--nav-h: 68px/);
    expect(css).toMatch(/--nav-r: 24px/);
    expect(css).toMatch(/--nav-m: 10px/);
    expect(css).toMatch(/--nav-ico: 34px/);
    expect(css).toMatch(/--nav-dock-h: calc\(var\(--nav-h\) \+ 2 \* var\(--nav-m\) \+ var\(--os-inset-bottom\)\)/);
    expect(css).toMatch(/\.d4-nav \{[^}]*grid-template-columns: repeat\(5, 1fr\)/);
    expect(css).not.toContain('.d4-nav-play');
  });
  it('META3-R3 the capsule slides by transform from --nav-i, turns green on Home, fades (never display:none) at data-cap=0', () => {
    expect(css).toMatch(/\.d4-nav-cap \{[^}]*transform: translateX\(calc\(var\(--nav-i/);
    expect(css).toMatch(/\.d4-nav\[data-home="1"\] \.d4-nav-cap::before/);
    expect(css).toMatch(/\.d4-nav\[data-cap="0"\] \.d4-nav-cap \{ opacity: 0/);
    expect(css).not.toMatch(/\.d4-nav-cap[^{]*\{[^}]*display: none/);
    expect(css).toMatch(/\.d4-nav-layer\[hidden\] \{ display: block; visibility: hidden/);
  });
  it('META3-R3 tap feedback is transform-only, token-driven, and switched off by Reduce Motion', () => {
    for (const k of ['pop', 'shake', 'breathe']) expect(css).toMatch(new RegExp(`@keyframes d4-nav-${k}`));
    expect(css).toMatch(/--nav-breathe-ms: 1600ms/);
    expect(css).toMatch(/\.reduced-motion \.d4-nav-img, \.reduced-motion \.d4-nav-ico, \.reduced-motion \.d4-nav-cap::before \{ animation: none/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{[^@]*animation: none !important/);
    const kf = css.match(/@keyframes d4-nav-\w+ \{(?:[^{}]|\{[^{}]*\})*\}/g)!.join('');
    expect(kf).not.toMatch(/filter|box-shadow/);
  });
  it('NAV-R1 screens clear the dock by the clearance token', () => {
    expect(css).toMatch(/--nav-clear-gap:\s*14px/);
    expect(css).toMatch(/\.d4-screen \{ padding-bottom: calc\(var\(--nav-dock-h\) \+ var\(--nav-coin-rise\) \+ var\(--nav-clear-gap\) \+ var\(--nav-shadow-allow\)\)/);
  });
  it('NAV-R6 the lock glyph is a chip in the badge slot', () => {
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
  it('PLAY-STUTTER the PLAY breathe loop stops while the dock layer is hidden (a run)', () => {
    expect(css).toMatch(/\.d4-nav-layer\[hidden\] \.d4-nav-tab\.is-breathe \.d4-nav-ico[^{]*\{ animation: none; \}/);
  });
});

describe('META3-R18 smaller pill row', () => {
  it('META3-R18 pill tokens', () => {
    expect(css).toMatch(/--nav-pill-h: 28px/);
    expect(css).toMatch(/--nav-pill-ico: 22px/);
    expect(css).toMatch(/--nav-pill-font: 13px/);
    expect(css).toMatch(/\.d4-nav-pill-ico \{[^}]*width: var\(--nav-pill-ico\); height: var\(--nav-pill-ico\)/);
    expect(css).toMatch(/\.d4-nav-pill \{[^}]*font: 900 var\(--nav-pill-font\)/);
  });
  it('META3-R18 settings title follows the pill row', () => {
    expect(css).not.toContain('--nav-pill-clear');
    expect(css).toMatch(/\.d4-settings-top \{ min-height: 0; height: 0; \}/);
    expect(css).toMatch(/\.d4-settings\.d4-mystic > \.d4-settings-title \{ margin-top: max\(0px, calc\(var\(--nav-pill-bottom\) \+ var\(--nav-title-gap\)/);
  });
});

describe('META3-R25 compact Skins CTA', () => {
  it('META3-R25 CTA height 44px, width capped by --nav-cta-w (220px) and centred in the footer', () => {
    expect(css).toMatch(/--nav-cta-h: 44px/);
    expect(css).toMatch(/--nav-cta-w: 220px/);
    expect(css).toMatch(/\.d4-chars\.d4-mystic \.d4-chars-footer \.d4-cta \{[^}]*max-width: var\(--nav-cta-w\)[^}]*margin-inline: auto/);
    expect(css).toMatch(/#ui-root\.d4-nav-screen \.d4-chars\.d4-mystic \.d4-chars-footer \{ display: flex; justify-content: center; \}/); // centred
    expect(css).toMatch(/--nav-cta-lip: 6px/);
    expect(css).toMatch(/\.d4-chars-footer \.d4-cta \{[^}]*box-sizing: border-box; height: var\(--nav-cta-h\)/);
    expect(readFileSync('src/game/dom/styles/screens.css', 'utf8')).toMatch(/bottom: calc\(var\(--ped-feet-gap/); // META3-R27
    expect(readFileSync('src/game/dom/styles/screens.css', 'utf8')).toMatch(/\.d4-chars-footer \{ flex: 0 0 calc\(var\(--nav-cta-h, 44px\) \+ var\(--nav-cta-lip, 6px\)\)/);
  });
});

describe('META3-R19 currency icons', () => {
  it('META3-R19 pill icons use the currency art', () => {
    expect(css).toMatch(/\.d4-nav-pill-ico\.is-coin \{[^}]*url\(\/ui\/currency\/coin\.webp\)/);
    expect(css).toMatch(/\.d4-nav-pill-ico\.is-mrb \{[^}]*url\(\/ui\/currency\/marble\.webp\)/);
    expect(existsSync('public/ui/currency/coin.webp')).toBe(true);
    expect(existsSync('public/ui/currency/marble.webp')).toBe(true);
    expect(readFileSync('src/game/dom/styles/mystic.css', 'utf8')).toMatch(/\.d4-chars-buy-coin \{[^}]*url\(\/ui\/currency\/coin\.webp\)/);
  });
});
