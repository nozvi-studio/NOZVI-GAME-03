import { describe, expect, it } from 'vitest';
import { createDoubleTap, type DoubleTapCfg } from '../../src/game/input/doubleTap';

const cfg: DoubleTapCfg = { windowMs: 300, tapMaxMs: 220, tapMaxMovePx: 12, maxGapPx: 48, deadZonePx: 24 };
const MID = 180;

describe('HUD-SKILL-R4 double-tap on the left / right half of the play area fires slot 1 / slot 2', () => {
  it('HUD-SKILL-R4 two quick taps on the left half fire slot 0, on the right half slot 1', () => {
    const d = createDoubleTap(cfg);
    d.down(50, 400, 0); expect(d.up(52, 401, 80, MID)).toBeNull();
    d.down(55, 405, 200); expect(d.up(55, 405, 260, MID)).toBe(0);
    d.down(300, 400, 1000); d.up(300, 400, 1050, MID);
    d.down(305, 398, 1200); expect(d.up(305, 398, 1250, MID)).toBe(1);
  });

  it('HUD-SKILL-R4 too slow, too far apart, or across halves is not a double-tap', () => {
    const slow = createDoubleTap(cfg);
    slow.down(50, 400, 0); slow.up(50, 400, 50, MID);
    slow.down(50, 400, 400); expect(slow.up(50, 400, 450, MID)).toBeNull();
    const far = createDoubleTap(cfg);
    far.down(50, 400, 0); far.up(50, 400, 50, MID);
    far.down(50, 470, 150); expect(far.up(50, 470, 200, MID)).toBeNull();
    const cross = createDoubleTap(cfg);
    cross.down(160, 400, 0); cross.up(160, 400, 50, MID);
    cross.down(200, 400, 150); expect(cross.up(200, 400, 200, MID)).toBeNull();
  });

  it('HUD-SKILL-R4 a held press or a drag (swipe) is not a tap and resets the sequence', () => {
    const d = createDoubleTap(cfg);
    d.down(50, 400, 0); d.up(50, 400, 50, MID);
    d.down(50, 400, 100); expect(d.up(50, 430, 150, MID)).toBeNull(); // moved: a swipe
    d.down(50, 400, 200); expect(d.up(50, 400, 250, MID)).toBeNull(); // first tap of a new pair
    const held = createDoubleTap(cfg);
    held.down(50, 400, 0); held.up(50, 400, 50, MID);
    held.down(50, 400, 100); expect(held.up(50, 400, 400, MID)).toBeNull();
  });

  it('HUD-SKILL-R4 taps inside the centre dead zone never fire', () => {
    const d = createDoubleTap(cfg);
    d.down(175, 400, 0); d.up(175, 400, 40, MID);
    d.down(176, 400, 100); expect(d.up(176, 400, 140, MID)).toBeNull();
  });

  it('HUD-SKILL-R4 cancel() forgets a pending first tap (e.g. a swipe turned the snake)', () => {
    const d = createDoubleTap(cfg);
    d.down(50, 400, 0); d.up(50, 400, 50, MID);
    d.cancel();
    d.down(50, 400, 120); expect(d.up(50, 400, 170, MID)).toBeNull();
  });

  it('HUD-SKILL-R4 a fired double-tap does not chain into a third tap', () => {
    const d = createDoubleTap(cfg);
    d.down(50, 400, 0); d.up(50, 400, 40, MID);
    d.down(50, 400, 100); expect(d.up(50, 400, 140, MID)).toBe(0);
    d.down(50, 400, 200); expect(d.up(50, 400, 240, MID)).toBeNull();
  });
});
