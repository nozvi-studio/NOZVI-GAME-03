// Layout and effect rules of the Marble screen that only the stylesheets and the balance hold.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WAITING_EGG } from '../../../src/game/dom/marble/waitingEgg';
import { loadBalance } from '../../support/balance';

const css = (name: string): string => readFileSync(`src/game/dom/styles/${name}.css`, 'utf8');
const marble = css('marble'), total = css('marbleTotal'), nav = css('nav');
const rule = (text: string, selector: string): string => {
  const at = text.indexOf(`${selector} {`);
  expect(at, selector).toBeGreaterThanOrEqual(0);
  return text.slice(at, text.indexOf('}', at));
};
const keyframes = (text: string, name: string): string => {
  const from = text.indexOf(`@keyframes ${name} {`);
  expect(from, name).toBeGreaterThanOrEqual(0);
  const next = text.indexOf('\n}', from);
  return text.slice(from, next);
};

describe('MM-R90 total banner', () => {
  it('MM-R90 the rays, wider than a phone, do not widen the grid column and push the box off centre', () => {
    expect(rule(total, '.d4-screen.mm-screen > .mm-banner')).toMatch(/grid-template: minmax\(0, 1fr\) \/ minmax\(0, 1fr\)/);
  });
});

describe('MM-R89 egg hit', () => {
  it('MM-R89 the hit show is over before the egg opens, so its words are never cut off', () => {
    const m = loadBalance().ui.marble;
    expect(m.eggHitMs).toBeLessThanOrEqual(Math.min(m.eggLeadMs, m.eggSoloLeadMs));
  });
  it('MM-R89 rays, ring and stars end with the show', () => {
    for (const part of ['rays', 'ring', 'star']) expect(rule(total, `.mm-machine .mm-egg-${part}`)).toContain('var(--mm-egg-hit-ms');
  });
});

describe('MM-R62 landing beat', () => {
  it('MM-R62 while it dims, the pocket shows no second egg and the count waits for the dark', () => {
    expect(marble).toMatch(/\.is-reveal-dimming \.mm-pocket-icon \{ visibility: hidden;/);
    expect(marble).toMatch(/\.is-reveal-dimming > \.mm-reveal > \.mm-reveal-count \{ animation: mm-rv-in 200ms ease-out var\(--mm-dim-ms/);
    const m = loadBalance().ui.marble;
    expect(m.landDimMs).toBeLessThanOrEqual(m.landEggDelayMs + m.landEggMs);
  });
  it('MM-R62 / MM-R89 the flight starts where the stylesheet draws the waiting egg', () => {
    const art = rule(total, '.mm-machine .mm-egg-wait-art');
    expect(art).toContain(`width: ${WAITING_EGG.width}px; height: ${WAITING_EGG.height}px`);
    expect(art).toContain(`top: -${WAITING_EGG.rise + WAITING_EGG.height / 2}px`);
  });
  it('MM-R62 the egg goes from its pocket to the centre without a fixed sideways swing', () => {
    expect(keyframes(marble, 'mm-egg-arc')).not.toMatch(/[-+] \d+px/);
  });
  it('MM-R62 the egg starts at the size of the waiting egg', () => {
    expect(keyframes(marble, 'mm-egg-arc')).toMatch(/0% \{[^}]*scale\(var\(--mm-arc-scale/);
  });
  it('MM-R62 the machine stays in sight until the dim over it is complete', () => {
    expect(marble).toMatch(/\.is-reveal-dimming > :not\(\.mm-reveal\) \{ transition: visibility 0s linear var\(--mm-dim-ms/);
    expect(marble).toMatch(/\.is-reveal-dimming > \.mm-reveal > \.mm-rv-scrim \{ animation: mm-rv-in var\(--mm-dim-ms/);
  });
});

describe('MM-R1 cabinet size', () => {
  it('MM-R1 the band under the cabinet holds the running bar only: the Shop tab has no mascot (NAV-R5)', () => {
    expect(rule(marble, '.mm-machine-stage')).toMatch(/--mm-feedback-height: 44px/);
  });
});

describe('MM-R7 one coin picture', () => {
  it('MM-R7 the coin of the Marble screen is the picture of the coin counter', () => {
    expect(rule(marble, '.mm-coin')).toContain('/ui/currency/coin.webp');
  });
});

describe('I18N-R8 reveal words', () => {
  it('I18N-R8 translated words use the display face of the locale, so Vietnamese does not mix two fonts', () => {
    for (const s of ['.mm-reveal-hint, .mm-reveal-continue', '.mm-reveal-owned', '.mm-reveal-name']) {
      expect(rule(marble, s)).toContain('font-family: var(--font-display)');
    }
  });
});

describe('NAV-R3 counters during a shot', () => {
  it('NAV-R3 / NAV-R10 the counters of a shot look like the dock pills they stand in for', () => {
    const chip = rule(nav, '#ui-root.d4-nav-screen .mm-currencies > .d4-chip');
    for (const token of ['--nav-pill-h', '--nav-pill-bg', '--nav-pill-ring', '--nav-pill-font']) expect(chip).toContain(token);
    expect(nav).toMatch(/\.mm-currencies > \[data-qa="marble-coins"\]::before \{[^}]*currency\/coin\.webp/);
    expect(nav).toMatch(/\.mm-currencies > \.mm-marbles::before \{[^}]*currency\/marble\.webp/);
  });
});
