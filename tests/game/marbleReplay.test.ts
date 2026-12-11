import { describe, expect, it } from 'vitest';
import { hitsBetween, replayAt, replayDuration, type ReplayGeometry, type ReplayTiming } from '../../src/game/marble/replayModel';
import { LANE_CENTRELINE, LANE_HIDDEN_FROM, MARBLE_RADIUS, POCKET_RECTS, POCKET_REST_MARGIN, POCKET_TOP_Y } from '../../src/game/marble/marbleLayout';
import type { Hit } from '../../src/game/marble/marbleSim';

const timing: ReplayTiming = { springMs: 120, laneStartMs: 200, laneRunMs: 600, hitFlashMs: 120, timestepMs: 10, settleMs: 180 };
const geo: ReplayGeometry = { lane: LANE_CENTRELINE, laneHiddenFrom: LANE_HIDDEN_FROM, pocketTopY: POCKET_TOP_Y, pressDip: 20,
  pockets: POCKET_RECTS, pocketRestMargin: POCKET_REST_MARGIN, marbleRadius: MARBLE_RADIUS };
const frames = [{ x: 725, y: 355 }, { x: 600, y: 600 }, { x: 500, y: 1000 }, { x: 500, y: 1150 }];
const hits: Hit[] = [{ frame: 1, kind: 'bumper', id: 1 }, { frame: 2, kind: 'peg', id: 7 }, { frame: 2, kind: 'wall', id: 99 }];
const shot = { frames, hits };
const boardStart = timing.laneStartMs + timing.laneRunMs;

describe('MM-R21 / MM-R22 replay timeline', () => {
  it('MM-R22 press: the spring is compressed for springMs and the marble dips with the knob', () => {
    const f = replayAt(shot, timing, geo, 60);
    expect(f.phase).toBe('press');
    expect(f.springCompressed).toBe(true);
    expect(f.marble).toEqual({ x: LANE_CENTRELINE[0][0], y: LANE_CENTRELINE[0][1] + geo.pressDip });
    const snapped = replayAt(shot, timing, geo, 150);
    expect(snapped.phase).toBe('press');
    expect(snapped.springCompressed).toBe(false);
    expect(snapped.marble).toEqual({ x: LANE_CENTRELINE[0][0], y: LANE_CENTRELINE[0][1] });
  });

  it('MM-R22 lane: the marble rides above the frame, then goes under it on the hidden tail', () => {
    const early = replayAt(shot, timing, geo, timing.laneStartMs + 100);
    expect(early.phase).toBe('lane');
    expect(early.aboveFrame).toBe(true);
    const late = replayAt(shot, timing, geo, boardStart - 1);
    expect(late.phase).toBe('lane');
    expect(late.aboveFrame).toBe(false);
  });

  it('MM-R21 board: follows the simulated frames, drawn above the frame only below the pocket top line', () => {
    const f = replayAt(shot, timing, geo, boardStart + 5);
    expect(f.phase).toBe('board');
    expect(f.marble.x).toBeCloseTo(662.5);
    expect(f.aboveFrame).toBe(false);
    const end = replayAt(shot, timing, geo, replayDuration(shot, timing, geo));
    expect(end.phase).toBe('landed');
    expect(end.marble).toEqual({ x: 500, y: 1150 });
    expect(end.aboveFrame).toBe(true);
  });

  it('MM-R21 flashes a bumper and a peg for hitFlashMs from their hit frame; walls never flash', () => {
    const at = (ms: number) => replayAt(shot, timing, geo, boardStart + ms);
    expect(at(9).litBumpers).toEqual([]);
    expect(at(10).litBumpers).toEqual([1]);
    expect(at(10 + timing.hitFlashMs - 1).litBumpers).toEqual([1]);
    expect(at(10 + timing.hitFlashMs).litBumpers).toEqual([]);
    expect(at(20).litPegs).toEqual([7]);
  });

  it('MM-R21 duration = lane start + lane run + (frames - 1) timesteps; no frames lands at the gate mouth', () => {
    expect(replayDuration(shot, timing, geo)).toBe(boardStart + 30);
    const empty = replayAt({ frames: [], hits: [] }, timing, geo, boardStart);
    expect(empty.phase).toBe('landed');
    expect(empty.marble).toEqual({ x: LANE_CENTRELINE.at(-1)![0], y: LANE_CENTRELINE.at(-1)![1] });
  });

  it('MM-R27 hitsBetween returns peg and bumper hits whose time is in (from, to], never walls', () => {
    expect(hitsBetween(hits, 0, boardStart + 10, timing)).toEqual([hits[0]]);
    expect(hitsBetween(hits, boardStart + 10, boardStart + 20, timing)).toEqual([hits[1]]);
    expect(hitsBetween(hits, boardStart + 20, boardStart + 99, timing)).toEqual([]);
  });
});

describe('MM-R22 lane layout guard', () => {
  it('MM-R22 the hidden-from index lies strictly inside the lane centreline', () => {
    expect(LANE_HIDDEN_FROM > 0 && LANE_HIDDEN_FROM < LANE_CENTRELINE.length - 1).toBe(true);
  });
});

describe('MM-R21 settle into the pocket', () => {
  const landed = { ...shot, landedSlot: 2 };
  const pocket = POCKET_RECTS[2];
  const rest = { x: pocket.x + pocket.w / 2, y: pocket.y + pocket.h - MARBLE_RADIUS - POCKET_REST_MARGIN };
  const simEnd = boardStart + 30;
  it('MM-R21 the settle ends at the pocket rest point and only then is the shot landed', () => {
    const end = replayAt(landed, timing, geo, replayDuration(landed, timing, geo));
    expect(end.phase).toBe('landed');
    expect(end.marble.x).toBeCloseTo(rest.x);
    expect(end.marble.y).toBeCloseTo(rest.y);
  });
  it('MM-R21 the phase stays board and the marble stays drawn above the frame during the settle', () => {
    const mid = replayAt(landed, timing, geo, simEnd + 90);
    expect(mid.phase).toBe('board');
    expect(mid.aboveFrame).toBe(true);
    expect(mid.marble.y).toBeGreaterThan(1150);
    expect(mid.marble.y).toBeLessThan(rest.y);
    expect(replayAt(landed, timing, geo, simEnd + timing.settleMs - 1).phase).toBe('board');
  });
  it('MM-R21 the duration grows by settleMs for a landed slot', () => {
    expect(replayDuration(landed, timing, geo)).toBe(replayDuration(shot, timing, geo) + timing.settleMs);
  });
  it('MM-R21 a null or out-of-range landedSlot does not settle', () => {
    for (const landedSlot of [null, 9, -1]) {
      const s = { ...shot, landedSlot };
      expect(replayDuration(s, timing, geo)).toBe(boardStart + 30);
      expect(replayAt(s, timing, geo, boardStart + 30).marble).toEqual({ x: 500, y: 1150 });
    }
  });
});
