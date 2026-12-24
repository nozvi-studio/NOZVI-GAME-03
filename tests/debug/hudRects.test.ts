// MEC-003-R21 DBG-R5 where "+1" and "Key" sit: over the HUD's free corners, the HUD reserving nothing for them.
import { expect, it } from 'vitest';
import { debugRects } from '../../src/debug/hudRects';
import { d3HudLayout, type R } from '../../src/game/hud/d3HudLayout';

const overlap = (a: R, b: R) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const rects = (l: ReturnType<typeof d3HudLayout>): [string, R][] => {
  const out: [string, R][] = [['board', l.board], ['pause', l.pause], ['levelBar', l.levelBar], ['score', l.score],
    ['skillA', l.skills[0]], ['skillB', l.skills[1]], ['energyBar', l.energy.bar]];
  if (l.hintTrack) out.push(['hintTrack', l.hintTrack]);
  if (l.hint) out.push(['hint', l.hint]);
  if (l.dpad) for (const k of ['up', 'left', 'right', 'down'] as const) out.push([k, l.dpad[k]]);
  return out;
};

it('MEC-003-R21 debug "+1" / "Key" on the bottom edge overlap no HUD rect', () => {
  for (const hm of [640, 780]) for (const dpad of [false, true]) {
    const l = d3HudLayout(hm, dpad), d = debugRects(hm);
    for (const b of [d.next, d.key]) for (const [name, r] of rects(l)) expect(overlap(b, r), `${hm} ${dpad} ${name}`).toBe(false);
  }
});
