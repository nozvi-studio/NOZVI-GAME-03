import { describe, expect, it } from 'vitest';
import { setHeight } from '../../src/game/layout';
import { d3Height, d3m } from '../../src/game/ui/layout';

describe('D3 mock px scale', () => {
  it('D3-R7 d3Height is 640 at canvas 960 and 780 at 1170', () => {
    try {
      setHeight(960); expect(d3Height()).toBeCloseTo(640);
      setHeight(1170); expect(d3Height()).toBeCloseTo(780);
    } finally { setHeight(960); }
  });
  it('D3-R11 d3m maps 360 to the 390 mock width', () => { expect(d3m(360)).toBeCloseTo(390); });
});
