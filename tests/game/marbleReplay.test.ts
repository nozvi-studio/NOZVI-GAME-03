import { describe, expect, it } from 'vitest';
import { hitContactPoint, hitsBetween, laneRunPosition, planReplay, replayAt, type ReplayGeometry, type ReplayTiming } from '../../src/game/marble/replayModel';
import { GATE_MOUTH, LANE_CENTRELINE, LANE_TAIL_FROM, STAR_SHAPE, MARBLE_RADIUS, POCKET_RECTS, POCKET_REST_MARGIN, POCKET_TOP_Y } from '../../src/game/marble/marbleLayout';
import type { Hit } from '../../src/game/marble/marbleSim';

const timing: ReplayTiming = { springMs: 120, laneStartMs: 200, laneRunMs: 600, hitFlashMs: 120, timestepMs: 10, settleMs: 180 };
const geo: ReplayGeometry = { lane: LANE_CENTRELINE, laneTailFrom: LANE_TAIL_FROM, pocketTopY: POCKET_TOP_Y, pressDip: 20,
  pockets: POCKET_RECTS, pocketRestMargin: POCKET_REST_MARGIN, marbleRadius: MARBLE_RADIUS };
const FIRST_STEP = { x: -125, y: 245 }; // first-frame velocity of the original fixture, so the launch speed (and board start) is unchanged
const frames = [{ x: GATE_MOUTH[0], y: GATE_MOUTH[1] }, { x: GATE_MOUTH[0] + FIRST_STEP.x, y: GATE_MOUTH[1] + FIRST_STEP.y }, { x: 500, y: 1000 }, { x: 500, y: 1150 }];
const hits: Hit[] = [{ frame: 1, kind: 'bumper', id: 1 }, { frame: 2, kind: 'peg', id: 7 }, { frame: 2, kind: 'wall', id: 99 }];
const shot = { frames, hits };
const plan = planReplay(shot, timing, geo);
const boardStart = plan.boardStartMs; // the lane now runs at the launch speed, so the board start depends on the shot
const at = (ms: number) => replayAt(plan, shot, timing, geo, ms);
// A slow launch (1 px/ms along +150 degrees, down-left from the MM-R50 mouth) keeps the lane in the decelerating regime.
const SLOW_ANGLE = (150 * Math.PI) / 180;
const slowFrames = Array.from({ length: 40 }, (_, i) => ({ x: GATE_MOUTH[0] + Math.cos(SLOW_ANGLE) * i * 10, y: GATE_MOUTH[1] + Math.sin(SLOW_ANGLE) * i * 10 + i * i * 0.5 }));
const slowShot = { frames: slowFrames, hits: [] as Hit[] };

describe('MM-R21 / MM-R22 replay timeline', () => {
  it('MM-R22 press: the spring is compressed for springMs and the marble dips with the knob', () => {
    const f = at(60);
    expect(f.phase).toBe('press');
    expect(f.springCompressed).toBe(true);
    expect(f.marble).toEqual({ x: LANE_CENTRELINE[0][0], y: LANE_CENTRELINE[0][1] + geo.pressDip });
    const snapped = at(150);
    expect(snapped.phase).toBe('press');
    expect(snapped.springCompressed).toBe(false);
    expect(snapped.marble).toEqual({ x: LANE_CENTRELINE[0][0], y: LANE_CENTRELINE[0][1] });
  });

  it('MM-R50 lane: the marble rides above the frame the whole way to the mouth (the star layer hides the tail)', () => {
    const slow = planReplay(slowShot, timing, geo);
    const slowAt = (ms: number) => replayAt(slow, slowShot, timing, geo, ms);
    const early = slowAt(timing.laneStartMs + 100);
    expect(early.phase).toBe('lane');
    expect(early.aboveFrame).toBe(true);
    const late = slowAt(slow.boardStartMs - 1);
    expect(late.phase).toBe('lane');
    expect(late.aboveFrame).toBe(true);
    expect(late.visible).toBe(true);
  });

  it('MM-R21 board: follows the simulated frames, drawn above the frame only below the pocket top line', () => {
    const f = at(boardStart + 5);
    expect(f.phase).toBe('board');
    expect(f.marble.x).toBeCloseTo(GATE_MOUTH[0] + FIRST_STEP.x / 2);
    expect(f.aboveFrame).toBe(false);
    const end = at(plan.durationMs);
    expect(end.phase).toBe('landed');
    expect(end.marble).toEqual({ x: 500, y: 1150 });
    expect(end.aboveFrame).toBe(true);
  });

  it('MM-R21 flashes a bumper and a peg for hitFlashMs from their hit frame; walls never flash', () => {
    const hitAt = (ms: number) => at(boardStart + ms);
    expect(hitAt(9).litBumpers).toEqual([]);
    expect(hitAt(10).litBumpers).toEqual([1]);
    expect(hitAt(10 + timing.hitFlashMs - 1).litBumpers).toEqual([1]);
    expect(hitAt(10 + timing.hitFlashMs).litBumpers).toEqual([]);
    expect(hitAt(20).litPegs).toEqual([7]);
  });

  it('MM-R21 duration = lane start + lane run + (frames - 1) timesteps; no frames lands at the gate mouth', () => {
    expect(plan.durationMs).toBe(boardStart + 30);
    const noFrames = { frames: [], hits: [] };
    const emptyPlan = planReplay(noFrames, timing, geo);
    expect(emptyPlan.boardStartMs).toBe(timing.laneStartMs + timing.laneRunMs);
    const empty = replayAt(emptyPlan, noFrames, timing, geo, emptyPlan.boardStartMs);
    expect(empty.phase).toBe('landed');
    expect(empty.marble).toEqual({ x: LANE_CENTRELINE.at(-1)![0], y: LANE_CENTRELINE.at(-1)![1] });
  });

  it('MM-R27 hitsBetween returns peg and bumper hits whose time is in (from, to], never walls', () => {
    expect(hitsBetween(plan, hits, 0, boardStart + 10, timing)).toEqual([hits[0]]);
    expect(hitsBetween(plan, hits, boardStart + 10, boardStart + 20, timing)).toEqual([hits[1]]);
    expect(hitsBetween(plan, hits, boardStart + 20, boardStart + 99, timing)).toEqual([]);
  });
});

