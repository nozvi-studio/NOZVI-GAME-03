// SAFE-R1 extra top / bottom margins (360-wide design px) for the DOM menu screens; they grow with the screen's design height.
// A 640-tall screen keeps the old layout; taller phones get breathing room away from the notch / gesture bar.
// Approved on the 2026-12-19 mockup (docs/design/mockups/d4/safe-area-fonts.html, Redmi 12 = 735 design px).
// The in-run HUD keeps its own layout (owner 2026-12-19: SAFE-R2/R3 reverted, the run felt cramped).
export const SAFE = {
  baseH: 640,                                  // no extra margin at or below this design height
  menuTop: { perPx: 30 / 95, max: 34 },        // SAFE-R1 DOM screens: padding-top floor
  menuBottom: { perPx: 62 / 95, max: 72 },     // SAFE-R1 DOM screens: padding-bottom floor
} as const;

export interface SafeArea { menuTop: number; menuBottom: number }

const grow = (h: number, g: { perPx: number; max: number }): number =>
  Math.round(Math.min(g.max, Math.max(0, (h - SAFE.baseH) * g.perPx)) * 100) / 100;

/** SAFE-R1 menu margins for a screen `designH` design px tall (360 wide). Pure. */
export function safeArea(designH: number): SafeArea {
  return { menuTop: grow(designH, SAFE.menuTop), menuBottom: grow(designH, SAFE.menuBottom) };
}
