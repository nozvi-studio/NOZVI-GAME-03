import { describe, expect, it } from 'vitest';
import { safeArea } from '../../src/game/ui/safeArea';

describe('SAFE-R1..R3 safe margins grow with the design height', () => {
  it('SAFE-R1 a 640-tall screen keeps the old layout (no extra margin)', () => {
    expect(safeArea(640)).toEqual({ menuTop: 0, menuBottom: 0, runTop: 0, runBottomExtra: 0 });
    expect(safeArea(600)).toEqual({ menuTop: 0, menuBottom: 0, runTop: 0, runBottomExtra: 0 });
  });

  it('SAFE-R1/R2/R3 the Redmi 12 (735 design px) matches the approved mockup', () => {
    const s = safeArea(735);
    expect(s.menuTop).toBeCloseTo(30, 0);
    expect(s.menuBottom).toBeCloseTo(62, 0);
    expect(s.runTop).toBeCloseTo(62, 0);
    expect(s.runBottomExtra).toBeCloseTo(16, 0);
  });

  it('SAFE-R1..R3 every margin is capped on very tall screens', () => {
    const a = safeArea(1000), b = safeArea(2000);
    expect(a).toEqual(b);
    expect(a.menuTop).toBeLessThanOrEqual(34);
    expect(a.menuBottom).toBeLessThanOrEqual(72);
    expect(a.runTop).toBeLessThanOrEqual(92);
    expect(a.runBottomExtra).toBeLessThanOrEqual(16);
  });

  it('SAFE-R1 margins never shrink as the screen gets taller', () => {
    let prev = safeArea(640);
    for (let h = 650; h <= 900; h += 10) {
      const s = safeArea(h);
      for (const k of Object.keys(s) as (keyof typeof s)[]) expect(s[k]).toBeGreaterThanOrEqual(prev[k]);
      prev = s;
    }
  });
});
