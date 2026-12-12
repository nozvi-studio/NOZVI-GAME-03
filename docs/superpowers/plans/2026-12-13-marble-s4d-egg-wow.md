# Marble machine S4d - egg "wow" pass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Mystery egg moment exciting: build-up on each tap, a white-hot pre-BOOM, a big BOOM (flash, shockwave, rarity rays, particles, shake, sound) and a silhouette-to-colour reveal with a RARE ribbon (MM-R58..R61). Also close the rail-fix minors (R2).

**Architecture:** `marbleReveal.ts` keeps the tap state machine (S4c); a new small module `src/game/dom/screens/eggFx.ts` owns the transient VFX (particle pool, shake, flash, shockwave, rays) with a `start / dispose` API so the reveal stays readable. New synth cues in `src/game/audio/synth.ts`. Timings in `balance.ui.marble`.

**Spec:** `docs/superpowers/specs/2026-12-10-marble-machine-design.md` §6 S4d (MM-R58..R61) plus MM-R40..R45, MM-R52, MM-R55, MM-R56.

## Global Constraints

- English; MM-R ids in new test names and a one-line comment at each main function. No magic numbers (timings / counts in `ui.marble`).
- Transform / opacity animations only (no animated `filter`); every VFX element removed after use; one particle pool; screen shake moves the reveal layer only.
- Reduce Motion: no shake, flash, particles or silhouette delay - the S4c reduced path is unchanged.
- Keep every reveal guarantee (close-once, Escape until the card shows, Tab trap, snapOpen rules of S4c incl. the waiting egg, dispose clears every timer and VFX, coin deferral, no layout jump, fits 360x640..540x1200 with no scrollbars, `[hidden]`/visibility cascade).
- Keep line endings (Edit tool). Vitest `--configLoader native --pool threads --maxWorkers 2`; VERY LOW RAM: one heavy process at a time. Implementers do not commit; no Chrome / dev server. Do not touch `tests/qa/`.
- Worktree `D:\Working\ASOL\NOZVI\NOZVI-GAME-03\.claude\worktrees\marble-s2`, branch `feat/marble-s4b`.

---

### Task R2: Rail-fix minors (no art)

- Spec MM-R51 rail-fix paragraph: state the final derived physics geometry (thickness 47.2 = 1.5 x 28.8 + 4, recomputed radius / half angle, caps) or say "derived in `makeRail`" and remove the stale 43.2 / 21.6 / 135.6 numbers.
- `replayModel.ts` rail spark contact point: on the DRAWN outer edge (physics face minus `RAIL_CONTACT_MARGIN_PX`), test it.
- `tests/game/marbleSim.test.ts` ~612: the advisory "centre inside the bar" push - make it a log, not a `problems` entry.
- Optional: when `holdRails()` fires, record a `rail` hit (spark + tick) - only if it keeps determinism and tests stay green.

### Task W1: Egg wow - build-up, BOOM, reveal (after the agy VFX art)

**Files:** create `src/game/dom/screens/eggFx.ts` (+ `tests/game/dom/eggFx.test.ts`); modify `marbleReveal.ts`, `marble.css`, `src/game/audio/synth.ts` (`eggTap1`, `eggTap2`, `eggTap3`, `eggBoom`; keep tones within the synth tests' rules), `config/balance.json` + `src/core/balance.ts` (`ui.marble` keys: `tapShakePx` steps, `chipsPerTap`, `preBoomMs`, `flashMs`, `shockwaveMs`, `particleCount`, `particleLifeMs`, `boomShakeMs`, `silhouetteMs`, `nameSlamMs`, `rareParticleBonus` - names may be adjusted, all 'int+' and tested), `MARBLE_ASSETS` + `public/marble/` for the picked VFX art, `src/game/text.ts` if the ribbon needs a text fallback; tests `marbleReveal.test.ts`, `marbleScreen.test.ts`, `marbleBalance.test.ts`, `synthSfx.test.ts`, `marbleAssets.test.ts`.

**Behaviour:** MM-R58 per tap (squash/stretch, shake stronger each tap, chips fly off from the crack line, ray glow grows, backdrop dims a step, `eggTap1..3`); MM-R59 after tap 3: white-hot glow + hard shake for `preBoomMs`, then BOOM (flash, shockwave, rarity-coloured ray fan rotating, particle burst, strong shake, `eggBoom`); MM-R60 skin silhouette for `silhouetteMs` then colour + bounce, name slam, RARE ribbon + extra particles for rare, halo + rays continue; duplicate same then OWNED / converted. `onPop` (fanfare + celebrate) at the colour burst. MM-R61 performance + Reduce Motion.

**Tests:** per-tap effects added and cleaned up; pre-BOOM duration; BOOM creates flash + shockwave + rays (rarity colour class) + particles from the pool and removes them after their life; silhouette then colour; RARE ribbon only for rare; onPop once; dispose mid-anything leaves no timers and no VFX nodes; Reduce Motion creates none of it; CSS test: no `filter` in keyframes, `[hidden]`/visibility rules for new toggles.

### Task W2 (lead): browser captures + agy QA + owner look, then merge.
