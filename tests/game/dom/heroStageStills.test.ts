// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

// SKA-W1-R13 no wave-1 skin is in the catalogue yet: treat the fixture id "duck" as a stills skin.
vi.mock('../../../src/game/art/skins', async orig => {
  const real = await orig<typeof import('../../../src/game/art/skins')>();
  return { ...real, isStillsSkin: (id: string) => id === 'duck' || real.isStillsSkin(id) };
});

import { createHeroStage } from '../../../src/game/dom/heroStage';
import { heroSvg } from '../../../src/game/art/heroSvg';
import { FakeClock } from './fakeClock';

const src = (el: Element): string | null => el.querySelector('image')?.getAttribute('href') ?? null;

describe('SKA-W1-R13 DOM hero of a stills skin', () => {
  it('SKA-W1-R13 heroSvg draws a jelly body and a 48 x 48 still image head, no svg face layers', () => {
    const svg = heroSvg('duck', 'idle');
    expect(svg).toContain('data-skin="duck"');
    expect(svg).toContain('data-hero-head="1"');
    expect(svg).toMatch(/<image [^>]*href="\/skins\/duck\/still-idle\.webp"[^>]*width="48"[^>]*height="48"/);
    expect(svg).not.toContain('data-layer="eyes"');
    expect(svg).toContain('data-part="body"');
  });

  it('SKA-W1-R13 under Reduce Motion the head still switches to still-dead on the hurt reaction and back on setExpression', () => {
    const clock = new FakeClock();
    const box = document.createElement('div');
    const hero = createHeroStage(box, { skin: 'duck', clock, reduceMotion: () => true });
    expect(src(hero.el)).toBe('/skins/duck/still-idle.webp');
    hero.react('hurt');
    expect(src(hero.el)).toBe('/skins/duck/still-dead.webp');
    hero.setExpression('idle');
    expect(src(hero.el)).toBe('/skins/duck/still-idle.webp');
    hero.react('celebrate');
    expect(src(hero.el)).toBe('/skins/duck/still-eat.webp');
    clock.advance(10_000);
    expect(src(hero.el)).toBe('/skins/duck/still-idle.webp');
    hero.destroy();
  });

  it('SKA-W1-R13 switching from a stills skin to an svg skin and back renders each head kind', () => {
    const box = document.createElement('div');
    const hero = createHeroStage(box, { skin: 'duck', clock: new FakeClock() });
    hero.setSkin('ginger');
    expect(hero.el.querySelector('image')).toBeNull();
    expect(hero.el.querySelector('[data-layer="eyes"]')).not.toBeNull();
    hero.setSkin('duck');
    expect(src(hero.el)).toBe('/skins/duck/still-idle.webp');
    expect(hero.el.querySelector('[data-layer="eyes"]')).toBeNull();
    hero.destroy();
  });
});
