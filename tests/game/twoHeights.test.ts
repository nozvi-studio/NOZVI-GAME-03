import { afterEach, describe, expect, it } from 'vitest';
import { boardRect, d3HudLayout } from '../../src/game/hud/d3HudLayout';
import { BOARD, HEIGHT, setHeight, VIEW, WIDTH } from '../../src/game/layout';
import { previewRects } from '../../src/game/ui/artPreviewLayout';
import { d3, d3Height } from '../../src/game/ui/layout';

afterEach(() => setHeight(VIEW.minH));

describe.each([960, 1170])('D3-R7 layouts at HEIGHT %i', (h) => {
  it(`D3-R7 HUD-SKILL-R1 the skill row sits above the board and the HUD fits inside the canvas at ${h}`, () => {
    setHeight(h);
    for (const dpad of [false, true]) {
      const l = d3HudLayout(d3Height(), dpad), rs = [l.skills[0], l.skills[1], ...(l.dpad ? [l.dpad.up, l.dpad.down] : [])];
      expect(l.energy.bar.y + l.energy.bar.h).toBeLessThanOrEqual(l.board.y);
      for (const r of rs) expect(d3(r.y + r.h)).toBeLessThanOrEqual(HEIGHT);
    }
  });
  it(`D3-R7 art preview boxes stay inside the canvas at ${h}`, () => {
    setHeight(h);
    const r = previewRects();
    for (const b of [...r.widgets, r.live, r.remotion]) {
      expect(b.x0).toBeGreaterThanOrEqual(0); expect(b.x1).toBeLessThanOrEqual(WIDTH);
      expect(b.y1).toBeLessThanOrEqual(HEIGHT);
    }
  });
  it(`D3-R7 the board never grows at ${h}`, () => {
    setHeight(h);
    const r = boardRect(640); expect(BOARD.x).toBeCloseTo(d3(r.x)); expect(BOARD.y).toBeCloseTo(d3(r.y)); expect(BOARD.size).toBeCloseTo(d3(r.size));   // HUD-TOP-R13 default board = boardRect(640)
  });
});
