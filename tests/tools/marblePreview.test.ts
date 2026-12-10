import { describe, expect, it } from 'vitest';
import { frameAtTime, laneRunPosition, recentBumperHits } from '../../tools/marble-preview/model';
import { MARBLE_LAYOUT } from '../../src/game/marble/marbleLayout';

describe('MEC-010 marble preview replay model', () => {
  it('MEC-010 rides the measured lane by distance with ease-out and clamps its endpoints', () => {
    const path = [[0, 0], [0, 30], [70, 30]] as const;
    expect(laneRunPosition(path, -1, 600)).toEqual({ x: 0, y: 0 });
    expect(laneRunPosition(path, 300, 600)).toEqual({ x: 45, y: 30 });
    expect(laneRunPosition(path, 600, 600)).toEqual({ x: 70, y: 30 });
    expect(laneRunPosition(path, 900, 600)).toEqual({ x: 70, y: 30 });
    expect(laneRunPosition([[3, 4]], 100, 600)).toEqual({ x: 3, y: 4 });
    expect(laneRunPosition([], 100, 600)).toBeNull();
    expect(laneRunPosition(MARBLE_LAYOUT.lane, 600, 600)).toEqual({
      x: MARBLE_LAYOUT.launch.mouth[0], y: MARBLE_LAYOUT.launch.mouth[1],
    });
  });

  it('MEC-010 interpolates replay frames and holds the landed frame without overrunning', () => {
    const frames = [{ x: 10, y: 20 }, { x: 30, y: 60 }, { x: 50, y: 80 }];
    expect(frameAtTime(frames, -10, 20)).toEqual({ index: 0, position: frames[0], done: false });
    expect(frameAtTime(frames, 10, 20)).toEqual({ index: 0, position: { x: 20, y: 40 }, done: false });
    expect(frameAtTime(frames, 40, 20)).toEqual({ index: 2, position: frames[2], done: true });
    expect(frameAtTime(frames, 900, 20)).toEqual({ index: 2, position: frames[2], done: true });
    expect(frameAtTime([], 0, 20)).toBeNull();
  });

  it('MEC-010 flashes only bumper events in the last 120 ms of replay time', () => {
    const hits = [
      { frame: 1, kind: 'bumper' as const, id: 4 },
      { frame: 2, kind: 'peg' as const, id: 5 },
      { frame: 9, kind: 'bumper' as const, id: 6 },
    ];
    expect(recentBumperHits(hits, 30, 20, 120)).toEqual([hits[0]]);
    expect(recentBumperHits(hits, 141, 20, 120)).toEqual([]);
    expect(recentBumperHits(hits, 180, 20, 120)).toEqual([hits[2]]);
  });
});
