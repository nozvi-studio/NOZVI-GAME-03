import { describe, expect, it } from 'vitest';
import { fingerPose, fingerShown } from '../../src/game/hud/fingerHintModel';
const c = { hintLoopMs: 1000, hintTravelPx: 60 };
describe('D3-R26 Direction A stacked swipe-rail hand hint', () => {
  it('D3-R26 glides symmetrically from -travel/2 to +travel/2 and loops', () => {
    expect(fingerPose(0, c).dx).toBeCloseTo(-30);
    expect(fingerPose(760, c).dx).toBeCloseTo(30);
    expect(fingerPose(1000, c).dx).toBeCloseTo(fingerPose(0, c).dx);
  });
  it('D3-R26 RUN-LOOK-R9 stays opaque during the glide and is gone at the loop ends, so the jump back is not seen', () => {
    expect(fingerPose(0, c)).toEqual({ dx: -30, alpha: 0, press: false, trail: 0 });
    expect(fingerPose(120, c)).toEqual({ dx: -30, alpha: 1, press: true, trail: 0 });
    expect(fingerPose(450, c).press).toBe(true);
    expect(fingerPose(450, c).alpha).toBe(1);
    expect(fingerPose(840, c)).toEqual({ dx: 30, alpha: 1, press: false, trail: 1 });
    expect(fingerPose(980, c).alpha).toBeCloseTo(0);
  });
  it('RUN-LOOK-R9 the trail is the share of the way the hand has covered', () => {
    for (const ms of [200, 300, 450, 700]) expect(fingerPose(ms, c).trail).toBeCloseTo((fingerPose(ms, c).dx + 30) / 60);
    expect(fingerPose(760, c).trail).toBeCloseTo(1);
    expect(fingerPose(990, c).trail).toBe(0);
  });
  it('D3-R26 touch only, with a hint slot, while waiting', () => {
    expect(fingerShown(true, true, true)).toBe(true);
    expect(fingerShown(false, true, true)).toBe(false);
    expect(fingerShown(true, false, true)).toBe(false);   // C3 D-pad mode
    expect(fingerShown(true, true, false)).toBe(false);
  });
});
it('META3-R15 Show Hints off hides the finger hint', () => {
  expect(fingerShown(true, true, true, false)).toBe(false);
  expect(fingerShown(true, true, true)).toBe(true);
});
