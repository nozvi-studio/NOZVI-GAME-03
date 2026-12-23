# Code architecture and clean-up: research

**Date:** 2026-12-24, second version. **Status:** research, not approved. No game code changed.
**Goal (owner):** a cleanup co-worker removes duplicated work, separates the engine from the game, uses OOP where it helps and one code format, in full stages, so that later features do not break old ones. Follows "Code conventions" and "Cleanup co-worker" in [POST-PROJECT-IMPROVEMENTS.md](../../POST-PROJECT-IMPROVEMENTS.md).
**Base:** `perf/resource-loading` at `03b7b1c` (latest), merged into `refactor/code-architecture-research`.

## Summary
1. **The base is sound.** The rules are pure, there is little copy-paste, no player-facing leak was found. Targeted refactoring, not a rewrite.
2. **The scenes have no real safety net.** With board drawing and the end-of-run signal both removed from `GameScene`, all 2,457 game and QA tests still pass. Tests come before any scene work.
3. **The most likely frame-rate fix is small.** Phaser turns every rounded rectangle into about 400 points and triangulates it again on every frame. A low-point helper makes that step about 27 times cheaper on a desktop CPU. The phone effect is not measured yet.
4. **Keep the engine small:** 14 files now; audio and motion only when a second game needs them.
5. **Do now: R0 to R2.** Decide on the rest after the P2 playtest.

## Method
Six research agents, each with one area, using the GitNexus graph first (18,742 nodes). Risky ideas were tried in throwaway copies. The lead checked the findings that change the plan: marked **[L]**. Desktop times rank costs; they do not predict the phone.

## R0 baseline (2026-12-24, Node 22.24, cloud machine)
| Check | Result |
|---|---|
| `npm test` | 3,429 passed, 0 failed, 27 skipped, 12 todo, 83 s |
| `npm run typecheck` | clean |
| Production build | main JS 2,023 KB (594 KB gzip), CSS 114 KB, folder 34.2 MB (skins 15.6, marble 6.4, audio 5.6, rigs 3.3) |
| Headless browser | 5 menu tabs, a run and Pause: no console error from the game |
| 5 x Home -> run -> quit | listeners, textures and DOM nodes stay constant (death path not cycled) |
| Still missing | golden states, scene contract tests, stored screenshots (below) |

## Findings
Size: S < 1 day, M 1-3 days, L > 3 days.

### Bugs (each on its own `fix/` branch, not part of the refactor)
| ID | Bug | Size |
|---|---|---|
| CR-01 **[L]** | **Crash records are lost.** `recordError` writes to storage, but the session keeps its own copy of the log and overwrites it at the next pause or run end. A crash in a playtest leaves no evidence. Fix before the playtest | S |
| CR-02 | Escape on Pause resumes and pauses again (TI-41): the DOM listener and the Phaser keyboard listener both handle one key press | S |
| CR-03 | Marble screen: a late `pointerleave` after closing can hide the dock. Reproduced only in a test, no known way for a player | S |

### Structure
| ID | Finding | Evidence | Size |
|---|---|---|---|
| CA-01 | Screens are single closures | `marbleScreen` 626 lines, `skinReveal.mount` 500, `charactersScreen` 369 | L |
| CA-02 | `GameScene`, `HudScene` and `MetaBgScene` do everything | 41 fields in `GameScene`; at least 8 real order rules live only in comments | L |
| CA-03 | Few wrong-way imports, but nothing stops new ones | 4 upward imports (`HudTop`, `widgets`, `swipe`, `keyboard` -> `scenes`). No test stops `core` from importing `game` | S |
| CA-04 | The core owns game settings | `ui`, `juice`, `motion`, `skinAnim`, `flow` are read only by the game (about 35 % of the config with audio). `core/skinProfiles.ts` is mostly art data. The config is parsed twice at start and read raw in 4 more files | M-L |
| CA-05 | Import cycles | 13 + 6 core files; `audio/engine` with `audio/synth`. Breaking the core cycles was tried: 360 scenarios gave identical states | S each |

### Duplicated or unreachable
| ID | Finding | Size |
|---|---|---|
| CB-01 | SVG hero: no production caller. Delete `heroSvg.ts`, the SVG half of `heroStage.ts`, `setExpression`, `hurt` and their CSS (keep `--breath-ms`) | S |
| CB-02 | Phaser Pause / Countdown / DeathCard run only without a bridge, which production always has. With them go `hud/draw.ts`, `ui/menuWidgets.ts`, `ui/menuMetrics.ts` and an overlay branch in `SettingsScene`. **`hud.test.ts` tests only this old path (32 of 32), so port the tests first** | M |
| CB-03 **[L]** | `mulberry32` copied three times; output identical to `core/rng.ts` over 400,000 draws | S |
| CB-04 | Spawn loop: a shared helper fits only fence, gate, spike and ground tiles and saves 7 lines. **Optional** | S |
| CB-05 | Six scene shims with the same body; `fail` / `isObj` copied | S |
| CB-06 | Unused exports: `TerrainTile`, `CAPY`, `HazardRigConfig`, `homeScreen` (the constant), `WarnKind`, `SweepEdge`, `glossBand`, `UnlockKey` | S |
| CB-07 | CSS: 18 classes and 5 modifiers never produced; 18 selectors defined in more than one file. Classes built from templates (`is-coin`, `is-tier-*`, ...) must stay | S, then M |