describe('MM-R22 lane layout guard', () => {
  it('MM-R50 the tail-from index lies strictly inside the lane centreline', () => {
    expect(LANE_TAIL_FROM > 0 && LANE_TAIL_FROM < LANE_CENTRELINE.length - 1).toBe(true);
  });
});

describe('MM-R21 settle into the pocket', () => {
  const landed = { ...shot, landedSlot: 2 };
  const pocket = POCKET_RECTS[2];
  const rest = { x: pocket.x + pocket.w / 2, y: pocket.y + pocket.h - MARBLE_RADIUS - POCKET_REST_MARGIN };
  const landedPlan = planReplay(landed, timing, geo);
  const landedAt = (ms: number) => replayAt(landedPlan, landed, timing, geo, ms);
  const simEnd = landedPlan.boardStartMs + 30;
  it('MM-R21 the settle ends at the pocket rest point and only then is the shot landed', () => {
    const end = landedAt(landedPlan.durationMs);
    expect(end.phase).toBe('landed');
    expect(end.marble.x).toBeCloseTo(rest.x);
    expect(end.marble.y).toBeCloseTo(rest.y);
  });
  it('MM-R21 the phase stays board and the marble stays drawn above the frame during the settle', () => {
    const mid = landedAt(simEnd + 90);
    expect(mid.phase).toBe('board');
    expect(mid.aboveFrame).toBe(true);
    expect(mid.marble.y).toBeGreaterThan(1150);
    expect(mid.marble.y).toBeLessThan(rest.y);
    expect(landedAt(simEnd + timing.settleMs - 1).phase).toBe('board');
  });
  it('MM-R21 the duration grows by settleMs for a landed slot', () => {
    expect(landedPlan.durationMs).toBe(plan.durationMs + timing.settleMs);
  });
  it('MM-R21 a null or out-of-range landedSlot does not settle', () => {
    for (const landedSlot of [null, 9, -1]) {
      const s = { ...shot, landedSlot };
      const p = planReplay(s, timing, geo);
      expect(p.durationMs).toBe(p.boardStartMs + 30);
      expect(replayAt(p, s, timing, geo, p.boardStartMs + 30).marble).toEqual({ x: 500, y: 1150 });
    }
  });
});

