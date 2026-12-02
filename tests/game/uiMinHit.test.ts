import { expect, it } from 'vitest';
import { d3HudLayout } from '../../src/game/hud/d3HudLayout';
import { WIDTH } from '../../src/game/layout';
import { MIN_HIT, d3, d3Height, hitSize, ui } from '../../src/game/ui/layout';

it('UIFIX-R7 minimum hit is 48 CSS px on a 360 px wide phone (72 game px)', () => {
  expect(MIN_HIT).toBeCloseTo(72);
  expect(hitSize(ui(44))).toBeCloseTo(72);      // 44 mockup px = 61 px is below the minimum
  expect(hitSize(100)).toBe(100);               // never shrinks a larger target
});
it('UIFIX-R7 Pause hit area is >= 48 CSS px and inside the canvas', () => {
  const p = d3HudLayout(d3Height(), false).pause, hit = hitSize(d3(p.w)), cx = d3(p.x + p.w / 2), cy = d3(p.y + p.h / 2);
  expect(hit).toBeGreaterThanOrEqual(MIN_HIT);
  expect(cy - hit / 2).toBeGreaterThanOrEqual(0); expect(cx + hit / 2).toBeLessThanOrEqual(WIDTH);
});
