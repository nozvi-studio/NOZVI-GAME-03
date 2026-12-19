// SAFE-R1..R3 extra top / bottom margins (360-wide design px) that grow with the screen's design height.
// A 640-tall screen keeps the old layout; taller phones get breathing room away from the notch / gesture bar.
// Approved on the 2026-12-19 mockup (docs/design/mockups/d4/safe-area-fonts.html, Redmi 12 = 735 design px).
export const SAFE = {
  baseH: 640,                                  // no extra margin at or below this design height
  menuTop: { perPx: 30 / 95, max: 34 },        // SAFE-R1 DOM screens: padding-top floor
  menuBottom: { perPx: 62 / 95, max: 72 },     // SAFE-R1 DOM screens: padding-bottom floor
  runTop: { perPx: 62 / 95, max: 92 },         // SAFE-R2 in-run top group offset (top bar, skill row, board)
  runBottom: { perPx: 16 / 95, max: 16 },      // SAFE-R3 in-run extra bottom pad (hint / D-pad zone, debug pills)
} as const;

export interface SafeArea { menuTop: number; menuBottom: number; runTop: number; runBottomExtra: number }

const grow = (h: number, g: { perPx: number; max: number }): number =>
  Math.round(Math.min(g.max, Math.max(0, (h - SAFE.baseH) * g.perPx)) * 100) / 100;

/** SAFE-R1..R3 margins for a screen `designH` design px tall (360 wide). Pure. */
export function safeArea(designH: number): SafeArea {
  return {
    menuTop: grow(designH, SAFE.menuTop),
    menuBottom: grow(designH, SAFE.menuBottom),
    runTop: grow(designH, SAFE.runTop),
    runBottomExtra: grow(designH, SAFE.runBottom),
  };
}
