import { expect, it } from 'vitest';
import { currentPalette, LIGHT } from '../../src/game/render/palette';
it('D3-R3 the palette is always light', () => {
  expect(currentPalette()).toBe(LIGHT);
});