describe('MM-R22 seamless gate exit', () => {
  const slow = planReplay(slowShot, timing, geo);
  const frameSpeed = 1; // px per ms of slowFrames at the start
  it('MM-R50 the tail starts at least two points before the end, so it can be bent', () => {
    expect(LANE_CENTRELINE.length - 2).toBeGreaterThanOrEqual(LANE_TAIL_FROM);
  });
  it('MM-R50 points before laneTailFrom equal the painted LANE_CENTRELINE', () => {
    expect(slow.lane.slice(0, LANE_TAIL_FROM)).toEqual(LANE_CENTRELINE.slice(0, LANE_TAIL_FROM));
    expect(slow.lane.length).toBe(LANE_CENTRELINE.length);
  });
  it('MM-R22 the lane speed over the last 16 ms is within 10% of the board speed over the first 16 ms', () => {
    const lane = (ms: number) => replayAt(slow, slowShot, timing, geo, timing.laneStartMs + ms).marble;
    const a = lane(slow.laneMs - 16), b = lane(slow.laneMs);
    const laneSpeed = Math.hypot(b.x - a.x, b.y - a.y) / 16;
    const c = replayAt(slow, slowShot, timing, geo, slow.boardStartMs).marble, d = replayAt(slow, slowShot, timing, geo, slow.boardStartMs + 16).marble;
    const boardSpeed = Math.hypot(d.x - c.x, d.y - c.y) / 16;
    expect(boardSpeed).toBeGreaterThan(0);
    expect(Math.abs(laneSpeed - boardSpeed) / boardSpeed).toBeLessThan(0.1);
  });
  it('MM-R22 the exit direction of the last lane segment is within 1 degree of the launch angle', () => {
    const n = slow.lane.length;
    const angle = Math.atan2(slow.lane[n - 1][1] - slow.lane[n - 2][1], slow.lane[n - 1][0] - slow.lane[n - 2][0]);
    const launch = Math.atan2(slowFrames[1].y - slowFrames[0].y, slowFrames[1].x - slowFrames[0].x);
    expect(Math.abs(angle - launch) * (180 / Math.PI)).toBeLessThan(1);
  });
  it('MM-R22 vEnd is the launch speed and the lane decelerates linearly over laneRunMs', () => {
    expect(slow.vEnd).toBeCloseTo(Math.hypot(slowFrames[1].x - slowFrames[0].x, slowFrames[1].y - slowFrames[0].y) / timing.timestepMs);
    expect(slow.vEnd).toBeGreaterThan(frameSpeed * 0.9);
    expect(slow.vStart).toBeGreaterThan(slow.vEnd);
    expect(slow.laneMs).toBe(timing.laneRunMs);
    expect(slow.vStart + slow.vEnd).toBeCloseTo((2 * slow.laneLength) / timing.laneRunMs);
    expect(slow.boardStartMs).toBe(timing.laneStartMs + slow.laneMs);
  });
  it('MM-R22 the lane ends exactly at the gate mouth', () => {
    const end = replayAt(slow, slowShot, timing, geo, slow.boardStartMs - 0.001).marble;
    expect(end.x).toBeCloseTo(LANE_CENTRELINE.at(-1)![0], 1);
    expect(end.y).toBeCloseTo(LANE_CENTRELINE.at(-1)![1], 1);
  });
  it('MM-R22 constant-speed fallback when the launch is faster than the lane average (vEnd > 2L/T - vEnd)', () => {
    expect(plan.vEnd).toBeGreaterThan((2 * plan.laneLength) / timing.laneRunMs - plan.vEnd);
    expect(plan.vStart).toBe(plan.vEnd);
    expect(plan.laneMs).toBeCloseTo(plan.laneLength / plan.vEnd);
    expect(plan.laneMs).toBeLessThan(timing.laneRunMs);
  });
  it('MM-R22 fewer than 2 frames falls back to the painted lane and the quadratic ease-out to rest', () => {
    for (const frames of [[], [{ x: GATE_MOUTH[0], y: GATE_MOUTH[1] }]]) {
      const p = planReplay({ frames, hits: [] }, timing, geo);
      expect(p.lane).toEqual(LANE_CENTRELINE);
      expect(p.vEnd).toBe(0);
      expect(p.laneMs).toBe(timing.laneRunMs);
      expect(p.vStart).toBeCloseTo((2 * p.laneLength) / timing.laneRunMs);
      const mid = replayAt(p, { frames, hits: [] }, timing, geo, timing.laneStartMs + timing.laneRunMs / 2).marble;
      const ease = laneRunPosition(LANE_CENTRELINE, timing.laneRunMs / 2, timing.laneRunMs)!;
      expect(mid.x).toBeCloseTo(ease.x);
      expect(mid.y).toBeCloseTo(ease.y);
    }
  });
});

it('MM-R50 the lane marble is never drawn below the frame or hidden before the mouth', () => {
  for (let ms = timing.laneStartMs; ms < plan.boardStartMs; ms += 1) {
    const f = replayAt(plan, shot, timing, geo, ms);
    expect(f.phase).toBe('lane');
    expect(f.aboveFrame).toBe(true);
    expect(f.visible).toBe(true);
  }
});

