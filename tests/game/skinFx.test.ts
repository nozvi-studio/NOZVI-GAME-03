import { describe, expect, it } from 'vitest';
import { drawSkinFx } from '../../src/game/render/skinFx';
import type { Particle } from '../../src/game/render/skinFxModel';
import type { FxShape } from '../../src/core';
import { TOKENS, toInt } from '../../src/game/uiTokens';

function fakeGraphics() {
  const g = { calls: [] as string[], fillCalls: 0 } as Record<string, unknown> & { calls: string[]; fillCalls: number };
  for (const m of ['fillStyle', 'lineStyle', 'fillTriangle', 'fillEllipse', 'fillRoundedRect', 'fillCircle', 'strokeCircle']) {
    g[m] = (...a: unknown[]) => { g.calls.push(`${m}(${a.join(',')})`); if (m.startsWith('fill') && m !== 'fillStyle') g.fillCalls++; return g; };
  }
  return g;
}
const particle = (shape: FxShape, colour: number | null = 0xFFD84A): Particle => ({ x: 1, y: 1, vx: 0, vy: 0, born: 0, life: 1000, size: 0.5, shape, colour, slot: 'eat', rot: 0 });

describe('SKA-W1-R11 skin fx shapes', () => {
  it('SKA-W1-R11 each wave-1 shape draws at most 3 fills per particle; undrawn shapes draw as star4', () => {
    const limit = (shape: string): number => (shape === 'star4' || shape === 'ring' ? 4 : 3);
    for (const shape of ['star4', 'leaf', 'crumb', 'bubble', 'drop', 'coin', 'ring'] as const) {
      const g = fakeGraphics(); drawSkinFx(g as never, [particle(shape)], 0, 32);
      expect([shape, g.fillCalls > 0 && g.fillCalls <= limit(shape)]).toEqual([shape, true]);
    }
    const ring = fakeGraphics(), star = fakeGraphics();
    drawSkinFx(ring as never, [particle('ring')], 0, 32); drawSkinFx(star as never, [particle('star4')], 0, 32);
    expect(ring.calls).toEqual(star.calls);
  });
  it('SKA-W1-R11 capy unchanged: null colour draws with the token colours', () => {
    const t = TOKENS.d3.skinFx;
    const leaf = fakeGraphics(); drawSkinFx(leaf as never, [particle('leaf', null)], 0, 32);
    expect(leaf.calls.filter(c => c.startsWith('fillStyle'))).toEqual([`fillStyle(${toInt(t.leafEdge)},1)`, `fillStyle(${toInt(t.leaf)},1)`]);
    const star = fakeGraphics(); drawSkinFx(star as never, [particle('star4', null)], 0, 32);
    expect(star.calls.filter(c => c.startsWith('fillStyle'))).toEqual([`fillStyle(${toInt(t.spark)},1)`]);
  });
  it('SKA-W1-R11 the coin inner disc is the slot colour x 0.75 per channel and alpha fades with age', () => {
    const g = fakeGraphics(); drawSkinFx(g as never, [particle('coin', 0xFFD84A)], 500, 32);
    expect(g.calls.filter(c => c.startsWith('fillStyle'))).toEqual([`fillStyle(${0xFFD84A},0.5)`, `fillStyle(${0xBFA238},0.5)`]);
  });
});
