# MEC-009 Marble payout and Marble machine entry (P4b slice S5)

Status: Approved (owner decisions 2026-12-13). Parent: GDD §7 / §8.1, marble spec `docs/specs/features/2026-12-10-marble-machine-design.md` §6 S5, DECISIONS 2026-12-11 (provisional formula).

## 1. Payout
- **MEC-009-R1 Formula (replaced by ECO-R1, 2026-12-30).** At a paying run end (MEC-009-R2) `economy.mangoesPerMarble` mangoes pay 1 marble; what is left over is saved as `mangoCarry` and counts for the next paying run. The mangoes are `eatenInRun`, the Results EATEN stat: golden and Mango Rain mangoes count 1 each; a checkpoint start counts only this run. The first paying run of a day also brings the daily gift (ECO-R14). Rules: [economy v2](../features/2026-12-29-economy-v2-design.md), code: `src/meta/dailyGift.ts` (`settleRun`).
- **MEC-009-R2 Death and win pay; quit and an abandoned run pay nothing (owner 2026-12-13, replaces the earlier quit-pays rule).** Death and win (`clear`) pay the R1 formula. Pause > Quit and an active run abandoned by `startRun` pay 0, bring no gift and leave `mangoCarry` as it is, but still count as run ends for `marbleUnlocked` and all other existing quit behaviour. A run that never ends (app killed mid-run) pays nothing. Debug runs follow the same rule: death and clear pay, quit and abandonment do not.
- **MEC-009-R3 One write.** The marbles, the gift and `mangoCarry` are saved in the same write as the run end (best score, carried energy), so a crash cannot pay twice or lose the payout. `marbles` never goes negative and is an integer.
- **MEC-009-R4 Summary and log.** `RunSummary` gains `marblesEarned` (the mangoes of this run alone), `marblesTotal` (after payout and gift), `gift` (what the gift was, or null) and `giftEggs` (eggs that wait). The `run_end` log record gains `marbles` (= `marblesEarned`) and, when there was one, `gift`.

## 2. Unlock (staged)
- **MEC-009-R5 Unlock flag.** The save gains `marbleUnlocked: boolean`, set true at the first run end of any cause (GDD staged unlock "marble machine after the first run"). Save version 5 -> 6 with the usual `.v5.bak` backup; the 5 -> 6 migration sets `marbleUnlocked = bestScore > 0 || marbles > 0`.

## 3. Home entry
- **MEC-009-R6 Home icon.** The top-right star round button `[data-qa=home-marble]` shows when `marbleUnlocked` is true or `?debug=1` is on (the debug-only gate of MM-R30 is removed). It carries a badge `[data-qa=home-marble-badge]` with the marble count (`99+` above 99), hidden at 0. Its accessible label includes the count ("Marble machine, 12 marbles"). **Amended 2026-12-20 (NAV-R5, NAV-R6, `docs/specs/features/2026-12-20-bottom-nav-design.md`):** the Home star button is replaced by the bottom dock Shop tab `[data-qa=nav-shop]`. Before `marbleUnlocked` (and without `?debug=1`) the tab is shown locked (greyed + lock) and a tap shows a toast instead of navigating. The badge rule (count, `99+` above 99, hidden at 0) and the accessible label with the count move to the Shop tab.

## 4. Results
- **MEC-009-R7 Marbles row.** When `marblesEarned > 0`, the Results rows start with a chip `[data-qa=results-marbles]`: marble icon + "+N marbles". It counts up from 0 to N over `ui.marble.payoutCountMs` (eased; starts when the Results screen is shown) and lands exactly on N; Reduce Motion shows N at once. The carried-energy chip, checkpoint chip and progress bar stay (MEC-008). The screen must still fit 360x640 without a page scrollbar. **Update 2026-12-13 (RES-B):** the marbles row is now the MARBLES chip inside the Results score card (`results-marbles`, +N count-up, dimmed +0 when nothing was earned). **Update 2026-12-19 (RES-V5-R5):** removed from Results; the payout is still credited, and a "+marble" flight from MANGOES to the star is parked.
- **MEC-009-R8 Marble machine button.** Under Play again, a secondary button `[data-qa=results-marble]` "Marble machine" with the total marble count opens the Marble machine (`bridge.goMarble()`); it shows whenever `marbleUnlocked` is true (always true after a run end, so it always shows on Results). Back from the Marble machine returns to Home (existing behaviour). (amended 2026-12-20, NAV-R5, see bottom-nav spec) Leaving the Marble machine is the dock: the centre house coin goes Home, the other tabs go to their screens; there is no Back button. **Update 2026-12-19 (RES-V5-R1):** on Results the entry is the top-bar star (`results-marble`, as on Home) with a dot when marbles > 0 and no number; the bottom Machine button is gone.

## 5. Debug
- **MEC-009-R9** Adding marbles by hand and changing the odds exist in the debug build only, inside the DBG panel (DBG-R10, MM-R54).

## 6. Out of scope
Full-clear bonus, new sounds for the count-up, first-run tip text changes, the Results arrow animation to the machine.