### Safety
| ID | Finding | Evidence |
|---|---|---|
| CC-01 **[L]** | High line coverage hides missing checks | Deliberate faults caught: `GameScene` 0 of 13 (85 % line coverage), `main.ts` 0 of 7, `HudScene` 3 of 12, `phaserPort` 3 of 6. Screens are good: marble 5 of 7, reveal 3 of 3, characters 4 of 4. `balance` 22 of 27 |
| CC-02 | Random draw order is not protected everywhere | Swapping draws in `spike` and `bomb` was not noticed; `gate` only by luck |
| CC-03 | The shipped config has `director.enabled: false` | A golden made only from it never touches the 13 random hazard families |
| CC-04 | Moving files can silently disable tests | 44 `vi.mock` calls use path strings; a wrong path passes Vitest and typecheck. Some tests use fixed globs |
| CC-05 | Clean-up by hand (38 `clearTimeout` in `dom`) | No live leak: this is maintenance work, not a bug |
| CC-06 | `GameScene.snapshot()` turns every exception into "no run" | Hides real errors |

### Performance (separate track, never mixed with refactoring)
| Fact | Evidence |
|---|---|
| Phaser draws every arc with a fixed step of 0.01, so a circle has about 100 points and a rounded rectangle about 400, at any size **[L]** | `GraphicsWebGLRenderer.js:70`; one rounded rectangle 113 us, the same shape with 8 segments per corner 4.2 us |
| Every filled shape is triangulated again on every render, even if nothing changed **[L]** | `MultiPipeline.js:814` |
| At the start length the snake is not the largest cost | Filled points per frame at L15: snake 1,093, ice tiles 4,090 (+4,100 line segments), HUD + frame + mask about 11,300. "2956 commands" counted array entries, not shapes |
| Long snakes still matter | 15 cells: 185 fills; ginger doubles this because its stripes are rounded rectangles |
| TI-06 happens only with `?debug=1` | The debug "Key" button is the only per-frame caller. Take phone profiles without `?debug=1` |
| The simulation and repeated snapshots are not the problem **[L]** | 11-14 us per 16 ms of game time; 1-2 us per snapshot |

**Order:** (1) low-point rounded rectangle and circle helper; (2) cached texture for still ground tiles (TI-03); (3) stop drawing the board under Pause (TI-10); (4) baked bead pictures for the snake only if long snakes are still slow (TI-02). Measure on the Redmi 12 after each step.

## Direction
### OOP where there is a lifecycle, functions where there are rules
| Kind of code | Style |
|---|---|
| Rules, economy, view models | Pure functions over plain data (as today). Classes with hidden state would break cloning, seeded replay and the fuzz tests |
| Hazards, skills | One interface, one object per variant, one registry (as today): this already is polymorphism |
| Screens, board, rigs, overlays | Small parts with `update` and `destroy`, put together by composition |
| Inheritance | Only `Phaser.Scene` |

### Layers
`app -> game -> session -> meta, core`, and `engine` at the bottom. Imports only point down; `core` and `meta` do not import each other; `engine` names no mango, snake, skin or biome and reads no `config/*.json`.

**First engine cut (14 files, tried in a copy: typecheck clean, same bundle size):** asset store files (6), vendored Rigby2D, `rigBatch`, a new `rigBounds`, `clock`. Not worth moving: `ui`, `juice`, `render`, small helpers. Later, only for a second game: audio, motion core, swipe, i18n runtime. `main.ts` must never move (`vite.config.ts` needs its path).

### Planned parts
| File | Parts |
|---|---|
| `GameScene` | `BoardView`, `HeadView`, `BoardRigs`, `BoardPainter`, `BoardFx`; the scene keeps flow, clock, session, input |
| `HudScene` | `RunHud`, `BarFeed`, `OverlayPort`, `DeathHero`, `DebugButtons` |
| `MetaBgScene` | `MetaHero`, `MetaLogo`, `HeroBackdrop` |
| `marbleScreen` | `cabinetView`, `marbleFx`, `pushButton`, `shotPlayer`, `marbleSheets`, `revealAdapter` |
| `skinReveal` | `revealDom`, `eggPhase`, `dupCoins`, `liveRig`, `lightFollow`, one sequencer that owns the phase |

Order rules that must become tests before the scenes are split: board sync before effects; rig events before rig sync; `died` before `sim-events` before `run-over`; board rigs before mango and skill drawing; the HUD updates **before** Game in Phaser, so it shows the previous frame; `showRunStart` stays; rig objects go before their textures.

