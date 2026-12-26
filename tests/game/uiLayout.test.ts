import { expect, it } from 'vitest';
import { UI_SCALE, ui } from '../../src/game/ui/layout';
it('P3-0-R2 ui() maps 390 mockup px to the 540 game width', () => {
  expect(UI_SCALE).toBeCloseTo(540 / 390);
  expect(ui(390)).toBeCloseTo(540);
  expect(ui(16)).toBeCloseTo(22.15, 2);
});
