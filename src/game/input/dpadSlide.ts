import type { Dir } from '../../core';

// DPAD-R3 direction of a finger at (dx, dy) from the D-pad centre: the dominant axis; null inside the dead zone. Pure, no Phaser.
export function dpadSector(dx: number, dy: number, dead: number): Dir | null {
  if (Math.hypot(dx, dy) < dead) return null;
  return Math.abs(dx) > Math.abs(dy) ? { x: dx > 0 ? 1 : -1, y: 0 } : { x: 0, y: dy > 0 ? 1 : -1 };
}
