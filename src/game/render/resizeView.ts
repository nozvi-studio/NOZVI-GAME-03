// GRID-R6 board container transform for the zoom-out after the grid grows (pure).
export function resizeView(size: number, oldCols: number, newCols: number, t: number): { scale: number; offset: number } {
  const k = Math.min(1, Math.max(0, t));
  const scale = 1 + (newCols / oldCols - 1) * (1 - k);
  return { scale, offset: k >= 1 ? 0 : (size / 2) * (1 - scale) };
}

/** GRID-R6 board position = base + zoom offset + shake offset; each tween writes only its own part so they compose. */
export class BoardPlacement {
  zoom = 0; shakeX = 0; shakeY = 0;
  x(base: number): number { return base + this.zoom + this.shakeX; }
  y(base: number): number { return base + this.zoom + this.shakeY; }
  /** The board rect position for the clip and border (shake only, never the zoom offset). */
  clipX(base: number): number { return base + this.shakeX; }
  clipY(base: number): number { return base + this.shakeY; }
}

/** GRID-R6 child tween configs of the shake; onUpdate sits on each child because Phaser's TweenChain never fires its own. */
export function shakeSteps(px: number, ms: number, onUpdate: () => void): { x: number; y: number; duration: number; onUpdate: () => void }[] {
  const k = [-1, 0.83, -0.5, 0.33, 0];
  return k.map((f, i) => ({ x: f * px, y: (i % 2 ? -1 : 1) * px / 3 * Math.abs(f), duration: ms / k.length, onUpdate }));
}
