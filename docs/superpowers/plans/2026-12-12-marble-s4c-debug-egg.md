# Marble machine S4c - debug panel, tap-to-open egg, twinkling halo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `?debug=1` panel to force the next marble result and to check the odds with 1000 instant rolls (MM-R54); the Mystery egg opens after 3 taps with a BOOM (MM-R55); the halo is 1.3x and spins + twinkles (MM-R56), using new agy art (MM-R57).

**Architecture:** Pure debug helpers in `src/meta/marbleMachine.ts` (`forcedShot`, `simulateOdds`), thin session hooks (`debugForceNext`, `debugOdds`, `debugResetSkins`, `debugClearPity`), a debug sheet module `src/game/dom/screens/marbleDebug.ts` mounted only when `ctx.debug`. The egg tap flow extends `marbleReveal.ts`.

**Tech Stack:** TypeScript strict, DOM screens, Vitest + happy-dom + FakeClock.

**Spec:** `docs/superpowers/specs/2026-12-10-marble-machine-design.md` §6 S4c (MM-R54..R57) plus MM-R10..R13, MM-R40..R45, MM-R52.

## Global Constraints

- All repository text in English (player-facing strings in `src/game/text.ts`). Requirement IDs (`MM-Rxx`) in every new test name and a one-line comment at each main function.
- No magic numbers: timings / counts in `config/balance.json` `ui.marble` (+ type + validator in `src/core/balance.ts`); roll rules stay in config `marbleMachine`.
- `src/meta/*` stays pure (no DOM, no Phaser, no storage). DOM screens never import Phaser.
- Debug features exist only with `?debug=1` (`ctx.debug`); release builds show nothing new.
- Keep line endings (Edit tool). Windows Vitest `--configLoader native --pool threads --maxWorkers 2`; low RAM: one heavy process at a time. Implementers do not commit (the lead runs the full suite and commits). No Chrome / dev server unless stated. Do not touch `tests/qa/`.
- Worktree `D:\Working\ASOL\NOZVI\NOZVI-GAME-03\.claude\worktrees\marble-s2`, branch `feat/marble-s4b` (S4c continues on it; not merged yet).

## Blast radius (GitNexus 2026-12-12)

- `session.shoot` (MEC-010-R13): 1 caller (`marbleScreen` `fire`); the forced path goes through it, so MM-R13 (save before animation) must hold for forced shots too.
- `rollShot`: unchanged; `simulateOdds` calls it in a loop on a copy.
- `marbleReveal.openReveal`: 1 caller (`openRevealFor`); the tap flow changes its timeline (no auto wobble timer before the first tap).

---

### Task D1: Pure debug helpers + session hooks (MM-R54)

**Files:** `src/meta/marbleMachine.ts`, `src/meta/index.ts` (exports), `src/session/session.ts` (+ its interface), tests `tests/meta/marbleMachine.test.ts`, `tests/session/*` (the existing session test file for marble, find with GitNexus).

**Interfaces (produce):**
```ts
export type ShotForce = { kind: 'slot'; slot: number } | { kind: 'mystery'; outcome: 'skin' | 'duplicate' };
// MM-R54 debug: the shot the force asks for, with the same state transition rules as rollShot (marble paid, pity rules, coins / skin / duplicate).
export function forcedShot(state: MarbleState, cfg: MarbleMachineConfig, skins: SkinsConfig, force: ShotForce, rng: ShotRng): ShotResult;
export interface OddsReport { rolls: number; perSlot: { slot: number; expected: number; observed: number }[]; mystery: { skin: number; duplicate: number; common: number; rare: number }; pityFired: number }
// MM-R54 debug: n real rolls on a copy of the state (marbles never run out), no side effects.
export function simulateOdds(state: MarbleState, cfg: MarbleMachineConfig, skins: SkinsConfig, n: number, rng: ShotRng): OddsReport;
```
Session: `debugForceNext(force: ShotForce | null): void` (the next `shoot()` uses `forcedShot` once, then the force clears), `debugOdds(n: number): OddsReport` (own seeded RNG, no save change), `debugResetSkins(): void` (owned = default only, equipped = default), `debugClearPity(): void`.

**Rules:** `forcedShot` 'slot' on a coins pocket = coins reward of that pocket, pity +1; 'slot' on the Mystery pocket = same as a normal Mystery resolve (rarity roll, unowned pick or duplicate); 'mystery'/'skin' = an unowned skin (any rarity, prefer the rolled rarity) - if none is unowned it returns the duplicate; 'mystery'/'duplicate' = duplicate coins of the rolled rarity, ownership unchanged; Mystery resets pity. 0 marbles = rejected exactly like `rollShot`. `simulateOdds` counts pity-forced Mysteries in `pityFired`; `expected` = the published odds (`oddsTable`).

