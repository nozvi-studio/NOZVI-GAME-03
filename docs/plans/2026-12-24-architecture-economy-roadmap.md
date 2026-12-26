# Plan: code clean-up, economy and safety fixes (from the 2026-12-24 research)

**Status:** clean-up part running since 2026-12-24 (owner). **The economy (rows 4 and 9, section 5) left this plan: it gets its own phase and is discussed first.** Merging into v0.6 and installing packages still wait for the owner.
**Sources:** [code architecture](../design/code-architecture/README.md) (CA / CB / CC / CR findings, stages R0..R7), [economy](../design/economy/README.md) (EC, P1), [TECH-ISSUES](../TECH-ISSUES.md) (TI-55..TI-57).
**Owner, 2026-12-24:** the research on this branch is approved **except the app icon**. The open questions of the two documents are planned with their recommended answer (section 2).

## 1. Findings checked against the code
Checked on `3e14ce9` by the lead of this plan, who did not write the research.

| Finding | Result | Evidence |
|---|---|---|
| CR-01 / TI-57 lost crash records | **Confirmed, reproduced** | Temporary test: 1 error record after `recordError`, 0 after the run ends. `session.ts` reads the log once and flushes its own copy |
| CR-02 / TI-41 Escape on Pause | **Cause confirmed in code**, not reproduced | Two listeners on one key press: `uiHost.onKeyDown` and `keyboard.ts`. Correction: the second one is a native `window` listener, not Phaser's keyboard plugin |
| CR-03 late `pointerleave` | Plausible, not reproduced | `marbleScreen.ts`: the listener calls `updatePush()` with no check that the screen is still open |
| TI-56 rounded rectangles | **Confirmed, measured** | `iterStep = 0.01` and `Earcut` in Phaser 3.90. Triangulating one rounded rectangle on this PC: 404 points 44.6 us, 36 points 2.1 us (about 21 times; the research says 27). **The phone effect is still unknown** |
| CC-01 scenes have no safety net | **Confirmed in substance** | `GameScene.draw` emptied and `run-over` removed: 2 of 2,016 game tests failed, both about the head rig. The research says none failed; its fault left the rigs alone |
| CC-03 director off | Confirmed | `director.enabled: false` |
| CC-04 mock paths | Confirmed in kind | 72 `vi.mock` calls, all with string paths; the count of 44 local ones was not repeated |
| CC-06 swallowed errors | Confirmed | `GameScene.snapshot()` catches everything |
| CA-01, CA-02 large files | Confirmed | `marbleScreen` 669 lines, `MetaBgScene` 596, `skinReveal` 590, `GameScene` 496, `HudScene` 431 |
| CA-03 upward imports | Confirmed; correction: `tests/boundary.test.ts` already guards engine and browser API, only the import direction was free | The 4 named files; `core` imports nothing from `game`, `meta` or `session` |
| CA-04 config read raw | Confirmed | `main.ts` and `BootScene.ts`, plus `skins.ts`, `engine.ts`, `settingsScreen.ts`, `snake.ts`; `meta/settings.ts` too |
| CB-01 SVG hero unused | Confirmed | All 3 `createHeroStage` calls use `mode: 'portrait'` |
| CB-02 Phaser overlays unused | Confirmed | `HudScene` uses them only when `bridge` is null |
| CB-03 `mulberry32` | Confirmed | Two more copies in `src` (`launchTable.ts`, `marbleSim.ts`); the third is in `tools/marble-preview` |
| CB-06 unused exports | Confirmed for most | `TerrainTile` and `homeScreen` appear in a second file: check before deleting. `CAPY` and `glossBand` are used by tests only |
| EC-01 Mango Rain pays nothing | Confirmed, **with a trap** | MEC-009-R1 and MEC-006-R33 disagree. `eatenInRun` also gates the golden mango (`mango.ts`), so counting Rain there would change the rules. It needs its own counter |
| EC-02 pity text | Confirmed | `resolveMystery` pays coins when the rolled rarity is complete, and resets pity |

Not checked again: the CSS counts (CB-07), the coverage table per file, import cycles (CA-05), the economy simulations, and the store policy texts. Each is checked at the start of the stage that uses it.

## 2. Decisions this plan assumes
| Question | Assumed answer |
|---|---|
| Stages | R0, R1, R2, then stop for the playtest; R3..R7 are decided after it |
| `perf/resource-loading` | Merge into `version/v0.6` first; the Redmi checks T23, T27, T28, T29 stay owed |
| New dev dependencies | Prettier 3.10.3 (TypeScript only) and Vite 8.3.8. **Each install still asks the owner (AGENTS §8)** |
| Death lines | Keep the texts |
| Exchange | One way: 5 marbles for 200 coins, once a day |
| Tuning | P1: 1 marble per 2 mangoes, 15 welcome marbles; Epic 4000 appears with the first Epic |
| Mango Rain | Its mangoes pay marbles (EC-01) |
| Ads | Not in this plan. They wait for the target age and the store answers |
| App icon | Drafts A..F are rejected. A new one is generated later by agy or the lead, as its own task; it blocks the release, not this plan |

