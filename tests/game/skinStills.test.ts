import { describe, expect, it, vi } from 'vitest';

// SKA-W1-R13 no wave-1 skin is in the catalogue yet: treat the fixture id "duck" as a stills skin.
vi.mock('../../src/game/art/skins', async orig => {
  const real = await orig<typeof import('../../src/game/art/skins')>();
  return { ...real, isStillsSkin: (id: string) => id === 'duck' || real.isStillsSkin(id) };
});
vi.mock('phaser', () => ({ default: {} }));

import { CAPY_BODY_SIZE, CAPY_EXPRESSIONS, CAPY_SIZES, bodyKey, headKey, headSvg, skinExpressions, svgDataUrl, type CapyExpression } from '../../src/game/art/capyRig';
import { preloadSkins } from '../../src/game/art/capyTextures';
import { stillFallbackUrls, stillFor, stillUrls } from '../../src/game/art/skinStills';

const ALL: CapyExpression[] = [...CAPY_EXPRESSIONS, 'idle_tongue', 'eat_tongue', 'dead_tongue'];

class FakeLoader {
  images: { key: string; url: string }[] = [];
  svgs: string[] = [];
  handlers = new Map<string, ((f: { key: string }) => void)[]>();
  image(key: string, url: string): this { this.images.push({ key, url }); return this; }
  svg(key: string): this { this.svgs.push(key); return this; }
  on(ev: string, fn: (f: { key: string }) => void): this { this.handlers.set(ev, [...(this.handlers.get(ev) ?? []), fn]); return this; }
  off(ev: string, fn: (f: { key: string }) => void): this { this.handlers.set(ev, (this.handlers.get(ev) ?? []).filter(h => h !== fn)); return this; }
  once(): this { return this; }
  fail(key: string): void { for (const h of this.handlers.get('loaderror') ?? []) h({ key }); }
}
const run = (skins: string[]): FakeLoader => { const l = new FakeLoader(); preloadSkins(l as never, skins); return l; };

describe('SKA-W1-R13 stillFor', () => {
  it('SKA-W1-R13 maps all 15 expressions to a still', () => {
    const want: Record<CapyExpression, string> = {
      idle: 'stillIdle', idle_blink: 'stillIdle', eat_open: 'stillEat', eat_chew: 'stillEat', dead: 'stillDead', happy: 'stillEat',
      alert: 'stillIdle', scared: 'stillIdle', determined: 'stillIdle', sleepy: 'stillIdle', hurt: 'stillDead', win: 'stillEat',
      idle_tongue: 'stillIdle', eat_tongue: 'stillIdle', dead_tongue: 'stillIdle',
    };
    expect(ALL.length).toBe(15);
    for (const e of ALL) expect([e, stillFor(e)]).toEqual([e, want[e]]);
  });
  it('SKA-W1-R13 stillUrls lists the three files under /skins/<id>/', () => {
    expect(stillUrls('duck')).toEqual([
      { file: 'stillIdle', url: '/skins/duck/still-idle.webp' },
      { file: 'stillEat', url: '/skins/duck/still-eat.webp' },
      { file: 'stillDead', url: '/skins/duck/still-dead.webp' }]);
  });
  it('SKA-W1-R14 fallback chain is the file, still-idle, portrait', () => {
    expect(stillFallbackUrls('duck', 'stillDead')).toEqual(['/skins/duck/still-dead.webp', '/skins/duck/still-idle.webp', '/skins/duck/portrait.webp']);
    expect(stillFallbackUrls('duck', 'stillIdle')).toEqual(['/skins/duck/still-idle.webp', '/skins/duck/portrait.webp']);
  });
});

describe('SKA-W1-R13 preloadSkins', () => {
  it('SKA-W1-R13 a stills skin issues exactly 3 load.image calls and every expression and size shares them', () => {
    const l = run(['duck']);
    expect(l.svgs).toEqual([]);
    expect(l.images).toEqual([
      { key: 'stillhead:duck:stillIdle', url: '/skins/duck/still-idle.webp' },
      { key: 'stillhead:duck:stillEat', url: '/skins/duck/still-eat.webp' },
      { key: 'stillhead:duck:stillDead', url: '/skins/duck/still-dead.webp' }]);
    const keys = new Set(l.images.map(i => i.key));
    for (const e of CAPY_EXPRESSIONS) for (const size of Object.keys(CAPY_SIZES) as (keyof typeof CAPY_SIZES)[])
      expect(keys.has(headKey('duck', e, size)), `${e} ${size}`).toBe(true);
    expect(headKey('duck', 'dead', 'large')).toBe(headKey('duck', 'hurt', 'board'));
    expect(skinExpressions('duck')).toEqual(CAPY_EXPRESSIONS);
  });
  it('SKA-W1-R13 an svg skin still loads svg heads and bodies', () => {
    const l = run(['ginger']);
    expect(l.images).toEqual([]);
    expect(l.svgs.length).toBe(CAPY_EXPRESSIONS.length * 2 + 2);
    expect(l.svgs).toContain(headKey('ginger', 'idle', 'board'));
    expect(l.svgs).toContain(bodyKey('ginger', 'idle'));
    expect(svgDataUrl(headSvg('ginger', 'idle'))).toMatch(/^data:image\/svg\+xml/);
    expect(CAPY_BODY_SIZE.w).toBeGreaterThan(0);
  });
  it('SKA-W1-R14 a failed still re-queues still-idle then portrait.webp, never console.error', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const l = run(['duck']);
    const key = headKey('duck', 'eat_open', 'board');
    l.fail(key);
    expect(l.images.at(-1)).toEqual({ key, url: '/skins/duck/still-idle.webp' });
    expect(l.images.length).toBe(4);
    l.fail(key);
    expect(l.images.at(-1)).toEqual({ key, url: '/skins/duck/portrait.webp' });
    const n = l.images.length;
    l.fail(key);
    expect(l.images.length).toBe(n);
    l.fail('unrelated/key');
    expect(l.images.length).toBe(n);
    expect(err).not.toHaveBeenCalled();
    err.mockRestore();
  });
});
