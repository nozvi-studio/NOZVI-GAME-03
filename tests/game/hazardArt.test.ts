import { describe, expect, it } from 'vitest';
import { boxed, drawFence, drawHazards, drawRock, drawTerrains, drawWarn } from '../../src/game/render/hazards';
import { boardLook } from '../../src/game/render/biomePalette';
import { loadBalance } from '../support/balance';
import { gfx } from '../support/gfx';
import { createSim, type SimSnapshot } from '../../src/core';
import { ROCK } from '../../src/game/render/boardParts';
import { drawMango } from '../../src/game/render/mango';
import { drawSkillObjects } from '../../src/game/render/skills';
import { LIGHT } from '../../src/game/render/palette';
import { TEL } from '../support/telegraph';
import { telegraphPulse } from '../../src/game/render/telegraph';

const b = loadBalance();
const rockHazard = (state: 'warn' | 'solid' | 'crumble', cells = [{ x: 3, y: 4, on: true, ageMs: 400 }]): SimSnapshot['hazards'] =>
  [{ type: 'rock', state, t: 100, warnMs: 1500, lifeMs: 10000, cells }];

it('P3b1-R4 pebble < rock < boulder (first ellipse is the drop shadow, width = body width)', () => {
  const widths = (['pebble', 'rock', 'boulder'] as const).map(kind => {
    const p = gfx(); drawRock(p.g, { x: 50, y: 50 }, 30, boardLook(1), 1, kind);
    return p.calls.find(c => c[0] === 'fillEllipse')![3] as number;
  });
  expect(widths[0]!).toBeLessThan(widths[1]!); expect(widths[1]!).toBeLessThan(widths[2]!);
});

it('P3b1-R4 a rock has an outline ring in the board edge colour and a highlight; crumble adds crack and debris', () => {
  const look = boardLook(2), solid = gfx(), crumbling = gfx();
  drawRock(solid.g, { x: 50, y: 50 }, 30, look, 1, 'rock', false);
  drawRock(crumbling.g, { x: 50, y: 50 }, 30, look, 1, 'rock', true);
  expect(solid.calls.some(c => c[0] === 'fillStyle' && c[1] === look.outline.rock)).toBe(true);
  expect(solid.count('rotateCanvas')).toBe(1);
  expect(solid.count('lineBetween')).toBe(0);
  expect(crumbling.count('lineBetween')).toBe(4);               // crack polyline M11 2 L8.5 7.5 12 10.5 9 14.5 11 19
  expect(crumbling.count('fillRoundedRect')).toBe(4);           // two debris chips, edge + fill each
});

it('P3b1-R5 hazard warning keeps ring + dashes + "!" shape, blinking or reduced', () => {
  for (const reduced of [false, true]) for (const ms of [0, 90, 400]) {
    const p = gfx();
    drawWarn(p.g, { x: 2, y: 3 }, 30, ms, 1000, boardLook(3), 'hazard', false, reduced, TEL.cfg);
    expect(p.count('strokeRoundedRect')).toBe(1);                // constant outline ring
    expect(p.count('lineBetween')).toBeGreaterThan(8);           // dashed border
    expect(p.count('fillCircle')).toBe(1);                       // dot of the "!"
    expect(p.calls.some(c => c[0] === 'fillRoundedRect')).toBe(true);
  }
});

it('P3b1-R5 rising-ground warning draws the chevron shape, not just a tint', () => {
  const p = gfx();
  drawWarn(p.g, { x: 2, y: 3 }, 30, 0, 1000, boardLook(3), 'rise', false, true, TEL.cfg);
  expect(p.count('strokeRoundedRect')).toBe(1);
  expect(p.count('fillCircle')).toBe(0);
  const chevron = p.calls.filter(c => c[0] === 'lineStyle').at(-1)!;
  expect(chevron[1]).toBeCloseTo(30 * 0.13);
});