### Conventions (draft)
| Topic | Rule |
|---|---|
| Files | `camelCase.ts`; `PascalCase.ts` when the main export is a class |
| Names | Types and classes `PascalCase`; functions and variables `camelCase`; constants `UPPER_SNAKE`; config keys `camelCase` with the unit last (`warnMs`, `sizePx`) |
| Suffixes | `*Model` pure state, `*View` pure screen data, `*Screen` DOM, `*Layer` board drawing, `*Scene` Phaser |
| Size | Function about 60 lines, 140 columns, one statement per line. The "about 300 lines per file" rule needs a new number: formatting alone grows `src` from 27,600 to 37,100 lines |
| Clean-up | One disposer per screen (`timeout`, `raf`, `on`, `child`, `dispose`), safe to call twice |
| Comments | Keep requirement IDs; explain why, not what |

### Tools
| Tool | Decision |
|---|---|
| Prettier 3.10.3 (MIT), exact version | **Adopt for TypeScript only**, in one commit listed in `.git-blame-ignore-revs`. It breaks 1 test on TypeScript, but 36 on CSS |
| Layer test in Vitest (about 35 lines) | **Adopt.** The list of known violations may only shrink |
| knip 6 (ISC) | **Adopt as a report**, never automatic fixing |
| oxlint (MIT) | Experiment with a few rules |
| typescript-eslint, dependency-cruiser | Not with the pinned TypeScript 7.0.2 (unsupported) |
| Phaser 4 | Monitor. Custom pipelines must be rewritten; the vendored rig runtime depends on them |
| GitNexus | Works here except concept search (`query`): its extension download returns 404. **Its licence is noncommercial**; the owner is checking this |

## Stages
Structure and behaviour never change in the same commit. Each stage gets its own plan and approval.

| Stage | Work | Exit check | Size |
|---|---|---|---|
| **R0 Safety net** | (a) Merge `perf/resource-loading` into v0.6. (b) Golden states: 30 levels x 2 seeds x 2 profiles (shipped and director on), recorded inputs, frozen core config, plus `bird` and `shrink` runs. (c) About 25 scene contract tests on the bridge path. (d) Draw-order tests for gate, spike, bomb, coconut, npc. (e) `fullTable` limit 60 s; fix the two test files excluded from typecheck | The deliberate faults of CC-01 and CC-02 are caught | L |
| **R1 Guards** | Layer test, a check that every mock path and source glob exists, Prettier for TypeScript | Tests green, same bundle size within 1 % | S |
| **R2 Remove** | CB-01, CB-03, CB-05, CB-06, dead CSS; then port `hud.test.ts` and delete CB-02 | Golden and contract tests equal, owner looks at Pause, countdown and death | M |
| *Stop: P2 exit playtest and decision* | | | |
| **R3 Core** | CA-05, balance schema split | Golden equal, `npm run test:fuzz` | M |
| **R4 Engine** | 4 upward imports, then the 14-file cut | Pure moves, layer list empty | S |
| **R5 Screens** | Disposer, then results, settings, characters, marble, reveal; CSS merge last | Screenshots equal, owner looks at each screen | L |
| **R6 Scenes** | `MetaBgScene`, `HudScene`, `GameScene`, in this order, after the performance track | Contract tests, screenshots, Redmi fps not worse | L |
| **R7 Config** | Game settings and `skinProfiles` leave the core (CA-04) | Golden equal | M-L |

**Why a golden with a frozen config:** with the live one, a single balance change broke 59 of 120 recordings. Frozen, tuning never touches it; it is recorded again only in a commit that declares a rule change. A prototype replayed 78 minutes of play in 27 s and caught all 5 swapped random draws.

**Rules for every batch:** a fixed list of files; `gitnexus impact` before and `detect-changes` after; tests for the current behaviour first; full suite and typecheck before the merge, with nothing else running on the machine; review by someone other than the author; no feature work in the same files while a batch is open; temporary files removed.

## Risks
| Risk | Answer |
|---|---|
| A silent change in the rules | Golden states with both profiles |
| A silent change in the scenes | Contract tests before R2 and R6 |
| Conflicts with open branches | R0 (a); the format commit only when no other branch is open |
| Cleaning instead of learning whether the game is fun | The stop after R2 |

## Owner decisions
1. Start R0 to R2 as above? Superpowers is not installed here, so AGENTS §4 needs the owner's OK to do design, plan, tests and checks by hand.
2. Merge `perf/resource-loading` into v0.6 first, although its Redmi checks (T23, T27, T28) still wait for a cable?
3. Prettier as a dev dependency, TypeScript only?
4. The death lines (`DEATH_LINES`) are shown nowhere after CB-02. Default: keep the texts.
5. CR-01 and the low-point drawing helper first, each on its own branch? (recommended)
