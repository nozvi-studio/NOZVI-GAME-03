// GRID-R6 board container transform for the zoom-out after the grid grows (pure).
export function resizeView(size: number, oldCols: number, newCols: number, t: number): { scale: number; offset: number } {
  const k = Math.min(1, Math.max(0, t));
  const scale = 1 + (newCols / oldCols - 1) * (1 - k);
  return { scale, offset: k >= 1 ? 0 : (size / 2) * (1 - scale) };
}