## 3. Order of work
One branch per row, from `version/v0.6`, merged with `--no-ff` after the full suite and typecheck. One heavy worker at a time.

| # | Branch | Work | Exit check |
|---|---|---|---|
| 0 | - | Merge `perf/resource-loading`, then this branch, into `version/v0.6`. Leave the `.claude/settings.json` change of this branch out: it loosens the push rule for one branch only | 3,431 tests green, game starts |
| 1 | `fix/crash-log` | TI-57 | A record written in a run survives pause, run end and a new start, and is in "Export log" |
| 2 | `fix/escape-and-late-pointer` | TI-41, CR-03 | One Escape on Pause resumes and stays resumed; closing the Marble screen while pressing keeps the dock |
| 3 | `fix/vite-advisory` | TI-55: Vite 8.3.8 | Suite, build, dev server and Android sync work |
| 4 | `feat/economy-rules` | Section 5, E1 | Economy tests, simulation repeated |
| 5 | `perf/low-point-shapes` | TI-56 | Pictures look the same; Redmi fps at L1 / L15 / L26 before and after |
| 6 | `test/safety-net` | R0 | The faults of CC-01 and CC-02 are caught |
| 7 | `chore/guards` | R1 | Suite green, bundle size within 1 % |
| 8 | `refactor/remove-dead-code` | R2 | Golden and contract tests equal; owner looks at Pause, countdown and death |
| 9 | `feat/shop-tiles` | Section 5, E2 | Owner approves the look on the phone |
| **Stop** | - | P2 exit playtest: fun, economy, crash log | Owner decides on R3..R7 and ads |

Why this order: rows 1 and 2 protect the playtest. E1 comes before the golden recordings, because it adds a counter to the core state. Row 5 comes before R0, so the contract tests describe the final drawing calls. If the cable is still missing, row 5 is built and merged only after the phone numbers; rows 6 to 9 do not wait for it.

## 4. Tasks: rows 1 to 3, 5 to 8
Every task is test first. Rows 4, 6 and 9 get their own detailed plan when they start.

**Row 1, TI-57**
- [ ] Failing session test: `recordError` during a run, then pause, quit, `reload`.
- [ ] Add `session.recordError(...)`, which appends to the session's own log and flushes. `main.ts` uses it once the session exists and falls back to the storage path before that.
- [ ] The logger must never throw, and must work when storage is full.

**Row 2, TI-41 and CR-03**
- [ ] Failing test with both listeners bound: one Escape gives one resume.
- [ ] Fix in one place: `bindKeyboard` ignores an event that is already `defaultPrevented` (`uiHost` calls `preventDefault`). Check that the order of the listeners allows it; if not, `uiHost` consumes the event.
- [ ] CR-03: failing test, then the push listeners do nothing after the screen is destroyed.

