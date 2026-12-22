# Results screen v0.5 "B revised" (RES-V5-R1..R10)

**Status:** Approved by the owner 2026-12-19 (mockup `docs/design/mockups/d4/results-v05.html`, right column; owner change: the Marble machine star shows a dot, not the number). **Milestone:** v0.5 (`version/v0.5`). **Supersedes:** RES-B-R1, R2, R4, R5, R6 (`2026-12-13-results-minimal-design.md`); MEC-009-R7 and R8 (Results part only).

## Why
After a run the player only needs three things: how well they did, how far the next checkpoint is, and a fast way to play again. Marbles move to one place, the star in the top bar, the same entry as Home, so the screen stops repeating marble numbers (the old MARBLES chip and the Machine button). A "+marble" flight from MANGOES to the star comes later (parking lot).

## Approaches considered
1. **Rework the existing Results DOM screen in place (chosen).** Same `resultsScreen.ts`, same bridge actions, new layout and CSS; tests updated. Smallest change, keeps every route and the audio / motion hooks.
2. New screen module next to the old one behind a flag. Rejected: two Results screens to keep in sync for no gain; the owner wants v0.5 to replace v0.4's layout.
3. Port the mockup HTML/CSS wholesale. Rejected: the mockup is not wired to `t()`, Reduce Motion, the bridge or the stage scaling.

## Rules
- **RES-V5-R1 Top bar** (as Home, right aligned): Characters, Marble machine star, Settings. The star (`results-marble`) shows only when `marbleUnlocked`; it opens the Marble machine (`bridge.goMarble()`); it carries a small dot (`results-marble-dot`) when the player owns at least one marble, **no number**; its `aria-label` keeps the count (`home.marbleAria`).
- **RES-V5-R2 Title banner.** The state title is visible again: GAME OVER / NEW BEST! / VICTORY! (`results.d4.*`), chunky display font, with the reason line (death cause, or the win line) under it in a small dark pill. New best and victory add the gold rays (`/marble/rays-gold.png`) behind the banner; rays are static under Reduce Motion.
- **RES-V5-R3 Score card.** White card: big odometer score, Best pill (gold "New best!" when `newBest`, confetti as today), then two equal stat tiles **LEVEL** (level reached) and **MANGOES** (mangoes eaten this run).
- **RES-V5-R4 Checkpoint progress** inside the card, under the tiles:
  - normal: "Next checkpoint" + `L{level} / L{next}` + a bar filled `level / next` (existing `resultsView` `next.fill`);
  - a checkpoint was unlocked this run: "Checkpoint unlocked! L{start}" + `→ L{next}`, highlighted green;
  - victory: "All 30 levels cleared!" + `30 / 30`, full bar;
  - no next milestone and not a win: the block is hidden.
  The bar fills from 0 when the screen appears; Reduce Motion shows it full at once.
- **RES-V5-R5 Removed:** the MARBLES chip and its count-up, the NEXT chip, the BIOME stat, the Machine button at the bottom, the checkpoint toast. Marbles are still paid and saved exactly as MEC-009-R1..R6.
- **RES-V5-R6 Energy toast.** When energy is carried over, one toast "Energy saved: N" shows just above PLAY AGAIN for `ui.results.toastMs`, never covering the card or a button; role=status; Reduce Motion fades only.
- **RES-V5-R7 Footer.** PLAY AGAIN (dominant green CTA, unchanged). Under it one row of equal cards **Home | Skills**. Skills (`results-skills`, opens the Loadout) shows on the same condition as today (a slot and at least one unlocked skill); otherwise Home fills the row.
- **RES-V5-R8 Localization.** All strings through `t()`. New keys: `results.mangoesLabel`, `results.cpNext`, `results.cpUnlocked`, `results.allClear`, `results.cpProgress`; added to `en.ts` and the 9 locale files (AI-provisional, like I18N v1). German must fit 360 px (labels wrap, never clip).
- **RES-V5-R9 Fit.** No page scrollbar at 360x640 and 360x780 for every state (normal, new best + checkpoint, victory, quit).
- **RES-V5-R10 Tests.** Results DOM tests move to the new structure with real click events: star (visible / hidden, dot, aria, opens Marble), title visible, two stat tiles, progress variants, energy toast only, Home | Skills row, no `results-marbles` chip.

## Left to the builder
Exact spacing, the rays size and opacity, the progress-bar colours (reuse the HUD gold bar tokens), CSS class names.

## Later (parking lot)
"+marble" animation flying from the MANGOES tile to the star (owner, 2026-12-19).