it('P3b1-R5 MOT-4 reduced motion never blinks: fill alpha only ramps up with progress, motion mode oscillates', () => {
  const alphas = (reduced: boolean): number[] => Array.from({ length: 21 }, (_, i) => i * 50).map(ms => {
    const p = gfx(); drawWarn(p.g, { x: 0, y: 0 }, 30, ms, 1000, boardLook(1), 'hazard', false, reduced, TEL.cfg);
    return p.calls.filter(c => c[0] === 'fillStyle')[0]![2] as number;
  });
  const steps = (a: number[]): number[] => a.slice(1).map((v, i) => v - a[i]!);
  expect(steps(alphas(true)).every(d => d >= -1e-9)).toBe(true);
  expect(steps(alphas(false)).some(d => d < -1e-9)).toBe(true);
});

it('P3b1-R5 a warning rock also previews the rock faintly; a solid rock does not draw a ring', () => {
  const warn = gfx(), solid = gfx(), look = boardLook(1);
  drawHazards(warn.g, rockHazard('warn', [{ x: 3, y: 4, on: false, ageMs: 0 }]), 30, look, b, false, TEL);
  drawHazards(solid.g, rockHazard('solid'), 30, look, b, false, TEL);
  expect(warn.count('strokeRoundedRect')).toBe(1);
  expect(warn.count('fillEllipse')).toBeGreaterThan(0);          // faint rock preview
  expect(solid.count('strokeRoundedRect')).toBe(0);
  expect(solid.count('rotateCanvas')).toBe(1);
});

it('ANIM-HAZ-RIG-R1 rigged rock/fence draw nothing procedural: the rig warn clip replaces the MOT-4 telegraph (owner 2026-11-30)', () => {
  const warn = gfx(), solid = gfx(), fence = gfx(), look = boardLook(1);
  drawHazards(warn.g, rockHazard('warn', [{ x: 3, y: 4, on: false, ageMs: 0 }]), 30, look, b, false, TEL, true);
  drawHazards(solid.g, rockHazard('solid'), 30, look, b, false, TEL, true);
  drawHazards(fence.g, fenceHazard([{ x: 1, y: 1 }, { x: 2, y: 1 }]), 30, look, b, false, TEL, true);
  expect(warn.calls).toHaveLength(0);
  expect(solid.calls).toHaveLength(0);
  expect(fence.calls).toHaveLength(0);
});

const fenceHazard = (cells: { x: number; y: number }[]): SimSnapshot['hazards'] =>
  [{ type: 'fence', state: 'solid', t: 100, warnMs: 2000, lifeMs: 10000, cells: cells.map(c => ({ ...c, on: true, ageMs: 400 })) }];

it('P3b1-R6 a lone fence cell is one post; two horizontally joined cells add two rails; rails are drawn before posts', () => {
  const look = boardLook(2);
  const one = gfx(); drawHazards(one.g, fenceHazard([{ x: 1, y: 1 }]), 30, look, b, false, TEL);
  expect(one.count('fillRoundedRect')).toBe(2);                              // post: edge + fill
  const two = gfx(); drawHazards(two.g, fenceHazard([{ x: 1, y: 1 }, { x: 2, y: 1 }]), 30, look, b, false, TEL);
  expect(two.count('fillRoundedRect')).toBe(8);                              // 2 rail boxes + 2 posts, each edge + fill
  const rects = two.calls.filter(c => c[0] === 'fillRoundedRect');
  const first = rects[0]!, last = rects.at(-1)!;
  expect(first[3]).toBeCloseTo(30);                                          // first box is a full-length rail (w = cell)
  expect(last[3]).toBeCloseTo(30 * 0.4 - 2 * 30 * 0.076);                    // last box is a post fill
});

it('D3-R4 B1 fences use the biome rock outline across all dark-rich Mystic biomes', () => {
  const a = gfx(), z = gfx();
  drawHazards(a.g, fenceHazard([{ x: 1, y: 1 }]), 30, boardLook(2), b, false, TEL);
  drawHazards(z.g, fenceHazard([{ x: 1, y: 1 }]), 30, boardLook(6), b, false, TEL);
  expect(a.calls.find(c => c[0] === 'fillStyle')![1]).toBe(boardLook(2).woodEdge);
  expect(z.calls.find(c => c[0] === 'fillStyle')![1]).toBe(boardLook(6).woodEdge);
  expect(boardLook(2).woodEdge).toBe(boardLook(2).outline.rock);
});

