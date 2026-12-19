import { describe, expect, it } from 'vitest';
import { resizeView, BoardPlacement, shakeSteps } from '../../src/game/render/resizeView';
import { Effects, type EffectCaps } from '../../src/game/render/effects';
import { DrawObject, sceneHarness } from '../support/scene';

const caps: EffectCaps = { maxParticles: 10, maxFloats: 2, gulpMs: 100, ringMax: 2, sparkleMax: 3, overshoot: 1.7, sparkleRadius: 0.2, sparkleThickness: 0.06 };

describe('GRID-R6 zoom-out at a biome change', () => {
  it('GRID-R6 at t=0 an old cell centre stays where it was; at t=1 the view is identity', () => {
    const size = 340, a = 11, n = 13, x = 4; // a cell at old x=4 becomes new x=5 (shift +1)
    const v0 = resizeView(size, a, n, 0);
    const newPx = (x + 1 + 0.5) * (size / n) * v0.scale + v0.offset;
    expect(newPx).toBeCloseTo((x + 0.5) * (size / a));
    expect(resizeView(size, a, n, 1)).toEqual({ scale: 1, offset: 0 });
  });

  it('GRID-R6 rebase moves live effects from old-grid px to new-grid px', () => {
    const fx = new Effects(sceneHarness().scene as never, new DrawObject() as never, 20, false, caps);
    fx.ringPulse(4, 4, 0xff0000, 2.2, 320); fx.sparkle(4, 4, 0xffcc00, 420); fx.burst(4, 4, 0xffffff, 1);
    const oldCell = 340 / 11, newCell = 340 / 13;
    fx.setCell(oldCell);
    const priv = fx as unknown as { rings: { x: number }[]; stars: { x: number }[]; particles: { x: number }[] };
    priv.rings.length = 0; priv.stars.length = 0; priv.particles.length = 0;
    fx.ringPulse(4, 4, 0xff0000, 2.2, 320); fx.sparkle(4, 4, 0xffcc00, 420); fx.burst(4, 4, 0xffffff, 1);
    fx.rebase(oldCell, newCell, 1);
    expect(priv.rings[0].x).toBeCloseTo((5 + 0.5) * newCell);
    expect(priv.stars[0].x).toBeCloseTo((5 + 0.5) * newCell);
    expect(priv.particles[0].x).toBeCloseTo((5 + 0.5) * newCell);
  });
});

describe('GRID-R6 shake and zoom compose', () => {
  it('GRID-R6 a shake that overlaps the zoom still ends the board exactly on its rect', () => {
    const p = new BoardPlacement(), base = 20;
    p.zoom = -30; p.shakeX = 4; p.shakeY = -2; // mid-zoom with a shake running
    expect(p.x(base)).toBe(base - 30 + 4);
    expect(p.clipX(base)).toBe(base + 4); // clip stays on the board rect, shake only
    p.shakeX = 0; p.shakeY = 0; p.zoom = 0; // both finished, in either order
    expect([p.x(base), p.y(base), p.clipX(base), p.clipY(base)]).toEqual([base, base, base, base]);
  });

  it('GRID-R6 shake offsets reach the board through child onUpdate, as Phaser TweenChain fires only those', () => {
    const p = new BoardPlacement(), st = { x: 0, y: 0 }, base = 20;
    const steps = shakeSteps(6, 300, () => { p.shakeX = st.x; p.shakeY = st.y; });
    const fakeChain = (tweens: typeof steps): void => { for (const t of tweens) { st.x = t.x; st.y = t.y; t.onUpdate(); if (t === tweens[1]) expect(p.x(base)).not.toBe(base); } };
    fakeChain(steps);
  });
});