**Row 3, TI-55** (needs the owner's OK to install)
- [ ] Vite 8.3.8 exact, suite, build, `android:sync`. Until then the dev server runs on `127.0.0.1` with `adb reverse`; correct the command in STATUS.

**Row 5, TI-56**
- [ ] `src/game/render/shapes.ts`: rounded rectangle and circle with a point count by radius, through `fillPoints` / `strokePoints`; numbers in `balance.json`; tests for corner error under half a pixel at 3x density.
- [ ] Replace per file, largest first: `HudTop`, `SkillRow`, board frame and mask, `tiles`, `snake`, `hazards`. Shapes drawn once into a texture stay as they are.
- [ ] Pictures before and after at 3x; an independent visual review, then the owner.
- [ ] Redmi 12, without `?debug=1`. If the gain is small, write it down and stop there.

**Row 6, R0**
- [ ] Golden states: 30 levels x 2 seeds x 2 profiles (shipped, director on), frozen core config, plus `bird` and `shrink`.
- [ ] Scene contract tests on the bridge path, starting with the order rules listed in the research.
- [ ] Draw-order tests for gate, spike, bomb, coconut, npc; `fullTable` limit 60 s; the 2 test files excluded from typecheck.
- [ ] Repeat the deliberate faults and list which test catches each.

**Row 7, R1**
- [ ] Layer test with the 4 known violations, a list that may only shrink; a test that every mock path and glob exists.
- [ ] Prettier for TypeScript in one commit of its own, listed in `.git-blame-ignore-revs`, when no other branch is open.

**Row 8, R2** (one commit per item, `gitnexus impact` before each)
- [ ] CB-03, CB-05, CB-06, then CB-01, then dead CSS (keep classes built from templates).
- [ ] CB-02: port the 32 cases of `hud.test.ts` to the bridge path first, then delete.

### Done on `refactor/remove-dead-code` (2026-12-24)
- R0 (b) golden runs and (d) draw-order faults (gate, spike, bomb, coconut, npc): all 5 caught. Separate `bird` and `shrink` runs were not made.
- R1 layer test without exceptions; `noUnusedLocals`. Open: the mock path check, Prettier (needs an install).
- R2 CB-01, CB-02, CB-03, CB-05, CB-06, dead CSS classes. Open: selectors defined in more than one file (CB-07, second half).
- From R3 / R4: import cycles (CA-05) and the 4 upward imports.
- R0 (c) scene contract tests (`tests/game/scenes/`): deliberate faults caught, `GameScene` 41 of 41, `HudScene` 26 of 28 (2 change nothing observable), `MetaBgScene` 9 of 9, `phaserPort` 12 of 12, `main.ts` 11 of 11.
- CA-04, first half (branch `refactor/game-config`): the presentation sections are typed and checked in `src/game/config/`; `Balance` no longer has them. Not done: `skinProfiles.ts` (presentation fields of the skin list stay in core).
- R6, first scene (branch `refactor/meta-bg-scene`): `MetaBgScene` split into `MetaHero`, `HeroPedestal`, `HeroBackdrop` and `MetaLogo` in `src/game/bg/`, with more contract tests; 16 of 16 deliberate faults caught before and after. Headless browser only, no phone check.
- R6, second scene (branch `refactor/hud-scene`): `HudScene` split into parts in `src/game/hud/` (`RunHud`, `BarFeed`, `RunOverlays`, `DeathHero`, `DebugButtons` and small helpers), with more contract tests; 40 of 40 deliberate faults caught after the split (36 of 40 on the unsplit scene before the last tests were added). Headless browser only, no phone check.
- R6, third scene (branch `refactor/game-scene`): `GameScene` split into `BoardView`, `HeadView`, `BoardRigs`, `BoardPainter` and `BoardFx` in `src/game/board/`, with more contract tests; the draw calls of a scripted session are the same before and after. Headless browser only, no phone check.
- Next: the other rows of section 4 (TI-57 and TI-41 are fixed).

## 5. Economy (own phase, not decided)
**E1 rules** (`src/core`, `src/meta`, `src/session`, `config/balance.json`)
- [ ] EC-01: a separate counter for Rain mangoes; the payout adds it, `eatenInRun` stays as it is. MEC-006-R33 and MEC-009-R1 say the same afterwards.
- [ ] P1 numbers. Decide the rounding of "1 marble per 2 mangoes": proposal, round up, so one mango never pays 0.
- [ ] Owned skin: another unowned skin of the other rarity first; when everything is owned, 75 / 200 coins. Odds sheet and pity text in 10 languages.
- [ ] Exchange with a daily limit: save version 7 with a migration test, and a rule for a phone clock that is set back.
- [ ] Safety test: the suite fails when a marble costs fewer coins than it returns.
- [ ] Repeat the simulation with the real code; update GDD §7 and §8 and the MEC specs in the same change.

**E2 shop tiles:** daily gift, exchange, link to Skins. `brainstorming` and a prototype in the game first, then the owner's look on the phone.

## 6. Blast radius (GitNexus, 2026-12-24)
| Symbol | Direct callers | Risk | Hits |
|---|---|---|---|
| `recordError` | 1 | LOW | `main.ts` |
| `bindKeyboard` | 1 | LOW | `GameScene.create` |
| `createSession` | 2 | LOW | Boot and every screen through the session: add to it, change nothing |
| `rollShot` | 2 | LOW | `shoot`, `debugOdds` |
| Shape calls (grep) | about 160 lines in 22 files | Medium | Everything drawn in a run: visual review needed |

## 7. Risks
| Risk | Answer |
|---|---|
| Rounder corners become visibly angular | Point count by radius, 3x pictures, visual review |
| P1 feels stingy | It is a config number; the playtest asks about it |
| The clean-up delays learning whether the game is fun | The stop after row 9; R3..R7 are not started before it |
| Two branches edit the same file | One branch at a time in `HudScene`, `marbleScreen` and `balance.json` |

## 8. Still needed from the owner
1. Go for this order.
2. OK to install Vite 8.3.8 and Prettier 3.10.3.
3. Target age, 13+ or mixed: only before ads, not for this plan.
