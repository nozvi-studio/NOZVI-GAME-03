# Code architecture and clean-up: research

**Date:** 2026-12-24. **Status:** research, not approved. No game code changed.
**Goal (owner):** a cleanup co-worker reads the source, removes duplicated work, separates the engine from the game, uses OOP where it helps and one code format, in full stages, so that later features do not break old ones. Follows "Code conventions" and "Cleanup co-worker" in [POST-PROJECT-IMPROVEMENTS.md](../../POST-PROJECT-IMPROVEMENTS.md).
**Base:** `version/v0.6` at `7911ade`. The same static scan was run on `perf/resource-loading` at `03b7b1c`, so findings already fixed there are not listed as work.

## Summary
1. The base is sound. `src/core` is pure, deterministic and tested; there is little copy-paste. This needs targeted refactoring, not a rewrite.
2. The real problems are a few very large functions, a missing engine boundary inside `src/game`, UI code that production no longer reaches, and no automatic format or layer check.
3. Clean code will not fix the frame rate by itself. The measured cost is drawing (TI-02, TI-03, TI-04); it stays a separate track.
4. **Refactoring must wait for `perf/resource-loading` to merge.** That branch changes 76 files in `src`, including `GameScene`, `marbleScreen`, `heroStage` and `balance`.

## Method and limits
- TypeScript AST scan (own scripts, vendor and generated code left out): imports, cycles, unused exports, function length, branch count, token clones, CSS selectors.
- Read by hand: `Sim`, hazard registry and 6 families, `session`, `balance`, `GameScene`, `HudScene`, `marbleScreen`, `heroStage`, snake / tile / cycle renderers, scene shims, `phaserPort`. The other files were scanned, not read line by line.
- Core benchmark in Node on a cloud desktop CPU. It compares costs with each other; it does not predict phone times.
- **Not run:** `npm test`, `npm run typecheck`, the game itself, any phone. Dependencies are not installed in this session (AGENTS §8).

## What is good and must be kept
| Fact | Why it matters |
|---|---|
| `core`, `meta` and `session` never import `game`; `tests/boundary.test.ts` bans engine and browser APIs there | Rules can be tested without Phaser |
| `SimState` is plain data; same seed + same inputs = same run | Clone, fuzz, bot and replay depend on it |
| Hazards are descriptors in one registry (`HazardFamily`) | A new hazard is one module, not edits everywhere |
| View models (`flow/*View`, `*Model`) are separate from drawing | Most UI logic is already testable |
| All tracked source files use LF, single quotes and spaces; one explicit `any` in 28,610 lines | The style is close to uniform already |

## Findings
Size: S < 1 day, M 1-3 days, L > 3 days (same scale as TECH-ISSUES).

### A. Structure
| ID | Finding | Evidence | Size |
|---|---|---|---|
| CA-01 | Screens are single closures that hold state, DOM building, animation, input and clean-up | `marbleScreen` 626 lines, `skinReveal` `mount` 500, `charactersScreen` 362, `settingsScreen` 221, `resultsScreen` 217 (43 branches). `marbleScreen.ts` was committed 42 times since 2026-11-20 | L |
| CA-02 | `GameScene` (41 fields, 28 methods, 47 imports) and `HudScene` (36, 29, 43) coordinate everything | Rig choice, board zoom / shake, effects, input and drawing sit in one class | L |
| CA-03 | No engine boundary inside `src/game` | `ui/widgets` and `hud/HudTop` import `bindPress` from `scenes/ui`; `input/swipe` and `input/keyboard` import the `GameScene` type; `art` and `render` import each other, as do `ui` and `motion` | M |
| CA-04 | `src/core/balance.ts` owns UI, audio, juice and motion settings too | 706 lines, committed 67 times since 2026-11-20 (the most of any file); `parseBalance` has 129 branches; `ui` alone is 18 % of the config. A UI change edits the core | M |
| CA-05 | Import cycles in the core | One runtime cycle of 13 files around `registry` / `queries`, one of 6 around `transition` / `snake` / `skills`. `assertFamiliesDefined` exists only because import order can break the registry | M |

