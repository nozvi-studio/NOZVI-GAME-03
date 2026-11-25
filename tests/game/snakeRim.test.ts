import { expect, it } from 'vitest';
import type { SimSnapshot } from '../../src/core';
import { drawSnake } from '../../src/game/render/snake';
import { boardLook } from '../../src/game/render/biomePalette';
import { gfx } from '../support/gfx';

const snap = { snake: [{ x: 3, y: 3 }, { x: 2, y: 3 }], headFrom: { x: 2, y: 3 }, tailFrom: { x: 1, y: 3 }, tickAlpha: 1,
  dir: { x: 1, y: 0 }, status: 'playing', outcome: null } as unknown as SimSnapshot;

// D3-R12 / BODY-JELLY-R9 unified outer outline pass draws in look.outline.snake in every biome.
it('D3-R12 BODY-JELLY-R9 B2 outline is drawn in every biome in look.outline.snake', () => {
  for (const n of [1, 6] as const) {
    const look = boardLook(n);
    const { g, calls } = gfx(); drawSnake(g, snap, 20, look, 0, 1.2, false);
    const firstFill = calls.find(c => c[0] === 'fillStyle');
    expect(firstFill![1]).toBe(look.outline.snake);
    const ellipses = calls.filter(c => c[0] === 'fillEllipse');
    expect(ellipses.length).toBeGreaterThan(0);
    // Max outline ellipse height (full body bead diameter incl. outline pad) exceeds base body diameter (2 * 0.35 * 20 = 14)
    const maxHeight = Math.max(...ellipses.map(c => c[4] as number));
    expect(maxHeight).toBeGreaterThan(20 * 0.7);
  }
});
