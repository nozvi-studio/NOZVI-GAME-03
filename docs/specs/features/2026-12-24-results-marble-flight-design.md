# Results "+marble" flight (RES-MF-R1..R8)

**Status:** Implemented 2026-12-24 (approved by the owner 2026-12-24); the owner's look on the phone is open. **Milestone:** v0.6. **Extends:** `2026-12-19-results-v05-design.md`.

## Why
Marbles are paid when a run ends, but nothing on Results shows it: the star only carries a dot. The flight links the mangoes the player ate to the star that opens the machine.

## What the player sees
The score counts up. Then a few marbles jump out of the MANGOES tile, curve up to the star, and the star bounces as each one lands. "+N" shows under the star for a moment.

## Rules
- **RES-MF-R1 When.** Only when the run brought marbles (its own `marblesEarned` plus those of the daily gift, ECO-R30) and the star is on the screen. Once per run: coming back to Results from Skills, Characters, Settings or the machine does not play it again.
- **RES-MF-R2 Start.** `startDelayMs` after the score count-up has ended, so the eye follows one thing at a time.
- **RES-MF-R3 Flight.** `min(marbles brought, maxMarbles)` marbles, one every `staggerMs`, each `flyMs` long on a curved path from the middle of the MANGOES tile (of the gift line when only the gift brought marbles) to the middle of the star. They start at full size and end at about half.
- **RES-MF-R4 Landing.** The star pops on every landing. The dot appears with the first landing when the player had no marble before this run; otherwise it is there from the start.
- **RES-MF-R5 "+N".** N is the real number paid, not the number of marbles drawn. It appears under the star with the first landing, stays `plusMs`, then fades. It covers no button.
- **RES-MF-R6 Never in the way.** The marbles take no taps, every button works from the first frame, and leaving the screen removes everything at once. A new-best confetti may run at the same time.
- **RES-MF-R7 Reduce Motion.** No flight and no pop: "+N" fades in at the star and out again.
- **RES-MF-R8 Sound (owner 2026-12-26; was one `marblePeg` tick).** `marbleFly` once at the start, `marbleStar` with every landing, each `landStepDb` louder than the one before; the last plays at full level. After a new best the flight waits `afterBestMs` (1100), so that it does not cover the phrase (2026-12-26). Reduce Motion or no picture: one `marbleStar`.

## Numbers (`balance.ui.results.marbleFlight`, starting values)
| Key | Value |
|---|---|
| `maxMarbles` | 5 |
| `startDelayMs` | 150 |
| `flyMs` | 550 |
| `staggerMs` | 80 |
| `plusMs` | 1400 |
| `plusFadeMs` (added in the build) | 250 |
| `popMs` (added) | 180 |
| `arcPx` (added: how far the path bulges sideways) | 36 |
| `landStepDb` (2026-12-26) | 1.5 |

## Approaches considered
1. **DOM marbles moved by `transform` and `opacity` (chosen).** Results is a DOM screen; cheap on a phone, nothing is laid out again per frame.
2. The Phaser effects behind the page. Rejected: Results covers the canvas.
3. Counting the number up inside the star. Rejected: the owner wanted a dot there and no number (RES-V5-R1).

## Affected code
`src/game/dom/screens/resultsScreen.ts`, one new file next to it for the flight (created and destroyed by the screen), `overlays.css` or `mystic.css`, `src/game/config/{types,spec}.ts`, `config/balance.json`. The marble picture is `public/marble/marble.webp` (it is in the reveal / marble bundles, so the flight waits for it at most a moment and is skipped if it is missing). No rule, payout or save changes.

## Tests
Runs once per run and not after a return; not with 0 marbles or a hidden star; number of marbles capped, "+N" exact; dot timing; every button clickable during the flight; leaving mid-flight leaves no element or timer; Reduce Motion shows only "+N". Then the owner's look on the phone.
