# HUD panel review (2026-11-30)

Four independent AI reviewers, each in a fixed role, read `docs/design/hud-redesign-brief.md` and the screenshots in `tmp/qa/busy/`. They were told only the owner's fixed decisions (double-tap left/right half = skill slot 1/2; a swipe pad below the board is being prototyped), not the lead's opinion. This file condenses their answers. **Nothing here is approved**; it is input for the owner's decision.

| Role | Persona |
|---|---|
| UX | senior mobile game UX/UI designer (casual / hyper-casual) |
| Player | "Minh", 34, big thumbs, one-handed on a 6.1" phone on a bus, sound off |
| FTUE | lead game designer for onboarding and retention |
| Ergo | mobile ergonomics and accessibility specialist |

## 1. Agreement (3–4 of 4)

| Topic | Proposal | Who |
|---|---|---|
| Status chip (`Warming up N` / `Next checkpoint at L_`) | Remove from the run; show on the countdown card / Pause / Results or as a one-off toast at a milestone. It sits in the thumb zone, looks tappable, and shows a **stale `L10` at L11/L20** (bug, see §4). | all 4 |
| Level-up overload | At most 1 text + 1 animation at a time. Order: quota fills/resets → one level/biome card → board warnings → skill unlock later (after the first input or in a calm moment). | all 4 |
| Energy bar | Fold into a fill ring on each skill indicator (ready = full ring + glow); drop the separate bar and number. | UX, FTUE, Ergo |
| Score | Remove from the run (always 0 in shots); show on Pause/Results, optional `+N` floaters. | UX, FTUE, Player |
| Locked/empty skill slots | Hide until a skill exists (two lock circles in the thumb zone say nothing). | Player, FTUE, UX |
| Banner band | Drop the reserved 30 px band; one toast at a time (max ~1.5 s). Player: `Level N · Fresh start!` duplicates the level pill. | UX, Player, FTUE |
| Level + quota | Merge into one progress pill (`L6 ★` + gold fill + small `3/7`); `Max` at L30 becomes a full gold pill. Saves a row; board can grow ~24 px. | UX (FTUE: thin bar, number only near the end) |
| Skill indicators | Move into the swipe pad, one per half (icon + cost + energy ring), so the half → skill mapping is visible. | UX, Ergo |
| Board swipes | Keep allowing swipes that start on the board (one zone = board + pad). | UX, Ergo |
| Unlock tooltip | Remove the bubble (covers board edge and the button); icon pop + one toast + highlight that half of the pad. | UX, Ergo, FTUE |

## 2. Disagreement / risks

- **Double-tap halves one-handed (Player):** "two flicks in a row on the same side will count as a double-tap", the left half is a stretch for a right thumb, and without sound the player can't tell it fired; wants one big button next to the pad. Mitigations proposed by the others: fire on the second release only, ignore taps right after a turn (~150 ms), tap ≤ 10 px / ≤ 180–200 ms, window 250–300 ms, ripple + icon pulse + haptic (Android only), and **keep a tap fallback** (tap on the indicator; Ergo: a setting for double-tap / single tap / long-press and a 300/450/600 ms window).
- **Centre dead zone:** UX wants ~24 px; Ergo says no dead band (silent failures) and "the first tap decides the side". Prototype default: 0 (configurable).
- **Teaching (FTUE):** coach marks at L1 (pad), L3 (double-tap left, free first cast), L6 (right half); nudges if unused; fade after 2 correct uses.

## 3. Swipe pad numbers proposed

| | UX | Ergo |
|---|---|---|
| 360×640 | y 396–632 (~236 px), full width, board grows to 336 | y 470–616 (~146 px), x 20–340 |
| 360×780 | extra height goes to the pad | y 535–715, cap ~180 px |
| Dead zones | — | bottom 24–34 px (OS gesture bar), 20 px side edges (back gesture) |
| Turn threshold | — | 20–24 px, main axis ≥ 1.5–2× the other |

## 4. Bugs / checks raised

- `Next checkpoint at L10` shown at L11/L16/L20 (seen in `?debug=1&level=` runs; verify in a normal run).
- `pause-L22.png` has no Pause overlay: the headless `key:p` step did not open it (capture issue or a real bug; verify).
- Cost badge affordable/not is colour-only (cyan vs grey); bar tracks are low-contrast on dark biomes (WCAG 1.4.11).

## 5. Prototype built (PAD-R1/R2, `?pad=1`)

- Full-width pad under the board (`balance.ui.pad`: 8 px gap, 12 px sides, 28 px bottom for the gesture bar), faint panel with a centre divider; swipes may start on the board or the pad.
- Double-tap halves fire slot 1/2 through the same path as the button (locked → nope shake); a tap that turns into a swipe, or a release within `turnGuardMs` (150) of a turn, never fires. Thresholds in `balance.ui.pad`.
- In pad mode the skill buttons are indicators only (not tappable), so swipes can start on top of them. **The rest of the HUD is unchanged**; the streamlining above is not implemented.
