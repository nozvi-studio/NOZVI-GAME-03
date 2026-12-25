import { describe, expect, it } from 'vitest';
import { safeArea } from '../../src/game/ui/safeArea';
import { boardRect } from '../../src/game/hud/d3HudLayout';

describe('SAFE-R1 menu safe margins grow with the design height', () => {
  it('SAFE-R1 a 640-tall screen keeps the old layout (no extra margin)', () => {
    expect(safeArea(640)).toEqual({ menuTop: 0, menuBottom: 0 });
    expect(safeArea(600)).toEqual({ menuTop: 0, menuBottom: 0 });
  });

  it('SAFE-R1 the Redmi 12 (735 design px) matches the approved mockup', () => {
    const s = safeArea(735);
    expect(s.menuTop).toBeCloseTo(30, 0);
    expect(s.menuBottom).toBeCloseTo(62, 0);
  });

  it('SAFE-R1 margins are capped on very tall screens and never shrink as the screen grows', () => {
    expect(safeArea(1000)).toEqual(safeArea(2000));
    expect(safeArea(2000).menuTop).toBeLessThanOrEqual(34);
    expect(safeArea(2000).menuBottom).toBeLessThanOrEqual(72);
    let prev = safeArea(640);
    for (let h = 650; h <= 900; h += 10) {
      const s = safeArea(h);
      expect(s.menuTop).toBeGreaterThanOrEqual(prev.menuTop);
      expect(s.menuBottom).toBeGreaterThanOrEqual(prev.menuBottom);
      prev = s;
    }
  });

  it('SAFE-R2/R3 reverted (owner 2026-12-19): the run has no extra top margin; RUN-LOOK-R10 board at 134 and 168', () => {
    expect(boardRect(640).y).toBe(134);
    expect(boardRect(780).y).toBe(168);
  });
});