it('P3b1-R6 a maze hazard draws glow, edge and fill passes over every bar', () => {
  const p = gfx();
  drawHazards(p.g, [{ type: 'maze', state: 'solid', t: 100, warnMs: 2600, lifeMs: 10000,
    cells: [{ x: 1, y: 1, on: true, ageMs: 400 }, { x: 2, y: 1, on: true, ageMs: 400 }] }], 30, boardLook(6), b, false, TEL);
  expect(p.count('fillRoundedRect')).toBe(3 * 3);                            // 2 bars + 1 connector, x (glow, edge, fill)
});

it('P3b1-R6 rising ground: warn tile has ring + chevron, up tile is a two-face stone with a look edge', () => {
  const look = boardLook(3);
  const mk = (vis: 'down' | 'warn' | 'up'): SimSnapshot['terrains'] => [{ t: 5000, lifeMs: 20000, cells: [{ x: 2, y: 2, vis, delay: 0 }] }];
  const warn = gfx(); drawTerrains(warn.g, mk('warn'), 30, look, b, false, TEL);
  expect(warn.count('strokeRoundedRect')).toBe(1);
  const up = gfx(); drawTerrains(up.g, mk('up'), 30, look, b, false, TEL);
  expect(up.calls.some(c => c[0] === 'fillStyle' && c[1] === look.edge)).toBe(true);
  expect(up.count('fillRoundedRect')).toBe(1 + 2 * 2);                       // zone mark + (front, top) x (edge, fill)
});

describe('P3b1-R4 crumble alpha is applied exactly once', () => {
  const look = boardLook(2);
  const ringAlpha = (calls: ReturnType<typeof gfx>['calls']) => calls.find(c => c[0] === 'fillStyle' && c[1] === look.edge && c[2] !== ROCK.dropAlpha * ROCK.crumbleAlpha)![2];
  it('drawRock(alpha=1, crumble) fills at ROCK.crumbleAlpha', () => {
    const p = gfx(); drawRock(p.g, { x: 50, y: 50 }, 30, look, 1, 'rock', true);
    expect(ringAlpha(p.calls)).toBeCloseTo(ROCK.crumbleAlpha);
  });
  const snap = () => createSim(b, 1).snapshot();
  it('a crumbling snip wall rock is drawn at ROCK.crumbleAlpha, its stripe keeps 0.45', () => {
    const p = gfx(), s = { ...snap(), snipWall: [{ x: 2, y: 2, state: 'crumble' }] } as unknown as SimSnapshot;
    drawSkillObjects(p.g, s, 30, LIGHT, look, b, 0);
    expect(ringAlpha(p.calls)).toBeCloseTo(ROCK.crumbleAlpha);
    expect(p.calls.some(c => c[0] === 'fillStyle' && c[2] === 0.45)).toBe(true);
  });
  it('a crumbling rotten rock is drawn at ROCK.crumbleAlpha', () => {
    const p = gfx(), s = { ...snap(), mango: null, rottenRocks: [{ x: 2, y: 2, state: 'crumble' }] } as unknown as SimSnapshot;
    drawMango(p.g, s, 30, LIGHT, look, 0, true, 1);
    expect(ringAlpha(p.calls)).toBeCloseTo(ROCK.crumbleAlpha);
  });
});

