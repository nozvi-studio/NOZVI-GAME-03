# Results screen B "One card" (RES-B-R1..R9)

Status: Approved (owner 2026-12-13 picked direction B from `docs/design/mockups/d4/results-minimal.html`, after an independent visual review). Replaces the busy D4 Results layout (UI-D4-P4 Results rows). Rules stay inside the current DOM screen `src/game/dom/screens/resultsScreen.ts` and its view model `src/game/flow/resultsView.ts`.

## Layout (top to bottom, 360x640 first, no page scrollbar)
- **RES-B-R1 Reason line.** One short line at the top: the death reason (`CAUSE_TEXT` / bubble text today), or the win line on a clear. Small (13-14 px), white, centred. The big GAME OVER / VICTORY / NEW BEST title is removed visually; an `sr-only` heading with the same text stays for screen readers (`results-title`).
- **RES-B-R2 One white card** (`results-card`): label SCORE, the big score (odometer count-up as today), the Best pill under it (gold "New best!" variant when `newBest`), then a row of three equal chips: LEVEL (level reached), MARBLES (+N earned, count-up MEC-009-R7; shows +0 dimmed when nothing was earned), NEXT (next checkpoint `Lx`, or "Clear Lx" when it requires a clear; hidden chip slot shows "-" when there is no next checkpoint).
- **RES-B-R3 PLAY AGAIN** is the dominant action (existing green CTA, unchanged size).
- **RES-B-R4 Secondary row:** Marble machine button (marble icon + total, label "Machine", `results-marble`, MEC-009-R8, visible when `marbleUnlocked`) and Home (`results-home`). When at least one skill is unlocked, the existing Skills orb (`results-skills`) stays as a third, smaller button in the same row (lead: keeps the only post-run route to the Loadout).
- **RES-B-R5 Removed from the screen:** the mascot hero stage, the LEVEL/EATEN/BIOME stats card, the carried-energy chip, the checkpoint chip, the progress bar and the first-run tip.
- **RES-B-R6 Moved to a toast:** "Checkpoint unlocked: Lx" (when `newCheckpoints` is not empty) and "Energy saved: N" (when carried energy > 0) show as one short toast at the top for ~2.5 s after the screen appears (existing toast style), never covering the card or the buttons; Reduce Motion: no slide, fade only.
- **RES-B-R7 Localization:** every string through `t()`; new keys added to `en.ts` and all 9 locale files (translations provided by the lead); German / French labels must fit (chips wrap to two lines rather than clip).
- **RES-B-R8 Audio / motion:** existing count-ups and cues unchanged; Reduce Motion shows final numbers at once.
- **RES-B-R9 Tests:** update the Results DOM tests to the new structure (card, three chips, buttons, toast) with real click events; the MEC-009-R7/R8 and P4 tests keep their intent (marbles count-up, Marble machine button, Skills orb when unlocked, first-run behaviour now = no tip).
