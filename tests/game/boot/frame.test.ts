import { describe, expect, it } from 'vitest';
import { frameWidth } from '../../../src/game/boot/frame';
import { viewHeight } from '../../../src/game/viewHeight';
import { bootScale } from '../../../src/boot';

describe('FRAME portrait column on desktop', () => {
  it('FRAME-R1 portrait phone keeps the full width', () => {
    // viewHeight rounds the canvas height, so the FIT column can be a fraction of a pixel narrower.
    expect(Math.abs(frameWidth(390, 844) - 390)).toBeLessThan(1);
    expect(frameWidth(360, 640)).toBe(360);
  });

  it('FRAME-R1 landscape laptop gets the canvas column', () => {
    expect(frameWidth(1440, 900)).toBeCloseTo(900 * 540 / 960);
    expect(frameWidth(2560, 600)).toBeCloseTo(600 * 540 / 960);
    expect(frameWidth(800, 400)).toBeCloseTo(400 * 540 / 960);
  });

  it('FRAME-R1 column matches the Phaser FIT box', () => {
    for (const [w, h] of [[1440, 900], [390, 844], [1024, 1366]] as const) {
      expect(frameWidth(w, h)).toBeCloseTo(Math.min(w, h * 540 / viewHeight(w, h)));
    }
  });

  it('FRAME-R3 intro stage scales to the column', () => {
    expect(bootScale(frameWidth(1440, 900), 900)).toBeCloseTo(Math.min(506.25 / 390, 900 / 844));
  });
});