it('MOT-4-R2 the warn symbol (ring, dashes and the "!" bar+dot) is drawn at the dimmest pulse frame', () => {
  const dim = (() => { for (let ms = 0; ms < 1000; ms++) if (telegraphPulse(1000 - ms, 1000, TEL.cfg).alpha < TEL.cfg.telegraphAlphaMin + 0.02) return ms; return 0; })();
  const p = gfx(); drawWarn(p.g, { x: 2, y: 3 }, 30, dim, 1000, boardLook(1), 'hazard', false, false, TEL.cfg);
  expect(p.count('strokeRoundedRect')).toBe(1); expect(p.count('lineBetween')).toBeGreaterThan(0);
  expect(p.count('fillCircle')).toBe(1);   // the "!" dot
});
it('MOT-4-R6 in the last telegraphUrgentMs the dash colour is the hard warn colour at alpha 1', () => {
  const p = gfx(); drawWarn(p.g, { x: 0, y: 0 }, 30, 1000 - TEL.cfg.telegraphUrgentMs, 1000, boardLook(1), 'hazard', false, false, TEL.cfg);
  const dash = p.calls.find(c => c[0] === 'lineStyle' && c[2] === boardLook(1).outline.warn && c[3] === 1);
  expect(dash).toBeTruthy();
});
it('D3-R12 warn tile dashes use the warn outline colour', () => {
  const look = boardLook(2), p = gfx(); drawWarn(p.g, { x: 0, y: 0 }, 30, 100, 1000, look, 'hazard', false, true, TEL.cfg);
  expect(p.calls.filter(c => c[0] === 'lineStyle' && c[2] === look.outline.warn).length).toBeGreaterThanOrEqual(2);   // ring + dashes
});
it('MOT-4-R5 a live rock is enlarged by the hit beat scale and returns to size at 1', () => {
  const look = boardLook(1), live = rockHazard('solid');
  const sized = (k: number) => { const q = gfx(); drawHazards(q.g, live, 30, look, b, false, { ...TEL, beat: () => k }); return q.calls.find(c => c[0] === 'fillEllipse')!; };
  expect(sized(1.12)[3] as number).toBeGreaterThan(sized(1)[3] as number);
});

// MEC-019 lag fix: Phaser does not clamp a rounded-rect radius; a radius above half the side self-intersects the path and earcut stalls for seconds.
describe('P3b1-R4 rounded boxes stay valid at any crumble scale', () => {
  const valid = (calls: readonly (readonly unknown[])[]): void => {
    const rects = calls.filter(c => c[0] === 'fillRoundedRect');
    expect(rects.length).toBeGreaterThan(0);
    for (const c of rects) {
      const [w, h, r] = [c[3] as number, c[4] as number, c[5] as number];
      expect(w).toBeGreaterThan(0); expect(h).toBeGreaterThan(0);
      expect(r).toBeLessThanOrEqual(Math.min(w, h) / 2 + 1e-9);
    }
  };
  it('crumbling fence posts (k 1 .. 0.15) never get a radius above half their size', () => {
    for (const k of [1, 0.6, 0.4, 0.2, 0.15]) {
      const p = gfx();
      drawFence(p.g, [{ x: 3, y: 4, k }, { x: 4, y: 4, k }, { x: 4, y: 5, k }], 30, boardLook(2), k);
      valid(p.calls);
    }
  });
  it('boxed() clamps the radius and skips a box with no area', () => {
    const p = gfx(); boxed(p.g, 0, 0, 1.8, 3.1, 4.4, 1, 2, 1, 1); valid(p.calls);
    const q = gfx(); boxed(q.g, 0, 0, 0, 5, 2, 1, 2, 1, 1); expect(q.count('fillRoundedRect')).toBe(0);
  });
  it('MEC-004 a hedge never gets a radius above half its size while it rises, stands and crumbles', () => {
    const b = loadBalance(), at = (state: 'solid' | 'crumble', t: number, ageMs: number): SimSnapshot['hazards'] =>
      [{ type: 'maze', state, t, warnMs: 2600, lifeMs: 11350, cells: [7, 8, 9].map(x => ({ x, y: 3, on: state === 'solid', ageMs })) }];
    for (const cell of [18, 20, 31, 60]) {
      for (let t = 0; t <= b.hazard.crumbleMs; t += 10) { const p = gfx(); drawHazards(p.g, at('crumble', t, 0), cell, boardLook(6), b, false, TEL); valid(p.calls); }
      for (let age = 0; age <= 300; age += 10) { const p = gfx(); drawHazards(p.g, at('solid', age, age), cell, boardLook(6), b, false, TEL); valid(p.calls); }
    }
  });
  it('crumbling rock debris chips stay valid at a small rock size', () => {
    const p = gfx(); drawRock(p.g, { x: 50, y: 50 }, 30 * 0.15, boardLook(1), 0.15, 'rock', true); valid(p.calls);
  });
});