### B. Duplicated or unreachable code
| ID | Finding | Evidence | Size |
|---|---|---|---|
| CB-01 | The hero widget exists twice: SVG and portrait. All three production callers ask for `portrait`; only tests use SVG | About 230 lines in `heroStage.ts` plus `heroSvg.ts` (148). Look, pointer and clean-up code is copied between the two | S |
| CB-02 | Pause, countdown and death card exist as DOM and as Phaser versions. The Phaser ones run only without a `UiBridge`, which production always creates when `#ui-root` exists | `PauseOverlay`, `CountdownOverlay`, `DeathCard` (181 lines) and the `if (this.bridge) ... else` pairs in `HudScene`. The first two are still constructed on every run | S |
| CB-03 | `mulberry32` is copied into `marbleSim.ts`, `launchTable.ts` and a tool test | The copy and `core/rng.ts` gave the same output for 400,000 of 400,000 draws | S |
| CB-04 | The "transform shape, measure it, try N origins, check" loop is repeated in fence, gate, spike and ground tiles; the `at(cell, x, y)` helper is repeated in 4 core files | Clone scan. Rock, terrain and bomb have their own variant of the loop | M |
| CB-05 | Six DOM scene shims repeat the same open / close body; `fail` / `isObj` are copied between `balance` and `skinProfiles` | Clone scan | S |
| CB-06 | Seven exports have no reader in source, tests or tools on either branch | `TerrainTile`, `CAPY`, `HazardRigConfig`, `homeScreen` (the constant), `WarnKind`, `SweepEdge`, `glossBand` | S |
| CB-07 | CSS: 21 selectors are defined in more than one file; 27 classes look unused | `mystic.css` is 1,621 lines and overrides `overlays.css` 10 times. Candidates only: v0.6 scan, to be repeated after the merge and checked on screen | M |

The 236 exports used only inside their own file are mostly types. Removing `export` there is noise; it is not planned.

### C. Safety and format
| ID | Finding | Evidence | Size |
|---|---|---|---|
| CC-01 | No formatter or linter config | 824 source lines are longer than 140 characters (locales and vendor left out); the longest seen is 1,457 | S |
| CC-02 | Clean-up is written by hand per timer and listener | `marbleScreen` has 14 `clearTimeout` calls. A forgotten one leaves a callback running on a closed screen | M |
| CC-03 | 248 non-null `!` and 30+ `as unknown as` casts hide wrong assumptions from the compiler | AST scan. Fix them only in files a stage already touches | - |
| CC-04 | `GameScene.snapshot()` turns every exception into "no run" | `try { ... } catch { return null; }` also hides real bugs in the snapshot code | S |

### D. Performance: checked, so we do not fix the wrong thing
| Question | Result |
|---|---|
| Is the simulation slow? | No. 16 ms of game time costs 11-14 us (median, L1 / L15 / L26 / L30, desktop) |
| Is the repeated snapshot the cause? | No. `GameScene.update` takes two and `HudScene.refresh` one per frame, but each costs 1-2 us and at most about 8 KB. One shared snapshot per frame is tidier, not a frame-rate fix |
| Is TI-06 (`introducedAt` every frame) a player problem? | Very likely debug only. The per-frame caller is `nextKeyLevel` for the debug "Key" button (28 us per call on desktop); without `?debug=1` the button is null and the call is skipped. Confirm with one profile without `?debug=1`, then lower its priority |
| What does cost time? | Phaser `Graphics` triangulating shapes every frame (17-20 % of samples on the Redmi 12, 2,956 commands for the snake), then rigs and the GPU driver (PLAYTEST 2026-12-19) |

## Proposed direction
### OOP where there is a lifecycle, functions where there are rules
Turning all code into classes would be a mistake here. Classes with hidden state in the core would break cloning, seeded replay and the fuzz tests.

| Kind of code | Style |
|---|---|
| Rules, economy, view models (`core`, `meta`, `flow`) | Pure functions over plain data (as today) |
| Families of behaviour (hazards, skills) | An interface + one object per variant + a registry (as today). This is already polymorphism |
| Things that are created, updated and destroyed (screens, board, rigs, overlays) | A class or controller with `update` and `destroy`, built from smaller parts |
| Reuse | Composition. No inheritance beyond `Phaser.Scene` |

