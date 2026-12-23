import { describe, expect, it, vi } from 'vitest';

// SKA-W1-R13 no wave-1 skin is in the catalogue yet: treat the fixture id "duck" as a stills skin.
vi.mock('../../src/game/art/skins', async orig => {
  const real = await orig<typeof import('../../src/game/art/skins')>();
  return { ...real, isStillsSkin: (id: string) => id === 'duck' || real.isStillsSkin(id) };
});
vi.mock('phaser', () => ({ default: {} }));

import { CAPY_EXPRESSIONS, CAPY_SIZES, headKey, skinExpressions, type CapyExpression } from '../../src/game/art/capyRig';
import { boardHeads } from '../../src/game/art/boardHeads';
import { stillFallbackUrls, stillFor, stillUrls } from '../../src/game/art/skinStills';

const ALL: CapyExpression[] = [...CAPY_EXPRESSIONS, 'idle_tongue', 'eat_tongue', 'dead_tongue'];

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

describe('SKA-W1-R13 board heads', () => {
  it('SKA-W1-R13 R14 a stills skin has exactly 3 pictures with their fallbacks, and every expression and size shares them', () => {
    const heads = boardHeads('duck');
    expect(heads).toEqual([
      { kind: 'image', key: 'stillhead:duck:stillIdle', url: '/skins/duck/still-idle.webp', fallbacks: ['/skins/duck/portrait.webp'], kb: 20 },
      { kind: 'image', key: 'stillhead:duck:stillEat', url: '/skins/duck/still-eat.webp', fallbacks: ['/skins/duck/still-idle.webp', '/skins/duck/portrait.webp'], kb: 20 },
      { kind: 'image', key: 'stillhead:duck:stillDead', url: '/skins/duck/still-dead.webp', fallbacks: ['/skins/duck/still-idle.webp', '/skins/duck/portrait.webp'], kb: 20 }]);
    const keys = new Set(heads.map(e => e.key));
    for (const e of CAPY_EXPRESSIONS) for (const size of Object.keys(CAPY_SIZES) as (keyof typeof CAPY_SIZES)[])
      expect(keys.has(headKey('duck', e, size)), `${e} ${size}`).toBe(true);
    expect(headKey('duck', 'dead', 'large')).toBe(headKey('duck', 'hurt', 'board'));
    expect(skinExpressions('duck')).toEqual(CAPY_EXPRESSIONS);
  });
  it('SKA-W1-R13 an svg skin has one drawing per expression', () => {
    const heads = boardHeads('ginger');
    expect(heads.map(e => e.key)).toEqual(CAPY_EXPRESSIONS.map(e => headKey('ginger', e, 'board')));
    for (const e of heads) expect(e).toMatchObject({ kind: 'svg', url: expect.stringMatching(/^data:image\/svg\+xml/) });
  });
});
