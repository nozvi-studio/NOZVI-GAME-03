import { describe, expect, it } from 'vitest';
import { d3HudLayout, debugRects, hintPlacement, type R } from '../../src/game/hud/d3HudLayout';

function intersects(a: R, b: R): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

describe('D4-P5-R2 HUD-TOP-R12 Direction A stacked swipe-rail placement never overlaps text, board, skills, or debug buttons', () => {
  for (const hm of [640, 700, 780]) {
    it(`D4-P5-R2 track sits strictly above hint text and clears all obstacles at 360x${hm}`, () => {
      const l = d3HudLayout(hm, false);
      const res = hintPlacement(l)!;
      expect(res).not.toBeNull();
      expect(res.track.y + res.track.h).toBeLessThan(l.hint!.y);
      const dbg = debugRects(hm);
      const obstacles: R[] = [l.board, l.skills[0], l.skills[1], l.hint!, dbg.next, dbg.key];
      for (const o of obstacles) {
        expect(intersects(res.track, o), `hm=${hm}`).toBe(false);
      }
    });
  }

  it('D4-P5-R2 hintPlacement is null in D-pad mode', () => {
    const l = d3HudLayout(640, true);
    expect(hintPlacement(l)).toBeNull();
  });
});