it('MM-R50 the lane tail passes behind the star and leaves at its left edge, ending at the mouth inside the window', () => {
  const tail = LANE_CENTRELINE.slice(LANE_TAIL_FROM);
  const inStar = (x: number, y: number): boolean => {
    let c = false;
    for (let i = 0, j = STAR_SHAPE.length - 1; i < STAR_SHAPE.length; j = i++) {
      const [ax, ay] = STAR_SHAPE[i], [bx, by] = STAR_SHAPE[j];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c;
    }
    return c;
  };
  expect(tail.slice(2, 6).every(([x, y]) => inStar(x, y))).toBe(true); // behind the star
  expect(LANE_CENTRELINE[LANE_CENTRELINE.length - 1]).toEqual(GATE_MOUTH);
  expect(GATE_MOUTH[0]).toBeLessThan(Math.min(...STAR_SHAPE.map(p => p[0]))); // left of the star
  const [px, py] = LANE_CENTRELINE[LANE_CENTRELINE.length - 2];
  expect(inStar(GATE_MOUTH[0], GATE_MOUTH[1])).toBe(false);
  expect(GATE_MOUTH[1] - py).toBeGreaterThan(0); // drops over the rim into the board
  expect(GATE_MOUTH[0] - px).toBeLessThan(0);
});

describe('MM-R42 hitContactPoint', () => {
  const bodies = { pegs: [[100, 100]] as const, pegRadius: 12, bumpers: [{ center: [300, 300] as const, radius: 56 }] };
  it('MM-R42 is on the body edge, toward the marble', () => {
    const p = hitContactPoint({ frame: 1, kind: 'peg', id: 0 }, [{ x: 0, y: 0 }, { x: 140, y: 100 }], bodies)!;
    expect(p.x).toBeCloseTo(112); expect(p.y).toBeCloseTo(100);
    const b = hitContactPoint({ frame: 0, kind: 'bumper', id: 0 }, [{ x: 300, y: 200 }], bodies)!;
    expect(b.x).toBeCloseTo(300); expect(b.y).toBeCloseTo(244);
  });
  it('MM-R51 a rail hit is on the bar surface of the arc point nearest the marble', () => {
    const rail = { center: [500, 700] as const, radius: 100, startDeg: -126, endDeg: -54, thickness: 28 };
    const b = { ...bodies, rails: [rail] };
    // Marble straight above the apex: contact at the top surface of the bar (centreline y = 600, half thickness 14).
    const top = hitContactPoint({ frame: 0, kind: 'rail', id: 0 }, [{ x: 500, y: 560 }], b)!;
    expect(top.x).toBeCloseTo(500); expect(top.y).toBeCloseTo(600 - 14);
    // Marble far to the right of the arc clamps to the end point at -54 degrees.
    const end = hitContactPoint({ frame: 0, kind: 'rail', id: 0 }, [{ x: 900, y: 700 + 100 * Math.sin(-54 * Math.PI / 180) }], b)!;
    expect(end.x).toBeGreaterThan(500 + 100 * Math.cos(54 * Math.PI / 180));
    expect(hitContactPoint({ frame: 0, kind: 'rail', id: 3 }, [{ x: 0, y: 0 }], b)).toBeNull();
    expect(hitContactPoint({ frame: 0, kind: 'rail', id: 0 }, [{ x: 0, y: 0 }], bodies)).toBeNull();
  });
  it('MM-R51 / MM-R42 a rail spark sits on the DRAWN outer edge (physics face minus the contact margin)', () => {
    const rail = { center: [500, 700] as const, radius: 100, startDeg: -126, endDeg: -54, thickness: 28 };
    const b = { ...bodies, rails: [rail], railContactMarginPx: 4 };
    const top = hitContactPoint({ frame: 0, kind: 'rail', id: 0 }, [{ x: 500, y: 560 }], b)!;
    expect(top.x).toBeCloseTo(500); expect(top.y).toBeCloseTo(600 - 14 + 4);
  });
  it('MM-R51 hitsBetween keeps rail hits and still drops walls', () => {
    const railHits: Hit[] = [{ frame: 1, kind: 'rail', id: 0 }, { frame: 1, kind: 'wall', id: 99 }];
    expect(hitsBetween(plan, railHits, 0, boardStart + 10, timing)).toEqual([railHits[0]]);
  });
  it('MM-R42 walls, unknown ids and missing frames give null', () => {
    expect(hitContactPoint({ frame: 0, kind: 'wall', id: 0 }, [{ x: 0, y: 0 }], bodies)).toBeNull();
    expect(hitContactPoint({ frame: 0, kind: 'peg', id: 9 }, [{ x: 0, y: 0 }], bodies)).toBeNull();
    expect(hitContactPoint({ frame: 5, kind: 'peg', id: 0 }, [{ x: 0, y: 0 }], bodies)).toBeNull();
  });
});