### Layers
```text
app      main, scenes, ports: creates and connects everything
game     board, hud, screens, juice, art: this game's look and flow
session  one run + save + log
meta     economy, save          core   rules (no Phaser, no DOM)
engine   clock, disposer, tween core, audio player, asset store, input gestures, rig batch: no game words
```
- An import may only point down. `engine` never imports `core`, `meta`, `session` or `game`; `core` and `meta` import neither each other nor `engine`.
- `engine` is a folder (`src/engine/`) with a boundary test, not an npm package. A package adds versioning work and pays off only when a second game uses it.
- Test for "belongs in engine": it could move to another game unchanged and names no mango, snake, skin or biome.
- The asset store from `perf/resource-loading` is a natural first member, after its game-specific bundle lists are kept outside.

### Conventions (draft)
| Topic | Rule |
|---|---|
| Files | `camelCase.ts`; `PascalCase.ts` when the file's main export is a class |
| Names | Types and classes `PascalCase`; functions and variables `camelCase`; constants `UPPER_SNAKE`; config keys `camelCase` with the unit at the end (`warnMs`, `sizePx`) |
| Suffixes | `*Model` pure state / maths, `*View` pure data for a screen, `*Screen` DOM, `*Layer` board drawing, `*Scene` Phaser |
| Size | File about 300 lines (CODEMAP), function about 60, one statement per line, 140 columns. Exceptions: data tables |
| Clean-up | Timers, listeners and frames are registered with one disposer; `destroy()` can be called twice |
| Comments | Keep requirement IDs; explain why, not what |

A formatter (Prettier) is recommended, in one commit of its own listed in `.git-blame-ignore-revs`. It is a new dev dependency and needs approval. A type-aware linter waits until its support for the pinned TypeScript 7.0.2 has been checked.

## Stages
Each stage is one or more task branches with its own plan and owner approval. Structure changes never share a commit with behaviour changes.

| Stage | Work | Exit check |
|---|---|---|
| **R0 Baseline** | Merge `perf/resource-loading` first, then bring this branch up to date. Record: tests, typecheck, build size, state hashes for fixed seeds and inputs over all 30 levels, reference screenshots | All green, numbers written here |
| **R1 Guards** | Layer test (known violations listed and only allowed to shrink), formatter commit | Build output equivalent, tests green |
| **R2 Remove** | CB-01, CB-02, CB-03, CB-05, CB-06 | State hashes and screenshots equal |
| **R3 Core** | CA-05 cycles, CA-04 balance split, CB-04 spawn helper | State hashes equal; the order of RNG draws must not change |
| **R4 Engine** | CA-03: create `src/engine/`, move modules one at a time, no logic edits | The list of known violations is empty |
| **R5 Screens** | CA-01 and CC-02: disposer first, then marble, reveal, characters, results, settings; CB-07 with each screen | Screen tests and screenshots equal, owner looks at each screen |
| **R6 Scenes** | CA-02: take board view, rig selection and overlays out of `GameScene` / `HudScene`; one snapshot per frame; CC-04 | Hashes and screenshots equal, Redmi fps not worse |

**Pilot:** CB-03 (one RNG). It is small, provable and touches no screen, so it tests the process before anything larger.

**Rules for every batch:** a fixed list of files; tests for the current behaviour before the change; full suite and typecheck before the merge; a review by someone other than the author; no new feature in the same files while a batch is open; temporary files removed at the end.

**Separate track:** TI-02 / TI-03 / TI-04 change how things are drawn, so they are performance tasks with their own phone measurements. Do them before R6, because they change the same renderers.

## Risks
| Risk | Answer |
|---|---|
| Merge conflicts with open branches | R0 order; formatter commit only when no other branch is open |
| A silent change in game rules | State hashes; same RNG draw order |
| A visual change no unit test sees | Reference screenshots + the owner's eye on the phone |
| Cleaning forever instead of learning if the game is fun | Stop after any stage. R0-R2 are the recommended part now; the P2 exit playtest should not wait for R3-R6 |

## Owner decisions needed
1. Merge `perf/resource-loading` before any refactor? (recommended: yes)
2. CB-01 / CB-02: delete the SVG hero and the Phaser fallback overlays? (recommended: yes; without `#ui-root` the menus do not work either)
3. Add Prettier as a dev dependency? (recommended: yes, at R1)
4. Commit to R0-R2 now and decide on R3-R6 after the playtest? (recommended)