**Tests:** each force kind (state transition + reward), rejection at 0 marbles, force consumed once by the session (second shot normal), `debugOdds` leaves the save unchanged and observed % within a tolerance of expected for n = 1000 with a fixed seed (assert totals and that pityFired > 0 is possible), reset skins / clear pity persist.

- [ ] TDD: failing tests -> implement -> green -> report.

### Task D2: Debug sheet UI on the marble screen (MM-R54)

**Files:** create `src/game/dom/screens/marbleDebug.ts`; modify `marbleScreen.ts` (bug button in the top row only when `ctx.debug`; open/close like the odds sheet; blocks PUSH while open like the odds sheet), `src/game/dom/styles/marble.css`, `src/game/text.ts` (debug labels may be English-only literals if the repo keeps debug UI untranslated - check how `marble-debug-marbles` is labelled and follow it); tests `tests/game/dom/marbleDebug.test.ts`, `tests/game/dom/marbleScreen.test.ts`.

**Behaviour:** sheet sections: "Force next shot" (buttons Pocket 1..5, Mystery: new skin, Mystery: duplicate; the active force is highlighted; tapping it again clears), "Roll x1000" (runs `session.debugOdds(1000)`, renders a table: pocket | expected % | observed %, then Mystery split and pity count), "Reset skins", "Clear pity", Close. After reset / clear the chips and mascot refresh. Not rendered at all without `ctx.debug`. Same modal rules as the odds sheet (focus, Escape, Tab), mutually exclusive with the odds sheet and the reveal; opening it stops auto-fire.

**Tests:** hidden without debug; open/close; force -> next PUSH lands in that pocket (mock `simulateShot` as the existing screen tests do) and pays that reward; Mystery new skin opens the reveal; Roll x1000 renders 5 rows + Mystery split with no save change; reset skins / clear pity effects.

- [ ] TDD: failing tests -> implement -> green -> report.

### Task E1: Tap-to-open egg with BOOM + 1.3x twinkling halo (MM-R55, MM-R56) - after the agy art (MM-R57)

**Files:** copy the owner-approved art to `public/marble/` (`egg-crack1.png`, `egg-crack2.png`, `egg-crack3.png`, `boom.png`, `twinkle-1.png`, `twinkle-2.png`; drop `egg-cracked.png` if no longer used) + `MARBLE_ASSETS`; `marbleReveal.ts`, `marble.css`, `config/balance.json` + `src/core/balance.ts` (`ui.marble.eggTapShakeMs`, `boomMs`, `eggIdleBobMs`, `haloTwinkleMs`, `eggTaps` = 3), `src/game/text.ts` (`marble.reveal.tapHint`), tests `marbleReveal.test.ts`, `marbleScreen.test.ts`, `marbleBalance.test.ts`.

**Behaviour:** the egg appears and idles (bob + glow) with the hint; each tap (pointer, or Enter / Space on the focused egg button) plays a shake (`eggTapShakeMs`) and swaps to crack stage n; taps during a shake are queued; tap 3 (`eggTaps`) after its shake: BOOM (flash sprite scale-up + fade over `boomMs`), halves fly apart (existing split), skin pops with overshoot + sparkles, then halo + card (existing). `onPop` (fanfare + celebrate) at the BOOM. The egg is a focusable button with an aria-label from the hint; initial focus on it; Tab stays in the dialog; Escape ignored until the card shows (unchanged). Halo 1.3x the S4b size (still behind the skin, never over the card, fits 360x640..540x1200 with no scrollbars), spins (`haloSpinMs`) and twinkles (brightness pulse over `haloTwinkleMs` + 2-4 twinkle sprites flickering at fixed angles on the halo). Reduce Motion: no taps, skin + static halo + card at once (unchanged). `snapOpen` (hidden tab) jumps to the final state without cues even before any tap. Auto-fire stays stopped while waiting for taps.

**Tests:** waits for taps (no auto open after any time); 3 taps -> crack1, crack2, crack3 -> BOOM -> card; queued taps; keyboard taps; onPop once at BOOM; snapOpen before taps; dispose mid-shake; Reduce Motion unchanged; halo has the twinkle elements and spin + twinkle classes; CSS-content test for any new `[hidden]`/visibility rules.

- [ ] TDD: failing tests -> implement -> green -> report.

### Task E2 (lead): visual QA + owner

- [ ] Browser captures (tap sequence at 360x640 / 540x960 / 540x1200, debug panel), agy QA, owner look, merge `feat/marble-s4b` into `version/v0.4`.
