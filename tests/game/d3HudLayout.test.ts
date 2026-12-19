import { expect, it } from 'vitest';
import { boardRect, bottomPad, d3HudLayout, debugRects, type R } from '../../src/game/hud/d3HudLayout';
import { safeArea } from '../../src/game/ui/safeArea';

const HM = [640, 700, 780, 800];
const overlap = (a: R, b: R) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const rects = (l: ReturnType<typeof d3HudLayout>): [string, R][] => {
  const out: [string, R][] = [['board', l.board], ['pause', l.pause], ['levelBar', l.levelBar], ['score', l.score],
    ['skillA', l.skills[0]], ['skillB', l.skills[1]], ['energyBar', l.energy.bar]];
  if (l.hintTrack) out.push(['hintTrack', l.hintTrack]);
  if (l.hint) out.push(['hint', l.hint]);
  if (l.dpad) for (const k of ['up', 'left', 'right', 'down'] as const) out.push([k, l.dpad[k]]);
  return out;
};

it('HUD-TOP-R1 top row: pause 48 at x12, level bar 190x40 from x68, fixed score pill 82 wide at the right edge', () => {
  const l = d3HudLayout(640, false);
  expect(l.pause).toEqual({ x: 12, y: 12, w: 48, h: 48 });
  expect(l.levelBar).toEqual({ x: 68, y: 14, w: 190, h: 40 });
  expect(l.score).toEqual({ x: 266, y: 14, w: 82, h: 40 });
});
it('HUD-SKILL-R1 skill row: Direction A 58x48 pods at the board edges, 20px conduit bar between them, 62x30 centre medallion', () => {
  const l = d3HudLayout(640, false);
  expect(l.skillRow).toEqual({ x: 10, y: 68, w: 340, h: 48 });
  expect(l.skills[0]).toEqual({ x: 10, y: 68, w: 58, h: 48 });
  expect(l.skills[1]).toEqual({ x: 292, y: 68, w: 58, h: 48 });
  expect(l.energy.bar).toEqual({ x: 68, y: 82, w: 224, h: 20 });
  expect(l.energy.chip).toEqual({ x: 149, y: 77, w: 62, h: 30 });
});
it('HUD-TOP-R13 board is 340x340 under the skill row at 640 and 780, D-pad on and off', () => {
  expect(boardRect(640)).toEqual({ x: 10, y: 124, size: 340 });
  expect(boardRect(780)).toEqual({ x: 10, y: 124 + Math.round(safeArea(780).runTop), size: 340 });
  for (const hm of HM) for (const dpad of [false, true]) expect(d3HudLayout(hm, dpad).board.w).toBe(340);
});
it('SAFE-R2 (amends HUD-SKILL-R8) on taller canvases the whole group moves down by safeArea().runTop; 0 at 640', () => {
  expect(d3HudLayout(640, false).pause.y).toBe(12);
  expect(d3HudLayout(735, false).pause.y).toBe(12 + 62); // Redmi 12, approved mockup 2026-12-19
  for (const hm of HM) expect(d3HudLayout(hm, false).board.y - d3HudLayout(640, false).board.y).toBe(Math.round(safeArea(hm).runTop));
});
it('SAFE-R3 the bottom pad grows on tall canvases; debug pills sit above it', () => {
  expect(bottomPad(640)).toBe(12);
  expect(bottomPad(735)).toBe(28);
  for (const hm of HM) { const d = debugRects(hm); expect(d.next.y + d.next.h).toBeLessThanOrEqual(hm - 4 - (bottomPad(hm) - 12)); }
});
it('HUD-SKILL-R4 play area spans the full width from the board top to the canvas bottom', () => {
  for (const hm of HM) { const l = d3HudLayout(hm, false); expect(l.playArea).toEqual({ x: 0, y: l.board.y, w: 360, h: hm - l.board.y }); }
});
it('HUD-TOP-R12 steer hint stacks the swipe track strictly above the hint text under the board; D-pad mode hides both', () => {
  const l = d3HudLayout(640, false);
  expect(l.hintTrack).not.toBeNull();
  expect(l.hint).not.toBeNull();
  expect(l.hintTrack!.y).toBeGreaterThanOrEqual(l.board.y + 340 + 8);
  expect(l.hintTrack!.y + l.hintTrack!.h + 10).toBe(l.hint!.y);
  expect(l.hintTrack!.w).toBe(148);
  expect(l.hintTrack!.h).toBe(36);
  const d = d3HudLayout(640, true);
  expect(d.hint).toBeNull();
  expect(d.hintTrack).toBeNull();
  const k = d.dpad!.up.w; // DPAD-R1/R2: centred cross, keys sized by the free space, inside the bottom pad
  expect(d.dpad!.up.x + k / 2).toBe(180); expect(180 - (d.dpad!.left.x + k / 2)).toBeCloseTo(d.dpad!.right.x + k / 2 - 180);
  expect(d.dpad!.down.y + k).toBeLessThanOrEqual(640 - 12);
});
it('HUD-TOP-R13 every rect is inside the canvas and nothing overlaps, D-pad on and off', () => {
  for (const hm of HM) for (const dpad of [false, true]) {
    const rs = rects(d3HudLayout(hm, dpad));
    for (const [k, r] of rs) { expect(r.x, k).toBeGreaterThanOrEqual(0); expect(r.x + r.w, k).toBeLessThanOrEqual(360); expect(r.y, k).toBeGreaterThanOrEqual(0); expect(r.y + r.h, `${hm} ${dpad} ${k}`).toBeLessThanOrEqual(hm); }
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) expect(overlap(rs[i]![1], rs[j]![1]), `${hm} ${dpad} ${rs[i]![0]}/${rs[j]![0]}`).toBe(false);
  }
});
it('D3-R8 tap targets (pause, skill tiles, D-pad keys) are at least 48 px', () => {
  for (const hm of HM) for (const dpad of [false, true]) {
    const l = d3HudLayout(hm, dpad);
    for (const r of [l.pause, l.skills[0], l.skills[1], ...(l.dpad ? [l.dpad.up, l.dpad.left, l.dpad.right, l.dpad.down] : [])]) { expect(r.w).toBeGreaterThanOrEqual(48); expect(r.h).toBeGreaterThanOrEqual(48); }
  }
});
it('MEC-003-R21 debug "+1" / "Key" on the bottom edge overlap no HUD rect', () => {
  for (const hm of [640, 780]) for (const dpad of [false, true]) {
    const l = d3HudLayout(hm, dpad), d = debugRects(hm);
    for (const b of [d.next, d.key]) for (const [name, r] of rects(l)) expect(overlap(b, r), `${hm} ${dpad} ${name}`).toBe(false);
  }
});
