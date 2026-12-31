import { expect, it } from 'vitest';
import { boardRect, d3HudLayout, type R } from '../../src/game/hud/d3HudLayout';

const HM = [640, 700, 780, 800, 880];
const overlap = (a: R, b: R) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const rects = (l: ReturnType<typeof d3HudLayout>): [string, R][] => {
  const out: [string, R][] = [['board', l.board], ['pause', l.pause], ['levelBar', l.levelBar], ['score', l.score],
    ['skillA', l.skills[0]], ['skillB', l.skills[1]], ['energyBar', l.energy.bar]];
  if (l.hintTrack) out.push(['hintTrack', l.hintTrack]);
  if (l.hint) out.push(['hint', l.hint]);
  if (l.dpad) for (const k of ['up', 'left', 'right', 'down'] as const) out.push([k, l.dpad[k]]);
  return out;
};

it('HUD-TOP-R1 RUN-LOOK-R10 top row: pause 52, level badge + bar 187 wide, star + score 95 wide at the right edge', () => {
  const l = d3HudLayout(640, false);
  expect(l.pause).toEqual({ x: 10, y: 4, w: 52, h: 52 });
  expect(l.levelBar).toEqual({ x: 65, y: 5, w: 187, h: 50 });
  expect(l.score).toEqual({ x: 259, y: 12, w: 95, h: 38 });
});
it.each([[640, 64], [780, 92]])('HUD-SKILL-R1 RUN-LOOK-R10 skill row at %i: 64x62 sockets, the rail between them, the energy badge in the centre', (hm, y) => {
  const l = d3HudLayout(hm, false);
  expect(l.skillRow).toEqual({ x: 4, y, w: 352, h: 62 });
  expect(l.skills).toEqual([{ x: 4, y, w: 64, h: 62 }, { x: 292, y, w: 64, h: 62 }]);
  expect(l.energy.bar).toEqual({ x: 68, y: y + 15.5, w: 224, h: 29 });
  expect(l.energy.chip).toEqual({ x: 132, y: y + 15, w: 96, h: 33 });
});
it('RUN-LOOK-R10 the smallest canvas keeps 162 px under the board for the D-pad', () => {
  const b = boardRect(640);
  expect(640 - (b.y + b.size)).toBeGreaterThanOrEqual(162);
});
it('HUD-TOP-R13 board is 340x340 under the skill row at 640 and 780, D-pad on and off', () => {
  expect(boardRect(640)).toEqual({ x: 10, y: 134, size: 340 });
  expect(boardRect(780)).toEqual({ x: 10, y: 168, size: 340 });
  for (const hm of HM) for (const dpad of [false, true]) expect(d3HudLayout(hm, dpad).board.w).toBe(340);
});
it('HUD-SKILL-R8 on taller canvases the whole group moves down (top offset 0 at 640, 22 at 780) and gets 12 px more air', () => {
  expect(d3HudLayout(640, false).pause.y).toBe(4);
  expect(d3HudLayout(780, false).pause.y).toBe(26);
  expect(d3HudLayout(780, false).board.y - d3HudLayout(640, false).board.y).toBe(34);
});
it('HUD-SKILL-R4 play area spans the full width from the board top to the canvas bottom', () => {
  for (const hm of HM) { const l = d3HudLayout(hm, false); expect(l.playArea).toEqual({ x: 0, y: l.board.y, w: 360, h: hm - l.board.y }); }
});
it('HUD-TOP-R12 steer hint stacks the swipe track strictly above the hint text under the board; D-pad mode hides both', () => {
  const l = d3HudLayout(640, false);
  expect(l.hintTrack).not.toBeNull();
  expect(l.hint).not.toBeNull();
  expect(l.hintTrack!.y).toBeGreaterThanOrEqual(l.board.y + 340 + 8);
  expect(l.hintTrack!.y + l.hintTrack!.h + 8).toBe(l.hint!.y);
  expect(l.hintTrack!.w).toBe(142);
  expect(l.hintTrack!.h).toBe(78);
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
it('ONB-R10 without a pause button the level bar stands in the middle between the edge and the score; nothing else moves', () => {
  for (const hm of HM) for (const dpad of [false, true]) {
    const l = d3HudLayout(hm, dpad), alone = d3HudLayout(hm, dpad, false);
    expect(alone.levelBar).toEqual({ ...l.levelBar, x: 38 });
    expect(alone.levelBar.x + alone.levelBar.w).toBeLessThan(alone.score.x);
    expect({ ...alone, levelBar: l.levelBar }).toEqual(l);
  }
});
