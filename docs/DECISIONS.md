# Decision log
Append-only. Format: `## YYYY-MM-DD — <decision>` then Context / Choice / Alternatives / Consequence (1 line each).

## 2026-11-03 — Adopt studio ruleset 0.3.1 for this repo
- Context: The repo started with ad-hoc design docs and Notion CSVs that duplicated the studio's "AI Vibe-Code Rules — Casual Game" structure.
- Choice: Keep exactly the ruleset's Setup files; condense the earlier docs into `docs/GDD.md`; detailed mechanic specs are written on demand (Studio Standards template 03).
- Alternatives: Keep both doc sets (two sources of truth); import everything into Notion only.
- Consequence: One source of truth per topic; the earlier detailed proposals are only in git history (commit `9fe2bb0`) and must be rewritten as MEC specs when needed.

## 2026-11-03 — The single-file HTML prototype is the current baseline; production stack postponed
- Context: The playable prototype already validates movement, hazards and juice; the target platform is not decided.
- Choice: Keep iterating in `prototype/mango-snake-hard.html` (vanilla JS, Canvas 2D, no build) until the platform decision.
- Alternatives: TypeScript + Canvas (Vite); Phaser 3; Godot 4.
- Consequence: AGENTS §6 rules (pure `src/core/`, balance config, tests) apply from the first gameplay task after the stack is chosen; the prototype is tech debt, not the production codebase.

## 2026-11-03 — Production stack: Phaser 3 + TypeScript + Vite (supersedes "production stack postponed")
- Context: The owner redesigned the game (30 levels, skills, marble-machine meta) and wants a web-first build that is cheap to playtest; the owner already knows JS/TS.
- Choice: Phaser 3 + TypeScript + Vite, Vitest for the pure core, Matter.js (bundled with Phaser) for the marble machine; versions verified and pinned in Phase 0.
- Alternatives: TS + raw Canvas (no physics/scene tooling); Godot 4 (new language, heavier web build); Cocos Creator (smaller English ecosystem); Unity (too heavy for a 2D grid game).
- Consequence: AGENTS.md §1 Stack line must be updated (protected file, needs owner approval); the HTML prototype is frozen once P0 reaches parity.

## 2026-11-03 — Game redesign v0.2: 30 levels, length reset, energy skills without cooldowns, in-run checkpoint
- Context: Owner's design session; a growing snake would fill the 17×17 board long before level 30.
- Choice: 30 levels in 6 biomes × 5; snake length resets to 4 on level up; energy orbs fund 4 skills by energy cost only (no cooldowns), 2 chosen per run; one checkpoint continue at L11, armed by reaching L16, with a speed ramp from L1 speed.
- Alternatives: keep length across levels (board fills, Tail Snip becomes mandatory); energy + cooldowns (double gate, harder to read); new runs start at the checkpoint (removes early-level farming).
- Consequence: GDD v0.2; MEC-003/006/007/008 specs needed before P1; checkpoint reading and Mango Rain as a skill are marked ASSUMPTION for owner confirmation.

## 2026-11-03 — Meta: marble machine with public odds, no real money
- Context: Owner wants a pachinko-style marble machine dropping skins or coins, with cosmetic-only rewards.
- Choice: marbles and coins earned only by play; outcome chosen by a weighted table then animated; odds shown in-game and tested against config; pity after 40 marbles; duplicates convert to coins; coins buy skins directly.
- Alternatives: real-money marbles (loot-box regulation, store odds rules); pure physics outcomes (odds cannot be published exactly).
- Consequence: any future monetization needs a new decision and a legal check; MEC-009/010/011 specs in P4.

## 2026-11-03 — Art direction: hybrid chunky-cartoon UI + flat readable board
- Context: Owner's reference screenshot uses a chunky, thick-outline cartoon style; the board must stay readable at speed on a 5" phone.
- Choice: chunky cartoon for UI, characters, skins and the marble machine; flat low-detail board with high-contrast obstacles; one palette per biome; style tile validated on a phone before asset production.
- Alternatives: flat pastel everywhere (cheap, bland); hand-drawn doodle; pixel art.
- Consequence: art production starts in P3; P1/P2 use greybox; reference games inspire the feel only, never layouts or icons.

## 2026-11-03 — Roadmap as 6 big phases, each with one spec + one plan, executed as small PRs
- Context: Owner wants large phases for AI-driven development with Superpowers.
- Choice: P0 Foundation → P1 New core loop (playtest gate) → P2 Content → P3 Juice & art → P4 Meta → P5 Ship; owner approves each phase's spec and exit criteria; tasks stay one PR each.
- Alternatives: many small milestones (more overhead for the owner); one PR per phase (unreviewable diffs).
- Consequence: Maps onto AGENTS M1–M4 order (P0–P2 = M1, P3 = M2, P4 = M3, P5 = M4); wrap zones (MEC-005) parked.

## 2026-11-03 — Checkpoints are milestone start levels for new runs (supersedes the in-run continue in "Game redesign v0.2")
- Context: The owner clarified that a death ends the run, and the next run starts later instead of at L1, keeping part of the energy.
- Choice: fixed milestones every 5 levels — reaching L10/15/20/25/30 permanently unlocks a start at L4/6/8/10/12 (≈ 40%); 50% of energy at death (max 50) carries to the next run; speed ramps from L1 speed over 5 mangoes; player may still start at L1.
- Alternatives: one continue inside the same run at L11; a start level computed as 40% of the best level (smoother but harder to read and to balance).
- Consequence: MEC-008 spec follows GDD §6.4; marbles count only levels cleared in the run; P1 playtest checks whether slow speed + later-biome obstacles feels fair.

## 2026-11-03 — Pin Phaser 3.90.0 although Phaser 4 is `latest`
- Context: npm `phaser@latest` is 4.2.1; the last 3.x is 3.90.0 (2025-05-23). The approved stack says Phaser 3.
- Choice: Phaser 3.90.0, pinned exactly (owner decision).
- Alternatives: Phaser 4.2.1 (would change AGENTS §1 / GDD §13); a spike comparing both.
- Consequence: the 3.x line gets no updates; a later move to Phaser 4 only touches `src/game/` because the core has no Phaser imports.

## 2026-11-03 — P0 ports the prototype's rules and numbers; GDD v0.2 numbers arrive in P1
- Context: P0 exit criterion is parity with the prototype, but GDD v0.2 changes several MEC-001…004 numbers (start length, tick curve, temporary rotten rocks, fairness distances, director).
- Choice: `config/balance.json` starts with the prototype values; P1 changes config and rules together (owner decision).
- Alternatives: GDD v0.2 values in P0 (parity not checkable); hybrid.
- Consequence: the P0 design doc is the behavior spec for the port; MEC spec files are written in P1.

## 2026-11-03 — Core time model: integer-millisecond fixed step
- Context: the prototype mixes ms timers (hazards, rot, director) with a snake tick accumulator, driven by variable frame time.
- Choice: `sim.advance(ms)` runs 1 ms steps in the prototype's update order; the game layer passes clamped integer frame time.
- Alternatives: express everything in snake ticks (changes behavior); pass variable `dt` into the core (not deterministic).
- Consequence: same seed + same timed inputs give the same state regardless of frame rate or chunking; tests and replays are simple.

## 2026-11-03 — Greybox HUD, overlays and D-pad drawn in Phaser, not DOM
- Context: the prototype uses DOM/CSS for HUD and controls.
- Choice: everything is a Phaser game object in one portrait coordinate system (owner decision).
- Alternatives: Phaser board + DOM HUD (faster port, two layout systems, P3 rework).
- Consequence: accessibility (focus, labels) needs explicit work later; P3 art and the P4 marble machine reuse the same system.

## 2026-11-03 — Lead approves specs and plans on the owner's behalf
- Context: the owner delegated spec/plan approval to the lead agent and asked to be involved only in important decisions.
- Choice: the lead approves MEC specs, phase designs and plans; the owner is asked only for changes to GDD gameplay rules, dependency installs, pushes, art direction and playtests.
- Alternatives: owner reviews every document (slower, owner time-constrained).
- Consequence: documents marked "Approved (lead, delegated by owner)"; GDD rule changes still need explicit owner approval.

## 2026-11-04 — One HazardFamily vocabulary from P0 onward
- Context: P0/P1 plans and the P2 design used different names (`HAZARD_ORDER`/`HazardKey`/`trySpawn`/`countsTowardCap` vs `FAMILIES`/`FamilyKey`/`spawn`/`capClass`).
- Choice: P2 vocabulary everywhere: `FamilyKey`, ordered `FAMILIES`, `cause`, `capClass`, `maxActiveKey`, `spawn`, `onBreak`, `onLevelEnd`; `directorSpawned` dropped (`capClass 'none'`). P1's intro-level key type is `IntroKey`. P0/P1 keep per-family state lists; P2a Task 1 moves them to `SimState.families[key]` with golden tests unchanged. P1 names `rampActive`/`acc` are canonical.
- Alternatives: rename at P2a (churn across already-written code).
- Consequence: no rename refactor later; P2a Task 1 carries only a state-layout migration.

## 2026-11-04 — Plan-level lead decisions (P0/P1)
- All branches start from `master` (local `main` holds the old Ant Trail project).
- Fuzz invariant "mango never on a reserved cell" checks reserved cells excluding the mango itself (prototype L348–351).
- `Session` exposes thin `turn`/`useSkill` pass-throughs; scenes never touch the sim (P1-D1). Run-log records are written by `src/session` (MEC-003-R19 aligned).
- Log "session" = runs separated by < `log.sessionGapMs` (600000); P1 gate "replays ≥ 3 times" = ≥ 4 runs in the first session.
- First-orb tooltip uses the best level saved before the run starts. Log summary via `window.__summarize` under `?debug=1` (no new dependency).
- `docs/ARCHITECTURE.md` "Sim step order" is the single source for step order (P2 design §6/§20 aligned).

## 2026-11-04 — Owner: fairness and biome rule changes (GDD §5.1, §5.3)
- Warn time rule 1 uses the L1 base tick `speed.startMs` (≥ 4 base ticks), not the current speed; mud and Slow-mo only add margin (P2-D5, MEC-004-R13).
- Biomes 4–5 introduce 3 families each (still one new family per level) (P2-D9).
- `fairness.terrainNearHeadDist` raised 3 → 4 from P2a so GDD rule 2's "3 cells in front" holds for terrain too; P0/P1 keep 3 for prototype parity.

## 2026-11-04 — Branching model (owner)
- Choice: `master` ← `dev` ← `version/vX.Y` ← task branches; task branches merge into the version branch directly (`--no-ff`, no PR) once tests + typecheck pass; version → `dev` at phase exit; `dev` → `master` on release. Rule lives in AGENTS §6.
- Current version branch: `version/v0.1` (P0–P2a), started from `version/v0.1-design`.
- Alternatives: PR per task into `master` (owner prefers fewer PRs; `gh` CLI not installed).

## 2026-11-04 — TypeScript version for P0: 7.0.2 passes
**Context:** Design D5 prefers TypeScript 7.0.2 if it type-checks `phaser.d.ts` (Phaser 3.90.0) and the Vitest 5.1.0 types in strict mode with `skipLibCheck: false`.
**Decision:** 7.0.2: `npm run typecheck` exit 0 on 2026-11-04, after the owner-approved fix below. The failures were version-independent (6.0.3 would not fix them).
**Also checked:** Phaser 3.90.0 builds with Vite 8.3.5 (Rolldown) (`npm run build` exit 0, 1.2 MB chunk).

## 2026-11-04 — Typecheck scope: config files excluded, ActiveXObject shim
**Context:** With `skipLibCheck: false`, `vite.config.ts`/`vitest.config.ts` pull Vite/Vitest Node-side types that need `@types/node` (not allowed in P0), and `phaser.d.ts` references `ActiveXObject`, which current `lib.dom` no longer declares.
**Decision (owner, 2026-11-04):** `tsconfig.json` `include` is `["src", "tests"]` (tool config files are not type-checked); `src/types/phaser-shims.d.ts` declares an empty `interface ActiveXObject {}`. `skipLibCheck` stays `false`; no new dependency.

## 2026-11-04 — Publish target: GitHub Pages
**Decision (owner):** the first public web build ships on GitHub Pages (GDD §13). Consequence: the Vite `base` must match the repo path when deploy is set up (P5); no portal SDK for now.

## 2026-11-04 - P0 Task 5 live determinism fixtures

- Context: the plan clone and JSON round-trip fixtures advance an unsteered snake beyond its wall death at 1260 ms, before the first hazard spawn.
- Decision: use the existing scripted steering helper through 3000 ms; assert the fixtures are playing, the clone changes after advancing, and the JSON fixture includes a hazard.
- Evidence: the new live-state assertions failed against both original fixtures, then passed with steering. Production gameplay and tuning remain exactly as planned.
- Task 5 test detail: director timer fixtures hold the tick accumulator to isolate spawn timing; unlock coverage probes weighted intervals with real family spawns rather than a spy.
- Validation environment: a temporary NODE_OPTIONS preload treats the sandbox-blocked optional Vite net-use probe as unavailable and selects the Vitest thread pool; no dependency or repository configuration changes.

## 2026-11-04 - P0 Task 8 cross-scene release and board outline parity
- Context: the parallel HUD captures Phaser pointer-up events over its buttons; board swipes must still end. The prototype also clips content inside rounded board corners while its ink outline sits outside.
- Choice: retain HUD scene capture for button-down exclusion; clear active board swipes on native window mouse-up and matching touch-end/cancel, with listeners removed on shutdown. Clip the root board container to its inner 18px rounded boundary and draw the 4px external outline as a separate scene object that follows shake.
- Alternatives: forward release events from every HUD control; include the outline in the content mask. The latter lets late-added floating scores cover the ink and differs from prototype CSS L72-73.
- Consequence: no core rules, balance or dependencies change. Focused tests cover captured releases, touch identity and floating-score containment; real device input and clipping during shake still need visual verification.

## 2026-11-05 — Prototype frozen after P0 parity
**Decision:** `prototype/mango-snake-hard.html` is frozen (comment on line 2). Reason: P1 changes the rules in `src/`; the prototype stays only as the parity reference of PLAYTEST 2026-11-05.

## 2026-11-05 — QA process: independent tester
**Decision (owner, 2026-11-04):** feature code is written by Codex or Claude; agy is the dedicated tester and never writes feature code. After each task agy derives black-box cases from the MEC specs (public API only), writes them under `tests/qa/` and runs browser checks; the lead triages failures (code bug → implementer, test error → agy, spec gap → owner).

## 2026-11-04 - P1 plan name mapping
- Context: P1 Task 1 verifies the assumed P0 surface against the merged implementation; later tasks use these real names.
- SimState: assumed snake.cells/dir/queue maps to top-level snake (Cell[]), dir and queue; director.timerMs/mazeCooldownMs maps to top-level spawnInMs/mazeCooldownMs; need is derived in snapshot(), not stored. acc, tickMs, status, outcome, score, level, progress, mango, eaten, rottenRocks, hazards, terrains, rng and events retain their real P0 names.
- Level helpers: P0 needFor/tickMsFor remain aliases of quota/levelTickMs, with 1-based arguments. unlockedAt aliases introducedAt; isUnlocked reads the table. SkillId, Loadout, SimOptions, TableFamily, IntroKey, LevelRow and the new helpers are public exports.
- Shapes: rockPool/fencePool/lineFence live in src/core/hazards/shapes.ts, so Task 1 updates that existing helper instead of duplicating it in rock.ts/fence.ts. Shape selection and RNG order stay at their existing call sites.
- Registry: HazardFamily is declared in types.ts; registry.ts owns FAMILY/FAMILIES. Only the four implemented P0 families have registry entries. TimedKey still identifies the existing rock/fence/maze instances; new FamilyKey members reserve later implementations. UnlockKey retains the three P0 incoming-banner families; levelUp.unlocked uses IntroKey.
- RNG: seedRng(seed) creates the plain rng state and rngFrom(state) supplies next/int/pick/chance. placeMango(s, b, rng) returns boolean and appends events to s.events; SpawnCtx has balance/level/cellFree (no emit); StepCtx has emit. No context or closures are stored in state.
- Meta: storage.ts exports KeyValueStore/get/set and memoryStore; save.ts exports load/save and MIGRATIONS (uppercase). The public meta index exposes the supported functions. runFlow.ts and clock.ts retain the planned paths.
- Test helper: tests/support/balance.ts already existed; loadBalance now accepts an optional patch of a deep copy before parseBalance. buildState uses initialState and explicit 1-based fixture levels.
- Minimal integration deviations: src/game/text.ts handles the extended cause/introduction types and consumes 1-based labels to prevent off-by-one display. Two obsolete QA files reference deleted JSON/type members, so tsconfig excludes tests/qa/task2.qa.test.ts and tests/qa/task5-director-unlocks.qa.test.ts from static checking; all their non-obsolete cases still run in Vitest. Independent QA sources are unchanged.
- Environment: sandboxed Windows child-process spawning fails with EPERM. Verification uses existing --configLoader native and --pool threads flags (one worker for heavy fuzz, three for the normal suite), with no dependency or npm script changes. Runtime filtering names only superseded QA cases; see STATUS and the task report.
- Test runtime: default fuzz uses 5 smoke seeds (120 s each); test:fuzz retains 200 heavy seeds. This applies the P1 global constraint that heavy fuzz stays outside npm test; verification keeps per-file isolation because the existing game mocks leak when --no-isolate is used.

### P1 Task 1 obsolete independent QA cases (sources unchanged)
| Test ID | Superseding approved rule |
|---|---|
| QA-T2-10 | Task 1 Step 3; MEC-003-R3: min tick is 82 ms. |
| QA-T2-15 | MEC-003-R14 removes level.unlock; mutations now target level.table. |
| QA-T2-18 | MEC-003-R14 removes director.weights; weights belong to level.table. |
| QA-T3-01 | Task 1 Step 3; MEC-001-R2: four start cells. |
| QA-T3-17 | MEC-003-R1/R2: 1-based quota 4 + floor((n-1)/3). |
| QA-T3-18 | MEC-003-R1/R3: 1-based tick 140 - 2*(n-1), minimum 82. |
| QA-T3-20 | MEC-003-R1/R2/R3: level zero fixture and old quota/tick are obsolete. |
| QA-T3-21 | MEC-003-R1/R2: level zero fixture and old quota are obsolete. |
| QA-T3-22 | MEC-003-R15/R16: introductions move to L6/L11/L12/L26. |
| QA-T3-23 | Task 1 Step 6; MEC-003-R1: last level is 30. |
| QA-T5-13 | MEC-003-R14/R15: family table replaces P0 unlock levels. |
| QA-T5-14 | MEC-003-R1/R15/R16: 1-based start and fence introduction at L6. |
| QA-T5-15 | MEC-003-R15: table-driven rock/fence shape tiers. |
| QA-T5-16 | MEC-003-R1/R4: 1-based director interval max(1600, 5000-120*n). |
| QA-T5-17 | MEC-003-R1/R4: invalid level-zero fixture; cap min(10, 2+floor(n/3)). |
| QA-T5-18 | MEC-003-R1: invalid level-zero fixture; equivalent cap exclusion remains covered by core tests. |
| QA-T5-21 | MEC-003-R15: maze begins at L26; L6 fixture cannot spawn it. |
| QA-T5-22 | MEC-003-R15: terrain begins at L11 and maxActive remains 1. |
| QA-T5-23 | MEC-003-R1/R15: invalid level-zero fixture and fence now begins at L6. |
| QA-T8-03 | MEC-003-R1 and Task 1 Step 6: labels consume 1-based levels. |
| QA-T8-05 | MEC-003-R1/R15/R16: banners consume 1-based levels and new introductions. |
| QA-T8-07 | MEC-003-R1: results text consumes 1-based levels. |
| QA-T8-08 | MEC-003-R1: results text consumes 1-based levels. |
- Replacement coverage: core balance, level, shapes, director, snake and game text/HUD suites assert P1 values without editing independent QA sources. QA-T2-17 remains its existing P2a skip; two existing todo cases remain.
- Final evidence: filtered normal suite 364 passed / 24 skipped / 2 todo in 7.65 s with three isolated thread workers; filtered heavy fuzz (200 seeds) has the same totals and exits 0. Typecheck and native-loader production build exit 0. A read-only review found no Critical/Important issues. The copied historical "To be copied" note is retained as a minor documentation artifact to honor the verbatim-copy requirement.

## 2026-11-04 - P1 Task 2 execution rulings
- Task 2: Ruling: use the real P0 `MIGRATIONS` name, as recorded in the P1 plan name mapping; export it publicly with the v2 APIs. No behavior change from the planned migration registry.
- Task 2: Ruling: retain the P0 `SaveData` field shape and a `save` overload for staged game/QA callers; partial P0 writes receive the new defaults in a complete v2 envelope. `SaveDataV2` is the full P1 interface. Cost if wrong: legacy callers could replace P1 fields if they construct a partial save instead of preserving the loaded object.
- Task 2: Ruling: retain a deprecated P0 `load(store, migrations?)` overload, merging custom migrations with the built-in v1 migration; it reads P0 fields and defaults the new fields because it has no balance rules. The required P1 `load(store, rules)` API validates every field. Boot now supplies the active balance slices; its regression test proved progression was lost without them. Cost if wrong: a future P1 caller using the deprecated overload would lose P1 fields on a later save; P1 callers must pass rules.
- Task 2: Ruling: minimally update Boot and the owned HUD/platform tests to consume v2; the plan omitted these existing integration callers. No gameplay behavior is added. Cost if wrong: startup could use the wrong save validation limits; the Boot integration test checks the active balance path.
- Task 2: Ruling: the owner's explicit instruction to execute Task 2 authorizes its planned MEC-003-R19 `run_start.entry` addition (`home` or `results`) for the P1 Results/Home metric. No further rules change.
- Task 2: Ruling: use native config loading and threads for Vitest, and native config loading for Vite, per the recorded Windows environment workaround; three test workers, sequential test/typecheck/build. No dependencies or npm script changes.

### P1 Task 2 obsolete independent QA cases (sources unchanged)
| QA test ID | Superseding plan/spec rule |
|---|---|
| QA-T6-01 | Task 2 save v2; MEC-008-R12 and section 3 add five default progression/loadout fields. |
| QA-T6-02 | Task 2 save v2; MEC-008-R12 empty-store defaults include all v2 fields. |
| QA-T6-03 | Task 2 save v2; MEC-008-R12 fresh defaults include all v2 fields. Fresh-copy behavior remains covered. |
| QA-T6-04 | Task 2 save v2; MEC-008-R12 round trips return the complete v2 data shape. |
| QA-T6-05 | Task 2 save v2; MEC-008-R12 current envelope version is 2, with new fields. |
| QA-T6-08 | Task 2 save v2; MEC-008-R12 migration continues through version 2 and adds its fields. |
| QA-T6-14 | Task 2 per-field validators; MEC-008-R12 resets only invalid fields, preserving valid score/sound. |
| QA-T8-15 | Task 2 save v2; MEC-008-R12 browser-store round trips return complete v2 data. |
- Replacement coverage: tests/meta/save.test.ts covers v2 round trips, migration, per-field recovery, clamping, checkpoint/loadout validation, envelope fallback and fresh defaults; tests/game/boot.test.ts covers active-balance loading; owned platform/HUD tests assert v2 shapes. The earlier Task 1 QA exclusions are no longer needed after the independent tester's update.

### Task 2 final review and scope rulings
- Final review: independent read-only reviewer found no Critical or Important issues; no code fixes required.
- Final: minor (deferred): round-trip nondefault values for every v2 field and all five log variants in additional tests; current tests cover the exact plan examples and the reviewer found implementation correct. Cost: less direct round-trip coverage for those combinations.
- Final: Ruling: reviewer did not run verification commands because the executor runs them sequentially to limit host memory; executor verified the full filtered suite, typecheck and build. Cost: no independent second execution.
- Final: Ruling: browser startup, console, rendering, mobile behavior and real-browser persistence were not checked; this meta-only task uses the requested command gates plus real-handler platform/HUD and Boot tests. Cost: browser-only issues remain for agy/owner QA.
- Final: Ruling: documentation review was left to the executor while edits were underway; checked required CODEMAP/CHANGELOG/STATUS updates and CRLF locally. The owner's Task 2 instruction authorizes the planned R19 field addition. Cost: no second documentation review.
- Final: Ruling: branch ancestry and git/dependency operations were outside reviewer scope; existing feat/p1-meta is retained and no commits, merges, pushes or installs were performed, as requested. Cost: integration remains the owner's next step.
- Final: Ruling: other P1 tasks, session lifecycle persistence, export and UI hint rendering remain out of scope; this task supplies pure helpers and the necessary existing Boot call adaptation. Cost: the new lifecycle behavior awaits later tasks.
- Final: Ruling: superseded QA assertions remain untouched; all eight IDs and their replacement rule are listed above and only those cases are filtered. Cost: unfiltered npm test remains red until the independent tester updates them.
- Final: Ruling: compatibility overloads and uppercase MIGRATIONS were deliberately excluded from the reviewer's judgment; the executor retains them for existing P0 consumers under the execution rulings above. Cost: P1 callers must use the explicit-rules API.
- Final: Ruling: unchanged code beyond HUD persistence and boundaries was excluded from review to honor the task's scope. Cost: unrelated defects are not assessed.
- Final: Ruling: malformed developer config, invalid typed gameplay inputs, unsupported cause keys and impractical counter overflow are outside the specified helpers' input contract; disk save/log data is validated, and core parseBalance owns config validation. Cost: direct callers violating typed/config contracts have no extra guarantees.
- Final: Ruling: frozen prototype and environment files were not read, honoring explicit restrictions. Cost: no prototype comparison; mechanic specs remain authoritative.

## 2026-11-04 - P1 Task 3 execution rulings
- Task 3: Ruling: use the Task 1 real-name mapping: top-level snake/dir/queue, derived quota (no stored need), spawnInMs/mazeCooldownMs. The ASCII quiet fixture uses spawnInMs = 1e9 because P0 counts down, whereas the plan's -1e9 describes an elapsed timer. Cost if wrong: fixtures could unexpectedly spawn hazards; helper and transition tests check the countdown.
- Task 3: Ruling: register required onLevelEnd callbacks in rock.ts/fence.ts/maze.ts, where the existing family objects are owned, using shared endTimedLevel; terrain owns its fade callback. Reuse the existing registry.ts FAMILIES/instancesOf/stepHazards unchanged. Cost if wrong: an instance could survive transition; boundary tests check non-solid cells and removal at 450/500 ms.
- Task 3: Ruling: retire the internal P0 addProgress helper in level.ts and resolve progress in snake.ts eating before calling transition.ts. The first implementation routed level.ts through transition.ts and created a registry-initialization cycle through family shapes; existing hazard tests reproduced undefined family entries. Keeping level.ts formula-only fixes that RED -> GREEN without changing public exports. Cost if wrong: existing internal callers would break; typecheck and the complete suite cover consumers.
- Task 3: Ruling: correct the plan's L5 event fixture to progress 4 before the final normal mango (quota 5), and levelTimeMs 6868 before its 132 ms step to assert a cleared duration of 7000. Drop the synthetic L30 need field because quota is derived. Cost if wrong: event boundary coverage would test the wrong step; literal payload and timing assertions pin it.
- Task 3: Ruling: update owned P0 level/mango tests for transition events, L30 win and no board-full win; supply a mango to the owned director fixture because ARCHITECTURE step 5 skips spawning with an empty slot (MEC-003-R13). The existing owned mango test now uses exportState for a mutable copy, retaining stateOf's required Readonly return. Independent QA sources remain unchanged. Cost if wrong: stale tests could hide regressions; replacement tests assert the approved rules directly.
- Task 3: Ruling: preserve the mapped P0 eaten counter and defer eatenInLevel counting, placement retries, timed rotten rocks and orbs to their planned tasks. Task 3 introduces/reset eatenInLevel, while its ASCII M/G formula already follows MEC-002-R4; no absent future-state arrays are fabricated. No mechanic spec changes. Cost if wrong: expecting later P1 mechanics before their tasks would fail; this task is deliberately scoped to Task 3.
- Task 3: Ruling: consume the regular mango before resolving level progress so a final-clear snapshot does not retain it on the head; no replacement is placed after runWon. A new L30 assertion reproduced the overlap RED -> GREEN. Cost if wrong: terminal board rendering would show an eaten mango; final snapshot assertions cover it.
- Task 3: Ruling: execute on the owner's existing feat/p1-reset-transition branch, leaving every change uncommitted and unmerged. Use native config loading for Vitest/Vite, threads (three normal workers, one heavy-fuzz worker), and sequential verification. No dependencies or protected-file edits.

### P1 Task 3 obsolete independent QA cases (sources unchanged)
| QA test ID | Superseding plan/spec rule |
|---|---|
| QA-T3-20 | Task 3 event interface; MEC-003-R7 adds biome/challenge/biomeChanged/clearedLevelTimeMs to levelUp and emits shrunk first. Exact P0 event equality is obsolete. |
| QA-T3-21 | Task 3 event interface; MEC-003-R7 extends levelUp. Golden overflow remains covered by MEC-001-EC1/MEC-003-R5 tests. |
| QA-T3-22 | Task 3 event interface; MEC-003-R7 extends the payload while MEC-003-R16 retains unlocked. Exact P0 event equality is obsolete. |
| QA-T3-23 | Task 3 run win; MEC-003-R6 ends the run on the L30 quota instead of discarding its progress. |
| QA-T4-20 | Task 3 removal of boardFull; MEC-001-R10 leaves mango null and keeps playing; MEC-003-R6 defines the only win. |
| QA-T5-14 | Task 3 event interface; MEC-003-R7 extends levelUp; the unlocked field remains present. |
| QA-T5-23 | Task 3 ARCHITECTURE step 5; MEC-003-R13 skips director spawning while mango is null. This fixture has no mango. |
- Runtime filtering excludes only these seven IDs; the existing QA-T2-17 skip and five existing todo cases remain. Previous Task 1/2 obsolete cases were updated by the independent tester before this branch and pass without filtering.

### Task 3 final review and verification
- Independent read-only reviewer: no Critical or Important findings; no deferred minor findings. The function-only snake/transition cycle follows the plan and is safe; level.ts stays independent.
- Final verification: native-loader filtered npm test: 464 passed, 8 skipped (seven obsolete QA plus existing QA-T2-17), 5 todo, 9.46 s; filtered test:fuzz: all 200 heavy seeds and the suite pass (54.57 s). Typecheck, native-loader build and diff whitespace checks exit 0.
- No mechanic spec changes, QA edits, dependency changes, branch changes, commits, merges or pushes. The owner requested keeping the existing branch uncommitted.

## 2026-11-04 - P1 Task 4 execution rulings
- Retained the real P0 RNG argument for `placeMango`, as recorded in the P1 plan name mapping. `mangoTick` accepts StepCtx and obtains its transient RNG from plain state. `rotTimeMs` implements the floored MEC-002-R4 formula; `rotMsFor` remains a compatibility alias.
- Retained P0 `MangoState.leftMs`; snapshots derive `ageMs`. The plan's age-based internal fixtures use `leftMs = totalMs - ageMs` instead. No timer behavior changes.
- Passed the existing StepCtx into `HazardFamily.onLevelEnd(s, ctx)` because a rotten rock must reset `leftMs` from the active `hazard.crumbleMs` configuration. Existing families ignore the added argument; no config or closures enter state.
- Preserved the eaten mango until replacement (or cleared it on the final win), so `placeMango` can detect entry into an empty period and emit `mangoDeferred` once. Clearing it before calling placement would suppress the planned event.
- Reserved initial snake cells with warnings in the deferred-placement test: the plan's non-snake-only warning picture frees tail cells before t=390, contradicting its expected failed retry. The corrected picture verifies t=140 deferral, t=390 failure without RNG, and t=640 success at (16,16). The 3000 ms no-mango director check invokes the real director directly so warning lifecycle and eventual snake death do not obscure the spawn gate.
- Updated owned core tests and state fixtures for the extended ate event, renamed counter, registry entry and R legend; independent QA sources are unchanged. The legacy fixture `eaten` option seeds both new counters; explicit P1 options seed them independently.
- Excluded only `tests/qa/task4-mango-placement.qa.test.ts` and `tests/qa/task4-mango-rot-lifecycle.qa.test.ts` from static checking: they construct permanent cell-only rocks or read removed `eaten`. All compatible cases in these files still run in Vitest. Keeping the production types strict avoids reintroducing removed P0 state.
- Used native config loading for Vitest/Vite, threads and maxWorkers 2, sequential verification, no dependency changes. The full filtered suite takes 14.68 s on this Windows host, above the plan's <10 s target; isolated worker startup is reported by Vitest. No unrelated runner/mocking refactor is included.

### P1 Task 4 obsolete independent QA cases (sources unchanged)
| QA test ID | Superseding approved plan/spec rule |
|---|---|
| QA-T3-10 | Task 4; MEC-002 section 7 adds progressGain/source to ate; the old exact payload is obsolete. |
| QA-T3-11 | Task 4; MEC-002 section 7 adds progressGain/source to golden ate too. |
| QA-T4-08 | Task 4; MEC-002-R3 renames eaten to eatenInRun and adds eatenInLevel; section 7 extends ate. |
| QA-T4-09 | Task 4; MEC-002-R3 renames eaten to eatenInRun; section 7 extends golden ate. |
| QA-T4-12 | Task 4; MEC-002-R6 enables rocks only from L12, and R7 makes them temporary with state/leftMs. This test expects a permanent rock at L1. |
| QA-T4-18 | Task 4; MEC-002-R6/R7 creates a timed rock only on enabled levels; this test expects a cell-only rock at L1. |
| QA-T4-22 | Task 4; MEC-002 section 7 requires progressGain/source, superseding the P0 exact event keys. |
| QA-T5-16 | Task 4; MEC-003-R13 returns before advancing the director when mango is null; its direct fixtures omit the mango. |
| QA-T5-18 | Task 4; MEC-003-R13 forbids the expected spawn from the fixture's null mango slot. |
| QA-T5-21 | Task 4; MEC-003-R13 forbids the expected maze spawn from the fixture's null mango slot. |

The owner-listed Task 3 exclusions remain: QA-T3-20, QA-T3-21, QA-T3-22, QA-T3-23, QA-T4-20, QA-T5-14, QA-T5-23. Those cases are being rewritten separately. No mechanic spec was changed.

### P1 Task 4 final review
- Independent read-only review found no Critical/Important issues. Deferred minor: the 14.68 s normal suite exceeds the plan's <10 s target on this host with the required two isolated threads; task handoff is permitted by the owner's exit-code completion gate. Future runner optimization must preserve game-test mock isolation.
- Review scope rulings: coordinator owns actual sequential test/typecheck/build/fuzz evidence (reviewer ran no tests); browser/phone and later UI feedback are outside this core task; energy/skills/orbs/rain remain Tasks 5/7; the 17 superseded QA cases remain untouched and filtered. Workflow scratch artifacts are removed before handoff, preserving the durable rulings here.

## 2026-11-04 - P1 Task 5 execution rulings
- Task 5 uses the real P0 top-level snake state and RNG wrapper recorded in "P1 plan name mapping". Orb candidate BFS uses cellBfsWall and the single isReserved list; orb spawning calls rngFrom(s.rng).pick in row-major order.
- The plan's file list omits snake.ts and transition.ts even though its implementation step requires eating and level-up hooks. Added the hooks in those existing owners; mango.ts supplies goldenEnergy after ate and before level-up. No mechanic spec changes.
- MEC-008-R9 requires the eating step to keep its current tick. Removed the old immediate tick assignments from eating and level-up; step 8 recomputes baseTickMs on the next playing ms. Level-up ends the ramp after levelUp; the eating hook then counts that mango without emitting a second rampEnded.
- Updated owned core tests for the approved checkpoint start tick, next-step tick timing, golden energy event and o legend. Existing normal-speed level-clear fixtures explicitly disable the ramp. Independent tests/qa sources are unchanged; no new obsolete QA IDs were found.
- Retained only the owner's known obsolete exclusions: QA-T3-10, QA-T3-11, QA-T3-20, QA-T3-21, QA-T3-22, QA-T3-23, QA-T4-08, QA-T4-09, QA-T4-12, QA-T4-18, QA-T4-20, QA-T4-22, QA-T5-14, QA-T5-16, QA-T5-18, QA-T5-21, QA-T5-23. Their superseding rules are listed in the Task 3/4 tables above; no QA tests or exclusions were added to repository config.
- Used the existing feat/p1-energy worktree; skipped branch creation and all commits/integration per owner. Adapted POSIX workflow bookkeeping to PowerShell scratch files. Native Vitest/Vite config loading, threads/maxWorkers 2 and sequential test/typecheck/build/fuzz avoid the Windows child-process and host-memory limits; no dependencies or npm scripts changed.
- TDD: the first targeted run failed on missing state/events/ramp timing; the new helper imports then failed because energy.ts/ramp.ts did not exist. All 22 Task 5 tests pass after implementation. Filtered npm test: 490 passed / 18 skipped / 5 todo; typecheck and native-loader production build exit 0.
- Runtime limitation: filtered npm test took 16.77 s on this host, above the plan's <10 s target. No unrelated test-runner or mock-isolation changes were made; the owner's completion gate is successful command exits.
- Heavy fuzz verification: filtered test:fuzz exited 0 with 490 passed / 18 skipped / 5 todo, including 200 seeds x 120 s; total duration 31.26 s.

### P1 Task 5 final review
- Independent read-only reviewer found no Critical or Important issues. Deferred minor: normal-suite duration 16.77 s exceeds the plan's <10 s target; runner optimization remains separate work. Cost: slower verification on this host.
- Final scope ruling: skills, Mango Rain, session orchestration, rendering/blinking and browser/phone behavior remain later-task or QA responsibilities. Cost: Task 5 command gates do not establish those later integration behaviors.
- Final QA ruling: the 17 owner-listed exclusions remain unchanged and no newly obsolete QA case was found. Compatible QA cases ran. Cost: unfiltered npm test remains red until the independent tester replaces the superseded cases.
- Final input-contract ruling: malformed manually restored states (injected L1 orbs, invalid ramp counters), untyped null options and invalid direct helper arguments remain outside the initialized/typed-state contract; no extra guards were added. Cost: tools that bypass the normal initializer must supply valid state and typed inputs.
- Final ordering ruling: retained the existing victory chain under altered tuning; no additional runWon-versus-rampEnded order is specified. Ramp count, termination and event uniqueness are preserved. Cost: consumers must not infer an unspecified ordering in custom low-quota configurations.
- Final evidence ruling: coordinator ran tests/typecheck/build/fuzz sequentially; reviewer ran no tests. Cost: no independent second execution. All requested command gates passed; no spec, QA, dependency or protected-file changes, commits or integration actions.

## 2026-11-04 - P1 Task 6 execution rulings
- Used the real top-level snake/queue state, cutTail signature and registry/RNG interfaces recorded in the P1 plan name mapping. No mechanic spec changes.
- Added the required applyMidRunUnlocks hook in transition.ts, the existing level-up owner omitted from Task 6's file list. It runs after levelUp and rampOnLevelUp, preserving the mandated event order and the original read-only saved bestLevel value.
- Corrected the plan's L2-to-L3 example: the actual checkpoint start emits rampEnded between levelUp and skillUnlocked (Task 5, MEC-008-R8 and ARCHITECTURE event order). The test includes this event instead of suppressing it.
- Updated owned registry tests for the added snipWall entry and removed S from the owned unsupported-legend cases. The snipWall collision test uses the existing P0 died coordinates (the previous head cell); the recast fixture uses a four-cell post-cut snake so the small circle remains safe. These are fixture adaptations, not gameplay changes; tests/qa is untouched.
- Implemented snip-wall level cleanup through onLevelEnd per MEC-003-R7/R8: temporary walls crumble and disappear during transition. Natural solid expiry emits one tailSnip skillEnded timeout per MEC-006-R16; Slow-mo duration stays frozen during transition. The family is non-director, breakable, reserved and a BFS wall through crumble.
- Loadout validation checks both indexed slots, including sparse arrays whose holes Array.some would skip, to satisfy MEC-007-R11. A failing sparse-array regression test preceded this fix.
- Used the existing feat/p1-skills-a worktree; skipped branch creation, commits and integration per owner. Native config loading, threads/maxWorkers 2 and sequential npm commands address Windows spawn and host-memory constraints; no dependency or npm script changes.
- No new obsolete QA cases found. Retained exactly the 17 owner-provided exclusions from the Task 5 rulings above; all compatible QA cases still run and no repository runner exclusions were added.
- Final verification ran sequentially: filtered npm test 521 passed / 18 skipped / 5 todo (13.81 s), npm run typecheck exit 0, native-loader npm run build exit 0, filtered npm run test:fuzz 521 passed / 18 skipped / 5 todo (200 seeds x 120 s, 25.97 s). The normal suite exceeds the global <10 s target on this host; no unrelated runner/mocking changes were made.
- Independent read-only review found no Critical or Important issues. Optional coverage deferred: orb/director timer independence under Slow-mo and patched unlock/slot tuning. Existing code uses the configured values and these suggestions do not block the owner's command gates. No browser/phone check is claimed.
- Final scope: only Task 6 delivered, with 32 new task tests and owned registry/legend expectation updates; no mechanic spec, independent QA, dependency, protected-file, commit or integration changes. CODEMAP, CHANGELOG and STATUS are updated with CRLF preserved.

## 2026-11-04 - P1 Task 7 execution rulings
- Context: P1 Task 7 (Shield + rubble, Mango Rain, skill fuzz). Mechanic specs unchanged; these are plan-level deviations only.
- Collision: the solid-cell stage uses `familyAt(s, x, y, 'solidAt')` (keeps the existing rotten-rock-first priority) and calls `shieldHit` when Shield is active and that family is breakable, instead of the plan's inline loop. Same behavior for non-overlapping cells.
- Bonk (MEC-006-R27): `shieldHit` sets `acc = -bonkPauseTicks * s.tickMs`; `s.tickMs` already equals `effectiveTick` for this step (step 8), and this avoids a snake.ts -> skills.ts import cycle.
- Level clear: `checkLevelClear(s, b, ctx, fromRegularMango)` in transition.ts is shared by regular and rain mangoes. The regular mango keeps its existing order (level check, then ramp counter); `eatRain` follows the plan (ramp counter, then level check).
- Plan test fixes: MEC-006-R27 queues the down turn after the break (queued before the first step, the turn is taken at once and the rock is never hit). MEC-006-R35 transition diff compares t = 1 with t = 449 instead of 999, because crumbling items (450 ms) are removed before 999 and would differ by design.
- Fuzz: P0 MEC-004 fuzz kept unchanged in tests/core/fuzz.test.ts; P1 tests added beside it with harness tests/support/p1fuzz.ts. Start energy is drawn from 0..50 as planned, but even seeds start at `energy.max`: with 0..50 only, Mango Rain (cost 80) was never cast in 40 seeds x 30 s, which would make the MEC-006-R32 fuzz vacuous. The steering bot aims at the nearest food, steers only when the turn queue is empty, and with Shield active sometimes aims at a solid cell so breaks happen. The level-up exercise assertion runs only in fuzz mode (20 x 10 s rarely clears a level). Placement checks use the state at placement time (snake before the move) because a new regular mango may legally take the cell the tail just left.
- Fuzz wall time: with 200 seeds x 30 s the fuzz file took 64.4 s (single worker, together with the unchanged P0 200 x 120 s fuzz), above the plan's 60 s limit, so P1 sim time per seed in fuzz mode is 20 s (seeds unchanged at 200): 58.3 s.
- Interim Task 6 tests that asserted "lands in P1 PR 7" (skills.test.ts, testing.test.ts) and the six-family registry expectations were replaced with Task 7 behavior.

## 2026-11-04 - Pure src/session module wires save, sim and run log (P1-D1)
- Context: P1 Task 8. Scenes need one owner for run start, carry-over, checkpoint unlocks, run end and the local run log.
- Decision: a pure `src/session` module (`createSession(deps)`) importing only the core and meta public indexes; time and seeds come in through `SessionDeps`. Phaser scenes call `session.frame(ms)` instead of `sim.advance`. The boundary test scans `src/session` and allows only those two imports.
- Rejected: wiring in Phaser scenes (not unit-testable, logic split across scenes); putting session logic in `src/meta` (meta must not import core).
- Task 8: Ruling: `processEvents(session, events)` is a test-only export of session.ts implemented via a module WeakMap of per-session handlers, so it runs exactly the `frame` code path without adding methods to the public `Session` interface.
- Task 8: Ruling: `startRun` reads `bestLevel`, loadout and carry first, then saves `carriedEnergy = 0`, creates the sim, allocates the run id, then applies MEC-008-R1 for the start level so any `checkpoint_unlocked` records carry the new run id. The save is written twice at start; observable state matches the plan order.
- Task 8: Ruling: the log is held in memory and flushed only at run end, pause and hidden (P1-D5); tests that inspect mid-run records call `pause()`/`hidden()` first. `runWon` applies MEC-008-R2 inside the run-end path. Calls to pause/hidden/quit/frame without an active run are no-ops; `snapshot()` without any run throws.

## 2026-11-04 - P1 Task 9 greybox scenes rulings
- Context: P1 Task 9 (scenes, HUD, skill input). Presentation and input wiring only; no gameplay rule changed.
- Ruling: `runFlow.flowTurn` never starts a run (ready/over turns are dropped); `GameScene` opens on `flowStart` (P0 countdown) after Home/Loadout/Results called `session.startRun`. `GameScene.flowKey` ignores Space/P/Esc in ready/over so a key cannot start a run. P0 tests for turn-to-start were replaced.
- Ruling: `skillKeys.FlowPhase` aliases the existing P0 `FlowStatus` type. `homeView` sorts checkpoints for the stepper; `stepCheckpoint` with no checkpoints returns 1.
- Ruling: feedback timings with no balance key (orb haptic 8 ms, cast haptic 20 ms, reject shake 200 ms from MEC-006 §8; tip duration = 2 x `ui.bannerMs`; blink half-period 200 ms) are named constants in the game layer (presentation only, not tuning), not new balance keys.
- Ruling: layout has no free row under the level bar, so the energy bar is a thin row directly under the board; skill buttons sit in the bottom corners beside the D-pad with the ramp hint (left) and next-checkpoint hint (right) under them.
- Ruling: keys with no spec text got plain English strings (`loadout.back` "Back", `skill.reject.busy` "Not now!", `banner.freshStart` "Fresh start!" per GDD, `hud.energy` "Energy {energy}/{max}"); P0 `TEXT`/`CAUSE_TEXT` helpers stay for existing callers. `cause.clear` text is "You cleared level 30!".
- Ruling: the orb first-time tip uses the save `bestLevel` captured when the HUD is created (after `startRun`); `startRun` only raises bestLevel to the start level, so `< 2` is equivalent to the pre-run check. Checkpoint banners compare `session.save().unlockedCheckpoints` length before/after each `levelUp`.
- Ruling: HudScene is ~340 lines (over the ~300 guide) to keep the whole HUD event table in one file; split candidate for P2.

## 2026-11-04 - P1 Task 10 playtest tooling rulings
- Context: P1 Task 10 (playtest tooling). No gameplay rule changed.
- Ruling: new balance key `log.sessionGapMs` = 600000 (10 min, positive integer) defines a playtest session for `summarizeLog.runsPerSession` (plan lead decision 3); the gate "replay ≥ 3 times" is read as first-session `runsPerSession[0] ≥ 4`.
- Ruling: `summarizeLog` counts each runId once (first `run_start` / first `run_end`); a new session starts when a `run_start` comes more than `sessionGapMs` after the previous `run_end`. Runs without `run_end` count in `runs` but not in shares; `runsWithSkill` counts started runs with a `skill_used`, while `skillRunShare` uses ended runs only. Shares are rounded to 3 decimals.
- Ruling: logs are summarized in the browser console through debug-only `window.__summarize` (plan lead decision 5, no new dependency). `HomeScene` imports `summarizeLog` from `src/meta` for this debug helper only. The clipboard failure fallback is a read-only DOM textarea (removed on blur or scene shutdown).
## 2026-11-04 - GitNexus code graph and test scope (owner)
- GitNexus 1.6.9 indexes the repo into `.gitnexus/` (excluded via `.git/info/exclude`, not committed). Agents check `status` and use `query`/`context`/`impact` at task start, and refresh the index asynchronously at task end. Reason: cheaper, more accurate code location than file scanning (AGENTS.md §2b).
- Always `--index-only`: keeps GitNexus from rewriting AGENTS.md/CLAUDE.md and `.claude/` (protected files, §8). `--workers 2` because the host's low-memory reaper kills heavy processes.
- Test scope: minimal targeted tests during work; full `npm test` + `npm run typecheck` only before commit or merge. Reason: the full suite takes ~15-17 s and was being run after every edit.
- Rules live in AGENTS.md §2c and §6b (ruleset 0.3.2).
## 2026-11-04 - P1 owner playtest feedback (owner)
- P1 exit gate sample reduced from 5 testers to 2 (owner: tester availability is limited). Data so far: 1 desktop log (13 runs) + 1 phone log (3 runs); owner re-tests after the fixes below.
- Level-up slowdown (approved rule change, MEC-003/MEC-008 to be updated): on level up the snake keeps moving, existing obstacles stay, the level banner shows as today. The tick is immediately multiplied by a tier factor and eases back to the new level's normal tick. Tiers by level reached: 2-5 none; 6-15 x1.4 eased over 1 s; 16-30 x1.6 eased over 1.5 s. While Slow-mo is active the slower factor wins (no stacking). All values in `config/balance.json`.
- Bugs from the playtest, fixed on their own branches: 4/13 desktop runs died at the wall after exactly 1260 ms on level 1; WASD felt delayed.

## 2026-11-04 - Level-up flow B implementation choices
- Context: Flow B (no level-up freeze, no crumble, slowdown tiers) left a few details open; the specs now state them (MEC-003-R7..R12/R22, MEC-006-R13/R17, ARCHITECTURE "Sim step order").
- Choice A: the tick accumulator is kept at a level up (assumption A in `docs/superpowers/plans/2026-11-04-levelup-flow-b.md`); MEC-006-R18 clamps it when the effective tick changes.
- Choice B: a run that starts at a checkpoint level gets no slowdown (assumption B in the same plan); the first spawn timer is `firstSpawnMs` at once.
- Choice: the director skips while the slowdown is active instead of using a summed timer, which keeps "first spawn `firstSpawnMs` after the slowdown ends" exact, also with an empty mango slot.
- Choice: rotten rocks keep their MEC-002-R7 lifetime at a level up (owner answer 1).
- Choice: the level-up banner uses `ui.bannerMs` (owner answer 2); `level.transitionMs` and its parseBalance guard were removed.
- Choice C (extra amended rules): `HazardFamily.onLevelEnd` and its MEC-004-R16 / MEC-012-R4 rules were removed; `busy` was removed from `skillRejected` reasons (MEC-006-R13, MEC-007); the `transitionEnd` event, `phase` and `transitionLeftMs` were removed (MEC-003).
- Consequence: Slow-mo and the slowdown use the larger factor (MEC-006-R17); MEC-012 (P2a, not built yet) now has no level-end fade.

## 2026-11-04 - P2a plan after level-up flow B (lead rulings)
- Context: the P2a plan (`docs/superpowers/plans/2026-11-03-p2a-framework-ground-tiles.md`) was written before flow B and used `onLevelEnd` and the level-end fade. The plan was revised; two points were not settled by the specs.
- FB-1 (lead ruling): the mud tile factor multiplies the flow B slow factor: effective tick = `round(baseTickMs × max(Slow-mo factor, level-up slowdown curFactor) × tileFactor)`. MEC-004-R7 named only Slow-mo as `slowFactor`; the MEC-006-R17 max rule is used as `slowFactor`. P2a Task 5 updates the MEC-004-R7 text. Reason: one slow factor (Slow-mo and slowdown never stack, as flow B decided), and mud keeps its "half speed" meaning in every state.
- FB-2 (lead ruling): the escape-check and bot timelines (MEC-004-R18/R19) use one fixed tick per search, read from `effectiveTick(s, b)` at the start, even while a level-up slowdown eases. The real tick can only get shorter in the search window; the per-family fuzz (I1-I7) runs through level ups to catch any gap. Reason: keeps the BFS simple and deterministic.
- Also (follows from flow B, not a new rule): tile patches have no level-end hook and keep their lifecycle across a level up (MEC-012-R4/EC9); the capClass director keeps the slowdown skip (MEC-003-R11); P2 design §20 item 3 is void.


## 2026-11-05 - P2a Task 1 rulings
- Convert `HazardFamily` to the state-level contract. Preserve existing per-instance algorithms as `InstanceRules`, composed by `defineFamily` in `hazards/family.ts`; descriptors retain no simulation state.
- Serialize `TimedHazard.spawnSeq` and `SimState.nextHazardSeq` to retain P1 cross-family update and snapshot order through clone/restore. Assign sequences with `addTimedHazards`; reject missing sequences instead of silently treating them as zero.
- Add optional `SpawnCtx.rng`: the director forwards its existing RNG; direct family calls default to `rngFrom(s.rng)`, preserving scripted RNG behavior.
- Preserve MEC-002-R7 rotten-rock collision priority through the single `solidFamilyWithPriority` helper. General composite queries retain registry order.
- Until Task 2 supplies update-time collision dispatch, `hitHead` throws if unexpectedly invoked; current families never call it.
- Leave the GDD MEC-012 row untouched pending lead approval.

## 2026-11-05 - MEC-004 L3: rule 3 applies retroactively (lead ruling)
- Apply MEC-004-R12 to every director family, including P0/P1 rocks, fences, mazes and terrain. Reject a candidate if its new BFS walls disconnect a previously reachable regular mango; an already unreachable mango does not block placement (L4).
- Consequence: existing seeded spawn sequences may change when a candidate fails rule 3. Terrain adds no BFS walls and remains subject to the owner-approved distance of 4 (MEC-004-R11).
- Flow B keeps every family instance through a level up (MEC-004-R16). P2 design section 20 item 3 is void; MEC-003-R7 is unchanged.

## 2026-11-05 - MEC-004-R17 smoke sample size
- Use 2 seeds with a 20-second run limit per family in the normal suite, the fallback authorized by P2a Task 4. Keep the full fuzz matrix at 200 seeds with a 120-second run limit and every-spawn escape checks.
- Reason: reduce the added smoke cost when the complete suite exceeds its 10-second target. Existing tests and Windows worker startup also contribute; this sample reduction does not guarantee that the whole suite meets the target.

## 2026-11-05 - MEC-004-R19 bot runs through Vitest
- The headless bot and death-cause report live in `tools/bot/` and run via `vitest run --mode bot` (`npm run bot:report`); no new dependency or runner. The bot uses one fixed tick per search read from `effectiveTick` (FB-2) and treats `levelUp` as an immediate clear (flow B has no transition).

## 2026-11-05 - P2a lead rulings carried to Task 9
- `HazardFamily.emitsIncoming` marks families that own or defer their own `hazardIncoming` warning, so the director stays silent for them (JSDoc on the flag).
- `SpawnCtx.rng` is required (not optional): every spawn caller supplies the stream explicitly, and spawnCtx fills it from the simulation RNG. This supersedes the Task 1 optional-rng note.
- Callers of `effectiveTick` stay head-tile-aware: they pass the head tile so MEC-012 mud slowdown applies only while the head is in mud.
- Full fuzz runs (`npm run test:fuzz`) and `npm run bot:report` happen only at the P2a exit, because of RAM limits; normal work uses the smoke sample.

## 2026-11-05 - P2b Task 1 rulings (lead, technical)
- `HazardFamily.causeAt` (TR-B5) applies to the collision death cause too: `resolveHeadCell` and `applyHeadHit` report `causeAt(s, x, y) ?? cause`, not only `solidCauseAt`. Otherwise fence-cell deaths in a gate would report `gate` and NPC deaths would always report `cat` (MEC-014 L4, MEC-015 R7).
- P2b families do not emit `hazardIncoming` in `spawn`; `emitsIncoming` stays unset and the director emits it (P2a MEC-004-R9). The plan's spawn sketches that call `ctx.emit({type: 'hazardIncoming'})` would duplicate the event.
- `bfsDistance` does not exist in `grid.ts` after P2a (only `reachable`); Task 8 adds it.

## 2026-11-05 - P2b Task 3 mover lifetime accounting
- Keep a JSON `lifeT` interval clock alongside the movement clock `t`. MEC-015-R6 lifetime starts on the first successful cell entry and is charged once per `cellMs`, including waits; the movement clock stays saturated during blocked retries. The draft charged lifetime before the first entry and on every 1 ms retry, which could expire an NPC early. Zero lifetime means one traversal, so `newMover` disables ping-pong in that case.

## 2026-11-05 - P2b Task 5 U-gate review ruling (lead)
- Gates own the U boundary and tagged mouth cells in `gate.shapes.U`; the P0 fence U stays unchanged. The gate U has a 2 x 2 interior and a two-cell-wide mouth: two gate cells cycle both mouth cells; one gate cell leaves the other mouth cell as fence. See MEC-014-R1/R10 and edge case 3. U-trap regressions must prove the closed mouth seals the interior and an exterior route exists through reopening (or the spawn is rejected).
- Gate warning validation uses the shared MEC-004-R13 fairness minimum; no separate 900 ms constant. Gate snapshots expose `GateView` instead of internal `GateInstance` state.

## 2026-11-05 - P2b spike review ruling
- MEC-014-R6: the escape-check horizon cannot foresee a level-up beat reset; this is safe because the reset starts down and warnings still precede any rise.

## 2026-11-05 - P2b bird rulings (MEC-016)
- MEC-016-R1 / L3: the reachable-in-time cost is a Dijkstra path cost where each step costs the base tick, times `mud.tickFactor` when the step leaves an active mud cell (the head's tile sets the next tick, as in `effectiveTick`). Slow-mo and the level-up slowdown are ignored. Grid helpers `pathCost` and `bfsDistance` take `cols, rows, isWall` like `reachable`, so `grid.ts` stays independent of `SimState`.
- MEC-016-R3: the replacement mango excludes the stolen cell (new optional `exclude` argument on `placeMango`), so "a new mango appears elsewhere" holds. Placement draws from the simulation RNG stream, like `mangoTick`.
- MEC-016 edge case 3: family updates run before snake movement within one ms, so a steal on the shadow's final ms happens before that ms's move. An eat in any earlier ms wins. R1's 600 ms margin covers this one-ms gap.
- MEC-015-R2: an L route draws `bend = 2 + rng.int(len - 3)` so both legs are at least 2 cells long. A route with len < 4 stays straight and skips the bend draw.

## 2026-11-05 - P2b bomb rulings (MEC-017)
- MEC-017-R2: the bomb's `blast` (area + countdown) is created at spawn, not at landing, so the area is reserved in every state including warn; the countdown is reset and starts at landing. `bfsWallAt` covers the bomb cell during warn and count only.
- MEC-017-R3 "at most once per blast": the update-time area hit runs only on the activation ms (the head can enter the area later only by a snake move, handled by `headHit = 'area'` in `resolveHeadCell`). `BlastState.hit` is set on both paths (the activation hit and, through the new optional `onAreaHit` family hook called from `consumeShield`, a head-entry absorb), and `headHit` returns null afterwards, so a Shield absorb is never followed by a second hit in the same window. This holds even if the tick shortens (level-up slowdown easing out, Slow-mo ending): the effective tick can be longer or shorter than the base tick, so "at most one snake move per window" is not guaranteed and the `hit` flag is the guard. `activeMs` is measured once at activation with `baseTickMs` (TR-B7).
- MEC-017: landing emits `dust` only, not `landed` (that event's `hazardType` is the P1 `TimedKey`).
- Fuzz harness: the blast area is head-only, so area cells (`bombArea` marks) are exempt from I1 but keep I3 (3000 ms warning while counting) and I6 (lethal on the activation ms).

## 2026-11-05 — Gate fence posts stay greybox squares (MEC-014 §8 deviation)
The P0 `drawFence` helper needs a HazardView and Palette and joins rails across neighbours; it does not fit timed gate fence cells, so `cycles.ts` keeps plain post squares until the P2b art pass.

## 2026-11-05 — P2c per-biome tuning: weights only, two WARNs left for the owner
Bot report L1-30 x 20 seeds (evidence in `docs/PLAYTEST.md`, "P2c tuning"). Tuned weights only: fence 2 -> 1 in L11-14 rows, coconut 2 -> 1 in L16-19 rows. Challenge rows keep their MEC-003 section 12 weights (no challenge level had 0 clears). Left as WARN: biome 4 coconut 100% of deaths (sole killing family, 12 of 22 deaths on the L20 challenge row; weights cannot fix it) and biome 3 fence 1 of 1 death (noise). Owner options: L20 coconut weight 4 -> 2 (tested: L20 clears 8 -> 15 of 20) or coconut parameter tuning. Board size: L25 95% and L30 88% reachable, L26-30 clear 36% vs L21-25 50%: no escalation (P2-D8). The bot report now runs with `--reporter=verbose` because Vitest hides passing-test console output; `reachableFreeCells` takes the balance for board dimensions (SimState has none).

## 2026-11-06 - Shield leaves no rubble (owner decision, MEC-006-R28)
Owner feedback: after Shield broke an obstacle, rubble appeared in the cell ahead of the head and going straight killed instantly, so the skill hurt more than it helped. Decision: Shield breaks the obstacle and is consumed; no rubble is created; the bonk pause (R27) stays. Applies to every break path (solids and movers). Supersedes the 2026-11-03 lead note that rubble is the skill price (MEC-006 section 11); the snip wall exemption is unchanged. Impact: `consumeShield` no longer places rubble; `shieldBroke` event drops its `rubble` field; the `rubble` family and `skills.shield.rubbleLifeMs` stay (inert family, still used to seed rubble in tests); MEC-002/004/006/013/014/015/017 and GDD section 6.3 text updated; tests updated.

## 2026-11-06 - Run start waits for the first direction input (owner decision, MEC-001-R2)
- Context: owner playtest log had 7 runs ending `wall` at exactly 1260 ms with 0 turns (head (8,8) facing right, 9 steps x 140 ms; sim time excludes the 1500 ms countdown). Players did not realise the snake moves on its own.
- Choice: after the run-start countdown the flow enters a `waiting` phase (pure `runFlow`, `FlowState.started`): no sim frame, no tick/director/timers, no `durationMs`. First non-reverse turn input (keys, swipe, D-pad) queues as today and starts play; straight starts too; reverse of the start direction is ignored; skill input ignored (MEC-007-R15). Pause/resume stay valid; a resume before the first input returns to `waiting`. Fresh run starts only, not level-ups (flow B). Provisional hint strings in `text.ts` (owner batch Q).
- Alternatives: longer countdown; auto-move with a visible arrow only; any key/tap starts.
- Consequence: MEC-001-R2, MEC-007-R9/R15, GDD section 3 flow updated; `ready` stays the idle pre-start status; QA flow tests send a first turn.

## 2026-11-06 - Character art: one reference character (capy) and agent-sprite-forge as an optional tool
- Context: Figma D2 heads look flat (no outline, 3 states). Owner wants livelier characters and proposed github.com/0x0funky/agent-sprite-forge (MIT): approved master still, per-action animation, atlas + JSON export.
- Choice: perfect one reference character (Capybara) on the shared 48 x 48 rig, then clone other skins on the same anchors (ART-001). Use the tool only on the owner's machine with Codex CLI / Grok CLI (no API key); static expression stills + Phaser tweens are the default motion route. Folder layout in ART-001 section 7.
- Alternatives: keep vector-only heads (cheap, flat); draw every skin separately; paid image/video APIs.
- Consequence: nothing is added as a dependency yet; any generated asset needs a human check and a licence note. Outline question (GDD 10.1 vs Figma D2) is open (ART-001 Q1).

## 2026-11-06 - Start P3 (capy) before the P2 exit playtest; capy drawn as layered SVG
- Context: P2 code is done and accepted; the P2 exit playtest needs owner time. Owner wants a good-looking game first and will return to the playtest later.
- Choice: owner-approved deviation from GDD section 11 order: P3 starts now, split into P3a juice, P3b screens, P3c capy; P3c first. Capy personality follows Figma (round eyes, smile) plus the GDD outline. The agent draws a layered SVG on the ART-001 rig; Phaser rasterises it with `load.svg` (no new dependency); motion by texture swaps and tweens.
- Alternatives: finish the P2 exit first; Codex image_gen raster masters (ART-002, now fallback); owner exports from Figma.
- Consequence: P2 exit (playtest, full fuzz) stays open in STATUS; spec docs/superpowers/specs/2026-11-06-capy-character-design.md.

## 2026-11-06 - D2 UI mockups live in the repo
- Context: owner provided UI mockups as a Claude Design artifact link (not Figma) for P3 screens; agents cannot rely on a private link.
- Choice: commit PNG snapshots (2x) plus the `.dc.html` sources and `canvas.json` under `docs/design/mockups/`, with `docs/design/UI-MOCKUPS.md` as the map and token list. Runtime `support.js` is not committed.
- Alternatives: link only (not reproducible offline); Figma export (no Figma file exists); PNGs only (loses exact numbers).
- Consequence: about 6 MB added to the repo; refresh steps in UI-MOCKUPS section 5.

## 2026-11-07 - P3-0 UI foundation: Phaser-native D2 port, self-hosted fonts, settings in save v3, P3 on version/v0.3
- Context: P3-0 builds the shared UI base for the D2 mockups. The owner wants the screens in Phaser, not as an HTML/DOM overlay. Fonts must not depend on a runtime Google Fonts request. Display and sound options must survive restarts. The v0.2 P2 exit is still waiting on the owner playtest.
- Choice: (1) P3 screens are a Phaser-native port of the D2 mockups (spec D1); a DOM overlay was rejected. (2) Fonts (Nunito, Lilita One) are self-hosted from the Fontsource CDN 5.1.0 as binary assets in `public/fonts`, not an npm dependency, with no runtime Google Fonts (D4). (3) Save v3 adds `settings` {sound, haptics, dpad, reducedMotion, boardTheme}; `null` means follow the OS (D7). (4) P3 work happens on `version/v0.3`, branched from `docs/p3-spec`, because the v0.2 P2 exit still waits on the owner playtest (owner 2026-11-07).
- Alternatives: DOM overlay for menus (faster to build, rejected by D1); Google Fonts link (network dependency, rejected by D4); fonts from npm (extra dependency, rejected); keep P3 on `version/v0.2` until the playtest passes (blocks P3 on owner time).
- Consequence: `src/game/uiTokens.ts`, `src/game/ui/` and `src/meta/settings.ts` are the new modules (CODEMAP); the P2 exit stays open in STATUS.
- Consequence: save v3 is not readable by v0.2 builds (same key `mango-snake.save`, same localhost origin). A v0.2 build treats it as a future version, loads defaults and overwrites progress. Back up `mango-snake.save` from localStorage, or run v0.2 on a different port, before the P2-exit playtest.

## 2026-11-07 - P3b-3 menus: D2 Boot/Home/Loadout/Results and Settings scene (rulings C1-C10)
- Context: P3b-3 ports the D2 menu screens to Phaser. Where mockups and specs disagree, the lead rulings C1-C10 in `docs/superpowers/plans/2026-11-07-p3b-3-menus.md` decide (spec wins).
- Choice: (1) Settings is a scene overlay with the contract `{overlay, returnTo}`; closing it emits `settings-closed` and returns to the caller. (2) Settings save immediately through `Session.updateSettings` (no Save button). (3) Loadout drops the mockup note line (C9); the "Start energy N" chip stays when carry > 0. (4) First-run definitions (C4, C5): Loadout skip stays (`showLoadout`); compact/first-run Home = no unlocked checkpoint AND no carried energy; the Results first-run Best chip is plain "Best N", the arrow to the marble machine is hidden until P4 (D8). (5) Results energy-saved card (C7): the marbles card slot shows "Energy saved: N" when N > 0. (6) Home settings button uses the sliders glyph per HomeD2; Settings switch and tile colours follow SettingsD2.
- Alternatives: keep the mockup note line (shrinks Loadout to 0.835, below the 0.85 floor); a Settings modal with a Save button; the marble-machine arrow on the first run (P4 screen does not exist yet).
- Consequence: `scenes/SettingsScene.ts`, `flow/settingsView.ts`, `flow/settingsApply.ts`, `flow/bootView.ts`, `flow/loadoutView.ts`, `flow/resultsView.ts` and `ui/menuMetrics.ts`, `menuLayout.ts`, `icons.ts`, `menuWidgets.ts` are the new modules (CODEMAP); the provisional strings (Shield and Mango Rain descriptions, Settings labels) and C1-C10 wait for owner acknowledgement in STATUS (lead).

## 2026-11-07 - P3b-1 board art lead decisions
- Context: P3b-1 replaces the greybox board with the D2 board art (six biome grounds, light and dark board themes, rocks, warning tiles, fences, hedges, mud/ice/rising stone, mango icon). The D2 mockups show light grounds for biomes 1-5 only, and biome 6 is already dark. Gameplay, snapshot shape and timings stay unchanged.
- Choice: (1) Dark board theme is derived: each light ground mixed 70% toward `#131D15` (the dark `bg`), edge colour white, grid white at 10%. Biome 6 keeps its own colours in both themes. Edge-vs-ground contrast must be >= 4.5:1 for every biome and theme (unit tested). (2) One rock type in core: hazard, rotten and snip rock = `rock` (0.82 of a cell), skill rubble = `pebble` (0.5); `boulder` (0.98) is implemented in `drawRock` but unused until a spec uses it. (3) Mango only: fish, bone and melon icons are skin art and wait for P4 (spec D8). (4) Board outline and screen background are unchanged; the mockup's cream ring and card belong to P3b-2. (5) Coconut lane band, bomb fuse and cats/chickens appear on the biome boards but are not in the P3b-1 scope; `movers.ts`, `blasts.ts`, `cycles.ts` and `shrink.ts` are not restyled here (follow-up P3b-1b if the owner wants it). (6) Approximations, because Phaser Graphics has no blur or CSS blob radius: rock blob = ellipse (aspect 0.92); hedge glow = one expanded translucent rounded rect; stone tile asymmetric radii = one radius; "!" and chevron are drawn as shapes, not Fredoka text/SVG. (7) Ice and mud warn shapes are not in the mockups (Tile only has mud, rise-warn and rise-up), so the existing drop (mud) and snowflake (ice) shapes are kept and only recoloured. (8) Hex literals are allowed only in `biomePalette.ts` and `boardParts.ts`; render files take colours from `BoardLook` / `PART` and sizes from cell fractions. (9) GameScene re-reads palette and reduced motion on `settings-closed` (A-R2).
- Alternatives: keep the greybox board until the owner supplies dark-theme mockups; port the coconut, bomb and NPC art in the same unit; hard-code colours in the render files.
- Consequence: `render/biomePalette.ts` and `render/boardParts.ts` are the new pure modules (CODEMAP); the dark theme and the rock mapping are owner-reviewable decisions (listed as blockers in STATUS); movers art is a follow-up.

## 2026-11-07 - P3b-2 in-run HUD and overlays
- Context: P3b-2 replaces the greybox HUD with the D2 look (GameD2, GameDpadD2, PauseD2, CountdownD2, BannersD2, SkillActiveD2) and investigates the phone log "1 run quit without run_end".
- Choice: (1) Quit root cause: pause Quit already ended the run (`session.quit()` -> `run_end` cause `quit`, MEC-003-R20); the orphan came from a run left without Quit (tab closed, reload, app killed). Fix: `startRun` ends a still-active run as `quit` (R6 carry, `run_end`), and `abandonedRuns(log)` lists `run_start` records without `run_end`; closing the tab still leaves only the MEC-008-R7 provisional carry. (2) D-pad hidden unless `settings.dpad` (GDD §3 "optional D-pad (setting)"; owner-visible change from the always-on greybox pad). (3) The HUD sound button is dropped: sound lives in Settings (P3b-3); the `M` key still toggles. (4) Settings overlay contract: Pause shows Settings only when the `Settings` scene is registered and launches `scene.launch('Settings', { overlay: true })`; Settings stops itself on Back and emits `settings-closed`; Pause re-enables its buttons and Hud re-reads sound, haptics and D-pad on that event and on Resume (`Session.updateSettings`, no `setDpad`). Skill keys are ignored while Settings is active; every vibration is gated on `settings.haptics`. (5) One banner queue per level-up (level-up card, challenge, biome, checkpoint, new-family hint), each `ui.bannerMs`, capped at `ui.hud.bannerQueueMax`; a new level-up replaces the queue. A run that starts on a challenge level shows its challenge card when the countdown ends (not under the digit). (6) HUD tuning moved from `HudScene` constants to `balance.ui.hud`; HUD chrome uses UI tokens only, so the HUD dark-mode listener is gone (the board dark theme stays P3b-1's). (7) Bottom chip priority: the speed-ramp "Warming up N" hint replaces the checkpoint chip while the ramp is active (MEC-008-R8) (superseded for L1 starts by the 2026-11-07 P3b-2 ramp chip display rule). (8) Not adopted from the mockups: tap-to-skip countdown (MEC-001-R2 fixed countdown), always-on shrink chip (shown only when the batch has `shrunk` with from > to, MEC-001-R4), marbles line, hill silhouette, dashed new-obstacle box.
- Alternatives: keep the greybox D-pad always visible; keep a HUD sound button; write `run_end` from `beforeunload` (unreliable on mobile).
- Consequence: `src/game/hud/*` holds the pure models and thin views (CODEMAP); new banner/pause/countdown/pill strings are provisional (owner batch); hazard "incoming" lines show as tips instead of the old top banner so they do not cut the level-up queue.

## 2026-11-07 - P3b-2 HUD ramp chip display rule
- Context: final review found "Warming up N" on an L1 start, where MEC-008-R8 says the ramp has no effect (the sim keeps `rampActive` true there).
- Choice: the HUD shows the ramp chip only when `rampActive && startLevel > 1` (the same rule as the countdown checkpoint card); an L1 start shows the checkpoint hint instead. Display rule only, no gameplay change.
- Alternatives: change the sim so L1 never sets `rampActive` (gameplay/spec change, not approved).
- Consequence: `HudSnap` gains `startLevel`; tests in `tests/game/hudModel.test.ts`.
- Note (2026-11-07): the greybox HUD's level-up white flash was dropped with the D2 HUD rewrite; level-up juice belongs to P3a.

## 2026-11-07 - P3a juice lead decisions
- Context: P3a implements every GDD 10.4 row except Marble machine (P4), on top of the P3b-2 HUD split.
- Choice: (1) Juice = pure mapper (`juiceMap.mapJuice`) + thin `JuicePlayer`; reduced motion and sound/haptics gating live in the mapper so they are unit-tested; the HUD is reached only through the `JuiceHud` interface. (2) Death sequence timing moved from `flow.deathCardDelayMs` to `juice.death.*` (total <= 1.5 s enforced in `parseBalance`). (3) `ui.haptics` replaced by `juice.haptics`; runWon plays one `biome` jingle instead of two `level` arpeggios. (4) Slow-mo tint stays with the HUD/board layers (`BannerLayer`); the mapper tints Shield only. (5) `JuicePlayer` batches haptics per event batch (last wins) because `navigator.vibrate` cancels the previous pattern. (6) Banner motion hook lives in `BannerLayer.next()`: its root container scales about (0,0), so the entrance is one counter tween k 0..1 with pivot compensation (`position = pivot * (1 - s)`) to keep the card centred; reduced motion = `scaleFrom` 1, `slidePx` 0, pure alpha fade of `juice.reduced.softMs`.
- Alternatives: per-event haptic calls; moving the pivot of every banner child; a separate reduced-motion player.
- Consequence: death lines are provisional strings (owner batch, OQ-D1); all feedback numbers are in `balance.juice`; see CODEMAP `src/game/juice/*`.

## 2026-11-07 - P3a known limits
- Context: P3a final review.
- Choice: accepted for P3a: (1) no checkpoint cue (flag/fanfare) when the full-clear of L30 unlocks a checkpoint; (2) a win waits `juice.death.totalMs` (1.4 s) before Results, same as a death, with no card. The death vignette is one cached white canvas texture tinted danger (smooth inset glow), replacing the stepped stroked rects.
- Alternatives: a dedicated L30 cue; a shorter win delay.
- Consequence: revisit with the P3 device pass (60 fps check) if either feels wrong.

## 2026-11-07 - Owner rulings on the GDD/P2 question batch
- Context: lead batched open owner questions (GDD §4/§8, OQ-B1..B6, OQ-C1..C5, tuning, strings).
- Choice: (1) GDD §4 session targets confirmed (run 3-8 min, full clear ~12-18 min). (2) Reason to come back: owner wants leaderboard + daily streak, parked until core gameplay and UI are finished. (3) OQ-B1/B2/B3 (gate, spike, NPC numbers) approved as-is: owner playtest felt fine. (4) OQ-B4/B5 (bird steal cost, bird only when reachable) closed with current behavior, no further development for now. (5) Still open, reviewed together with the P3 UI pass: OQ-B6 strings, OQ-C1..C5, L30 rock weight, biome 4 coconut / biome 5 chicken tuning, P3 strings, P3b-3 C1-C10, derived dark theme.
- Alternatives: none; owner decisions.
- Consequence: "provisional" removed from MEC-014/015/016 for B1-B5; parking lot updated.

## 2026-11-07 - Remotion route for pre-rendered capy clips (POC approved)
- Context: owner asked to try the Remotion setup (ART-001 Q6) for animation.
- Choice: Remotion renders the game's own capy SVGs (exported from `capyRig.ts`) into a PNG sequence, packed as a 10 x 9 sheet of 128 px frames (`public/art/capy-remotion.png`, 428 KB) and shown only on the debug art preview next to the tween capy. Owner approved the look. Board head stays tween-driven (reactive, a few KB, sharp at any size); Remotion is for showcase clips (win, skin unlock, store video).
- Alternatives: replace board tweens with sprite sheets (heavier, not reactive); raster AI frames (identity drift).
- Consequence: Remotion sources live in the owner's repo `D:/Working/Agent/remotion-showcase/src/capy/` (entry `src/capy/index.ts`, not committed there); export frames with 10% margin. Production use needs its own plan (generated sheet pipeline, size budget).

## 2026-11-10 - Save compatibility guards (v3 vs older builds)
- Context: save v3 shares the key `mango-snake.save` with v0.2; an older build treats v3 as a future version and overwrites it with defaults.
- Choice: `save()` refuses to write while the stored envelope is a newer version; `load()` keeps a one-time raw backup `mango-snake.save.v<N>.bak` before migrating an older envelope. No schema change.
- Alternatives: new storage key per version (orphans progress, needs a copy step); backup on every load (rewrites the backup with already migrated data).
- Consequence: the guard only protects builds that contain it. v0.2 builds do not have it until it is ported; keep backing up the key or use a different port for v0.2 until then.
## 2026-11-10 Remove the rubble hazard family
- Choice: delete `src/core/hazards/rubble.ts`, `Rubble` type, `CauseKey` `rubble`, `families.rubble`, snapshot `rubble`, `skills.shield.rubbleLifeMs`, rubble strings and drawing. `breakable` stays (still used by 9 other families).
- Why: Shield stopped leaving rubble on 2026-11-06, so nothing creates it; dead code and a dead balance key.
- Consequence: saves never persisted rubble, so no migration; tests that used rubble as a solid now use a snip wall.

## 2026-11-07 - UIFIX wave 2 (R6, R7, R9) sizing rules
- Context: wave 2 fixes D-pad placement, tap targets and the compact Loadout.
- Choice: (1) UIFIX-R6: the D-pad raise is capped at the chip row; final `dpadBottom` = 25 mockup px (the full +24 raise needs the chip row moved: owner choice, open). (2) UIFIX-R7: 48 px = 48 CSS px at the 360 px reference = 72 game px (`MIN_HIT`). (3) UIFIX-R9: the compact Loadout threshold uses the canvas CSS height (`scale.displaySize`), not the window height.
- Consequence: layout tests in `tests/game/hudLayout.test.ts`, `uiMinHit.test.ts`, `menuLayout.test.ts`.

## 2026-11-10 - UIFIX-R12 skill energy gauge instead of red cost text
- Context: the red cost number for unaffordable skills (JUI-04) was replaced by an owner decision.
- Choice: each skill button face fills like a tank, bottom-up, as `charge = clamp01(energy / cost)` (24 quantised steps, pure `chargeSegment` geometry); full = existing ready glow ring; cost number always `text.primary`. Fill token `TOKENS.hud.charge` `#97DB9B` (the menu logo mint, already in the palette) at alpha 0.7: light, and the dark icon stays >= 3:1 on it. Light mode only; dark tokens untouched.
- Alternative: red cost text only (rejected by owner: shows "not enough" but not how close the player is).
- Consequence: `SkillView.costShort` removed, `charge` added; `TOKENS.danger` kept for R14. Tests in `tests/game/hudModel.test.ts`, `gaugeGeometry.test.ts`, `uiTheme.test.ts`.

## 2026-11-10 - P4 return hook: challenges and skins; Capy skin is the skin platform
- Context: GDD 8.3 left "reason to come back" open. Owner answer 2026-11-10.
- Choice: players return for challenges (challenge levels / challenge content, details to be specced in P4) and for collecting skins. The Capy skin and its production guide (ART-003, `capyRig.ts`) are the base every later skin builds on. Daily bonus, leaderboard and streak stay parked.
- Consequence: P4 specs (MEC-009/010/011) start from challenge + skin loops; ART-003 code work "before the 2nd skin" is a P4c prerequisite. GDD 8.3 to be updated when MEC-011 is written.

## 2026-11-10 - MOT-1 widget feedback
- Context: plan docs/superpowers/plans/2026-11-10-motion-1-widget-feedback.md; spec docs/specs/features/2026-11-10-motion-1-widget-feedback-design.md.
- `tap()` takes a trailing optional `fx?: TapFx` (`{ visual, kind, navigates? }`) instead of a bare visual, because the wrapper also needs the kind and the navigate flag.
- Kind `card` needs half deltas, so `feedback.ts` builds one extra per-scene `createMotion` with `halfMotionCfg(balance.motion)`; its tween budget is separate (worst case 2 x `maxTweens`).
- No destroy-time `killTweensOf`: the adapter has no "forget target" call and killing would leak a `live` budget entry. The wrapper sets `dead` on the source `destroy` event and the short tween finishes harmlessly. Follow-up for MOT-0: a `motion.stop(t)`.
- The Settings knob slide uses `runSlide` (update-driven 0..1 progress from `scene.events` `update`), because the adapter has no progress tween and `scene.tweens.add` is forbidden in new code.
- Reject only covers cases the code can detect: `tapCard` on a locked card and `tapSlot` beyond `slotCount` (same state object). "Not enough energy" is not a Loadout edit concept.
- The Home `home-l1` link also gets `navigates: true` (it starts a scene like Play).
- Tests that build real HUD scenes (`hud.test.ts`, `task8-save-wiring.qa.test.ts`) now stub `ui/feedback` like `hudViews.test.ts` does, since the harness scene has no `sys.game.device`.
## 2026-11-10 - MOT-3 run-event feedback is derived render-side
- Context: hazard landing cells, snake turns and mango respawns are not sim events; the sim, its RNG and `session.turn` timing must not change (MOT-3-R5).
- Choice: `GameScene`/`HudScene` derive them from snapshot changes with pure helpers in `src/game/juice/derived.ts` and feed them through `JuicePlayer.handleBatch` as extra `JuiceInput` members (`landedAt`, `turned`, `mangoSpawned`). Rulings A1-A8 of the MOT-3 plan: `juice.events.landShakeFamilies` flags `rock` only; `mangoGrow` takes a fifth `from` parameter; `drawMango` takes the ready `grow` scale; `drawSnake` gets a `bulge` argument; `JuiceDeps.headCell` supplies the head for the win burst; extra config keys (`shieldBurstLifeMs`, `spawnPuffLifeMs`, `sparkleRingRadius`, `sparkleThickness`).
- Consequence: no new sim events and no new tween path; all numbers live in `balance.juice.events`.
## 2026-11-10 - MOT-4 two extra motion keys
- Context: The MOT-4 spec prose uses a bomb digit pop scale (1.2) and an 80 ms skill-ready alpha dip that its key table omitted.
- Choice: Add `balance.motion.digitPopScale` and `readyDipMs` with validators (pop scale in (1, 2), alpha floor in (0, 1)).
- Alternatives: Magic numbers in the draw code (rejected by the no-magic-numbers rule).
- Consequence: All MOT-4 numbers are tunable in `config/balance.json`.

## 2026-11-10 - MOT-4 score tick through motion.ease
- Context: `motion.countUp` writes the Text directly, and the P3a `HudTop.bump` kills tweens on that Text, which would freeze a count mid-way.
- Choice: Tick a proxy number with `motion.ease` (same cubicOut curve) and write the rounded value; `HudTop.bump` moves onto `motion.snap`; `Motion.rebase` keeps tween rest positions current after a HUD relayout.
- Alternatives: `motion.countUp` on the Text (rejected: kill-by-target conflict).
- Consequence: Every HUD motion on a target obeys kill-by-target; `countUpValue` and its tests are unchanged.

## 2026-11-10 - MOT-4 hit-beat key and snap primitive
- Context: `HazardView` has no id and MOT-0 has no generic "scale up and back" or "tween a number" primitive.
- Choice: Beat key = type + first cell (unique among live hazards); add `Motion.snap`, `Motion.ease` and `Motion.rebase` to the adapter.
- Alternatives: Add ids to the sim snapshot (rejected: sim change for a presentation need).
- Consequence: `HitBeats` plays one proxy per key through `motion.snap`; reduced motion plays none.

## 2026-11-10 - MOT-4 additive warnLeftMs on gate and spike cells
- Context: Gate and spike cell views exposed only `vis`, so a remaining-time pulse could not be derived from the snapshot.
- Choice: Add presentation-only `warnLeftMs` (via `cycleWarnLeft`) to both cell views; `HazardFamily.snapshot` now receives the balance.
- Alternatives: Infer remaining time in the renderer from frame diffs (rejected: not replay-safe).
- Consequence: No rule, state or determinism change; the field is derived.

## 2026-11-10 - MOT-2 menu flow
- Context: MOT-2 routes every menu change through one transition style (`goTo`) with entrances and a Results sequence on the MOT-0 adapter.
- `goTo` takes optional `before`/`after` hooks: Hud stops Game at the end of the fade (no empty board during it); `beginRun` launches Hud after `start('Game')`.
- Boot to Home uses kind `'start'` (fade only), not `'forward'`; ArtPreview gets the same fade.
- Game and Hud both run the camera `fadeIn` through `enter()` instead of a Hud layer alpha tween (R11); same cream colour, no per-object alpha.
- Home breath is computed in `update` from `pulseScale` (no tween API for an anti-phase squash); the Play pulse uses `motion.pulse`.
- Capy head, card and chips use `popIn` (Back.easeOut) for the "drop"; `captureGroup` nests QA-named objects one container level deeper (names unchanged).
- Settings groups use the origin as anchor (they only slide and fade), because the switch slide sets absolute knob x each frame; Loadout MOT-1 badge pops run after the groups moved their children.
- Results skip uses `tweens.killTweensOf` and local rest snapshots (the one allowed direct tween call); the best star gets its alpha restored when its pulse starts (pulse never touches alpha).
- Consequence: BootScene is exempt from the "calls enter" guard (runs once). During a pop entrance the group's hit area scales with it (about 240 ms); slide entrances keep hit areas final.

## 2026-11-10 - Never cache a Phaser camera across scene restarts (MOT-2 bug)
- Context: owner reported the app hanging when tapping Settings on the main menu. Reproduced in headless Chrome (CDP): the 2nd visit of any menu scene never left it and input stayed locked (`inp:false`).
- Root cause: `transitionFor` cached `scene.cameras.main` once per scene instance. Phaser reuses scene instances but creates a new main camera on every start, so the cached camera was destroyed and `camerafadeoutcomplete` never fired.
- Choice: `cameraPort(getCamera, rgb)` resolves the camera at every call; with no camera the fade completes at once. Regression test in `tests/game/transition.test.ts`.
- Consequence: rule for all scene-bound caches: key by scene instance only for objects that survive a restart (tweens host, registry); resolve cameras, inputs and display objects lazily.

## 2026-11-10 - Snake is the default head skin; capy kept as a skin (ART-003)
- Context: the character head was capy-only code. The owner wants the snake itself to be the default face, with the same animations, and later skins on the same base.
- Choice: `art/skins.ts` holds `SkinId` ('snake' | 'capy'), palettes and `activeSkin()` (returns 'snake'; P4 reads the save later). `capyRig.ts` keeps the shared anchors, eyes, mouth and expression table and builds per-skin ears/head. Snake: no ears, pill head, blue family of the snake body (outline = body colour so the edge merges), plus a forked tongue part and three tongue expressions (`idle_tongue`, `eat_tongue`, `dead_tongue`). Texture keys are `${skin}/head/${expr}/${size}`; capy SVGs are unchanged (hash regression test). Tongue timings live in `ui.capy` (tongueMs, tongueMinGapMs, tongueMaxGapMs).
- Why: keeps capy as the reference skin for ART-003 acceptance and avoids a rewrite at the 2nd skin; ART-003 says skins change shapes and colours, never anchors.
- Consequence: file names `capy*.ts` and `ui.capy` stay for now (renaming is churn); only the active skin is preloaded, except `?debug=1&artPreview=1` which preloads all skins.

## 2026-11-10 - Snake head look: do not reuse the capy muzzle
- Context: the first snake skin reused the capy oval muzzle and nostril pair and read as a blue hippo in headless-Chrome screenshots (no subagent could view it).
- Choice: the snake skin has its own skull path, lower-jaw patch (clipped), two close nostril dots, forehead diamond, longer tongue (stroke 1.9) and a coil body. Eyes and mouth stay the shared ART-001 anchors; nostrils and muzzle belong to the skin (ART-003 only fixes eyes and mouth).
- Consequence: visual checks of art need a screenshot pass (dev server + headless Chrome over DevTools, see the 2026-11-10 stale-camera entry).

## 2026-11-10 - D3 "Juicy" replaces the D2 look; one light theme
- Context: owner feedback: the game does not look casual and reads as sloppy on every screen; the D2 mockups themselves are not casual enough. Three direction sketches were shown (A glossy/chunky, B flat/minimal, C cozy orchard); the owner chose A.
- Choice: new visual language D3 (spec `docs/specs/features/2026-11-10-ui-d3-juicy-design.md`), designed for 360x640 first. Widgets are painted with Canvas2D into cached textures (skin kit) because Phaser Graphics cannot draw rounded gradients or gloss, and a pre-drawn PNG atlas needs an art pipeline and is hard to tune. The UI and board always render light; the OS colour scheme is no longer read and the Board theme setting is removed (the save field stays, ignored, no save version bump).
- Consequence: the D2 mockups stay as a layout reference only until U0 rewrites `UI-MOCKUPS.md`; D2 tokens are removed as screens migrate (U1..U5). No gameplay rule or balance number changes.

## 2026-11-11 - D3 boards approved; U3 rulings H1..H6; fixed terrain spec approved
- Context: owner eye-checked the D3 boards (`docs/design/mockups/d3/`) and reviewed the U3 plan rulings and the fixed terrain design.
- Choice: "D3 boards approved" (U3..U6 gate open), including the board decisions in STATUS (D-pad checkpoint chip, first-run Results ends with `TEXT.start`, marble.html keeps its own CSS). U3 rulings H1..H6 accepted as written in `docs/superpowers/plans/2026-11-11-ui-d3-u3-boot-home.md`. Fixed terrain spec `docs/superpowers/specs/2026-11-11-fixed-terrain-design.md` approved with its defaults: TER-R7 invulnerability only after a Shield hit on terrain; the lead draws the 12 templates and the owner reviews them on a picture board; built after UI D3.
- Consequence: U3 execution starts; terrain needs a mechanic spec (MEC-019) and a plan after U7.

## 2026-11-11 - D3 layout unit: 360-wide board px, converted with d3()/d3m()
- Context: D3 boards are drawn 360 wide; the existing `ui()` converts the D2 390-wide mock unit. U3 used board numbers with `ui()`, so Home was 8% small and shifted left.
- Choice: D3 tables stay in board px (360 wide). Convert with `d3(px)` (canvas px) or `d3m(px)` (to a 390 mock size for widgets that call `ui()`), and read the canvas height in board px with `d3Height()` (src/game/ui/layout.ts). Old D2 screens keep `ui()` until they migrate.
- Consequence: every U4..U6 D3 layout uses `d3`/`d3m`/`d3Height`; a test pins PLAY centred at 270 canvas px.

## 2026-11-12 — D3 U4b board art rulings (lead)
- B1 one `BoardLook` per biome from `TOKENS.d3` (no theme, no grid); hazard outline `edge` = `woodEdge` = rock outline. B2 snake outline in every biome (dark set 1-5, light set 6). B3 capy face keeps `headCellScale` 1.2 inside the 1.4-cell head disc. B4 head stays 1.4 cells: it reaches 0.3 cell into the next cell, under half of a hazard symbol. B5 biome sweep keeps `groundA`.
- Hazard fill colours keep their D2 values (moved to `TOKENS.d3.board`); only outlines were added/recoloured. Hedge outline is dark (white failed 3:1 on light cells). Mango body 0.86 cell, outline 1.0 cell, ripeness arc radius 0.56 cell (outside the outline).

## 2026-11-12 - One head size for every character (D3-R12 amended)
- Problem: the D3 head disc (fixed 1.4 cells + outline, about 1.6 cells) was wider than the capy face (1.2 cells), so a blue ring showed around the face.
- Decision (owner OK 2026-11-12): the face sprite is the head. The only head size is `ui.capy.headCellScale`; the disc is derived from it (`SNAKE.headFit` 0.9 of the face at full gulp) and stays behind the face for every skin. Test: `tests/game/snakeHead.test.ts` (D3-R12). ART-003 step 6 records the rule for new skins.

## 2026-11-12 - Pre-U4c owner review: snake face, head size, skill gloss, PLAY sweep
- Owner eye-check: in-game head smaller than the body; Home snake face less detailed than the board; affordable skill buttons had a full green rim and white gloss corners; PLAY sweep too fast and harsh.
- Decision (lead, visual): the snake skin face follows the D3 Home board, not the ART-003 egg skull: oval skull, white sclera behind the pupils, light muzzle oval, top gloss, no nostrils or diamond (capy skin unchanged). `ui.capy.headCellScale` 1.2 -> 1.6 because the visible skull is ~0.88 of the 48-unit image, so 1.2 drew a ~1.05-cell head next to a 0.96-cell body. The skill rim gauge shows only while a skill is not affordable (board GameLocked). Skin gloss is clipped to the face; the skill gloss uses the board `.skill::before` inset. PLAY sweep: 1100 ms smoothstep, once every 2 pulse periods (`motion.d3.sweepEveryPulses`), soft-edged band.

## 2026-11-12 - UI D3 U4c rulings (steer feedback, first-input hint, value changes)
- C1 (lead): "accepted" = the sim queued the turn (`Session.turn` returns the `queueTurn` boolean); a refused turn (reverse, repeat, full queue, sim not playing) shows no chevron.
- C2 (lead): the swipe trail is drawn in canvas coordinates from `pointer.x/y`, only for a pointer that started on the board.
- C3 (lead): D-pad mode hides the finger hint, like the hint text (no hint slot).
- C4 (lead): the finger glyph is Graphics, no new asset; U6 may replace it with the redrawn icon set.
- C5 (lead, final review): the mango bar full flash (D3-R27) fires at the level-up reset (quota falls) and on reaching 1 (final win), because level-up happens in the same sim step as the eat, so the HUD never sees a full bar.

## 2026-11-12 - UI D3 U5 rulings (overlays + Results)
- Plan rulings: U5-R1 (owner) bigger pause glyph, bars 7 x 22 mock px. U5-R2 (owner) hazard "incoming" warnings are strip banner cards queued with `enqueue`, never resetting a running queue. U5-R3 (owner) Results is a pink ribbon over one panel on blue rays, "Play again" primary 72 px and "Home" light pill, round Home icon removed. U5-R4 no capy head above the Results card. U5-R5 checkpoint, energy and next rows live inside the panel (`resultsLayout` replaces `resultsColumn`); empty rows are absent. U5-R6 first run adds the one-line help text. U5-R7 countdown checkpoint chip plus a small ramp label. U5-R8 without a last start level, Home takes the primary slot.
- Ledger rulings: missing skin tones (gold/butter/mint/skillA/skillB) use the nearest D3 tone instead of new tokens. Task 1 browser check was headless (`tools/qa/shot.mjs`); device check goes to the owner. No task reviewer for the docs-only evidence commit. First run plus a new checkpoint shows no first-run tip (checkpoint row precedence).
- Deviations from the plan, board is authority: the countdown chip is light (white), not butter. PAUSE_MOCK uses gap 0 and subtitleMt 6. Skill pills are solid skill-colour chips below the strip (board has white bordered chips in the strip row) to keep UIFIX-R1/R2 occlusion safe. Strip cards use the light panel with a tinted icon (no butter/mint tones). Slot-B pill text is ink and the up/warn icons are darker for D3-R2 contrast (white on orange was 2.4:1). Board-px metrics use `d3()`/`d3m()` units.
- Consequence: pill and card styling can be restyled later; a first-run player reaching L10 misses one help line.

## 2026-11-16 - D3 boards approved (owner)
- Choice: owner approved the D3 boards (`docs/design/mockups/d3/boards.html`) on 2026-11-16, closing the U0 owner gate retroactively for U3..U5 and opening U6.
- Consequence: U6 (Loadout, Settings, icon set, selected state, dead D2 token removal) is planned next; boards stay the visual authority.

## 2026-11-16 - UI D3 U6 rulings (Loadout, Settings, icons, ring)
- Plan rulings (owner approved R4 and R9 on 2026-11-16): U6-R1 one icon stroke token 2.6 for menu and HUD icons. U6-R2 selection ring is a separate cached texture (4 px, mango yellow) with a 2 px lift, not a skin state. U6-R3 slot and disc tones follow the skill (`SKILL_TONE`; empty and locked = off). U6-R4 "Start at L" chips only on tall canvases (hm >= 700), none on the short board. U6-R5 tall boards give spare height to the card block, Go pinned to the bottom. U6-R6 Settings caption sits under the real panel bottom. U6-R7 toggle = bar track (primary/off cross-fade) + round knob, MOT-1 slide kept. U6-R8 overlay Settings uses the same dim-ray background as full screen. U6-R9 locked card at alpha 0.85, no cost or pick chip. U6-R10 token guard fails on any unread TOKENS key (d3 whole-object subtrees excluded). U6-R11 banner queue is a pure model (`bannerQueue.ts`).
- Ledger rulings: T6/T7 ran on a standard model with judgment on partial scene blocks. Task 5 `baseH 640` key accepted (slack only above 640; U6-R5 is authority). Task 7 OFF track = tone off + state rest (plan named a nonexistent off state). Lead verified a 1-line test-only fix by diff, no re-review.
- Consequence: D2 dark theme and board theme card are gone (D3-R3); the overlay hides the paused board behind opaque rays; U7 audits the texture key budget (<= 120).

## 2026-11-16 - MEC-019 fixed terrain
- Owner decision 2026-11-16: build fixed terrain now, before UI D3 U7. Spec `docs/specs/mechanics/MEC-019-terrain.md` (rule IDs `MEC-019-R<n>`, not `TER-R<n>`); plan `docs/superpowers/plans/2026-11-16-fixed-terrain.md`.
- FT-1: the existing family `terrain` is the rising ground (cause `ground`, `balance.terrain`); the new feature uses family key `fixedTerrain`, balance block `fixedTerrain`, state `families.fixedTerrain`; the death cause is `terrain`; `config/terrain.json` keeps the spec name. Why: name clash found in code.
- FT-2: templates live on `balance.terrainSet` (optional), attached by `withTerrain(balance, json)`. Why: `restoreSim` and every clone already carry the balance; the state stays small; a balance without it runs as before.
- FT-3: the variant comes from a hash of the run seed and the segment index, not from the sim RNG stream. Why: keeps the determinism contract and every seeded test unchanged.
- FT-4: new rule R15, no template tile on the outer ring. Why: MEC-018 waits while another family holds a ring cell; permanent terrain there would block the shrinking board forever.
- FT-5: new rule R16, a template on a level with coconut weight > 0 leaves at least `fixedTerrain.minFreeLanes` (8) fully free rows plus columns. Why: coconut lanes need a free row or column.
- FT-6: R11 is checked as: every free cell belongs to a fully free 2 x 2 block. Why: simple, symmetric, rules out 1-wide corridors and dead ends.
- FT-7: a warning cell turns solid only when its timer is over, no snake cell is on it and no other family reserves it; at a change, orbs and rain mangoes on new cells expire and a regular mango on a new cell is placed again. Why: hazards survive level ups (MEC-004-R16); a mover must never be frozen inside new terrain.
- FT-8: the `Map: <name>` banner shows only when the template changes (not on the challenge-level variant switch, not at run start). Why: the challenge banner already fills that level up.
- Implementation facts: the `fixedTerrain` family keeps `breakable: true` with a no-op `onBreak` because the MEC-006-R24 registry test requires `onBreak` on every breakable family; a Shield hit on fixed terrain is handled by the breach branch in `resolveHeadCell` before the generic Shield branch, so the no-op is never reached on a head entry. Invulnerability is a plain timer in the sim state: it persists across a level up and is not reset by it. The first template `b1s1` (Orchard Row) is left-right symmetric: 2 distinct variants, the other 11 have 4.
- Test scope: the bot-run terrain fuzz (`tests/core/fixedTerrainFuzz.test.ts`, 13 levels x 3 seeds) runs only in fuzz mode, `npx vitest run --mode fuzz tests/core/fixedTerrainFuzz.test.ts` (14/14 passed, 6 min 28 s on 2026-11-16); the determinism test stays in the normal suite.
- Open (design section 5): invulnerability after a Shield hit on a normal hazard stays off until the owner decides.

## 2026-11-16 - Banner band above the board (BAND-R1), crumbling fence stall
- Context: owner playtest: banner cards cover the top board row (UIFIX-R1 put the strip on the top 1.5 rows; up to 4 cards x 1.8 s at a level-up), and every terrain change from L7->L8 on stalls the game for seconds.
- BAND-R1 (owner chose "push the board down", trial pending the owner's eye-check; branch `fix/banner-band`): the strip is a 30 px band (360-wide px) between the mango row and the board, 7 px above the board so the card stays off the board frame. The board sits 30 px lower (`D3_RUN.band`). On canvases shorter than 670 board px the square shrinks and stays centred (318 px at 640, about 6% smaller cells) so the larger bottom group (D-pad) still fits; the size does not depend on the D-pad setting. Cards slide in from above. Supersedes the "top 1.5 rows" part of UIFIX-R1.
- Not changed: skill pills still sit on the top board rows under the band; tail-less tips still sit inside the board bottom. Owner to decide.
- Alternative: draw the cards over the HUD top band (no board move, hides level and score for 1.8 s).
- Stall root cause (measured, `tmp/qa/perf/`): Phaser `fillRoundedRect` does not clamp the radius. A crumbling fence post shrinks below twice its fixed corner radius, the path self-intersects and earcut (`splitEarcut`) takes 1-3 s per frame; with `maxFrameDeltaMs` the 450 ms crumble stretches to many seconds. Rocks crumble as ellipses, so L3 and L6 changes were fine. No per-run accumulation was found (objects, tweens, timers, textures, heap flat over L1-L12). Fix: `boxed()` clamps the radius and skips empty boxes.
- QA handle: with `?debug=1`, `window.__game` is the Phaser game (headless drivers: `eval:window.__game.registry.get('session').debugSkipTo(8)`); the headless tap on the debug "+1" button still does not register (cause not investigated).
- BAND-R1 update (owner approved the board push 2026-11-16, asked for a small clear gap): the board sits 36 px lower; the band ends 11 px above the board (7 px frame + 4 px clear) and starts 3 px under the mango row. Board 312 px at 640, full 340 px from 680 board px up.

## 2026-11-17 - Pre-MEC-019 SimStates are unsupported
- `restoreSim` does not default `fixedTerrain`, `invuln` or `terrainSeed`. Every caller restores states made by the current `createSim` (tests, fuzz, fairness timeline); no saved or fixture state predates MEC-019. Old states are not supported; add defaults with a test if one ever appears.
- `terrainCrumbleMinScale` (balance `ui`) replaces the render constant for the smallest crumbling fence post.
## 2026-11-16 - P4a skins before the economy (owner)
- Context: the owner wants skins planned now on the capy rig, with a livelier Characters screen than the flat `SkinBuyD2` / `SkinsD3` boards.
- Choice: P4 splits into P4a (MEC-011 skins, coins, shop) and P4b (MEC-009 marbles, MEC-010 machine and wheel). In P4a coins come only from a `?debug=1` grant (GDD 8.2 unchanged). First batch: Snake, Ginger Cat, Pup, Tuxedo Cat (Common 300), Capybara (Rare 800, eat sparkle + leaf trail); no Epic yet. Characters screen = direction A (stage + shelf) of `docs/design/mockups/d3/skins.html`. Buy equips at once, no confirm dialog. P4a code may start before the P3 exit. Design: `docs/superpowers/specs/2026-11-16-p4a-skins-design.md`.
- Alternatives: economy first (machine is the riskiest part, skins arrive late); runs pay coins directly for now (GDD change, rebalance later); unlock by milestones (second unlock path).
- Open for P4b: the D2/D3 marble mockups use slots `2 / WHEEL 15% / SKIN 5% / 5 / 2` and a wheel multiplier, GDD 8.2 says `10 / 25 / Mystery / 25 / 10` with no wheel; the owner must pick one before MEC-010.

## 2026-11-19 - Owner rulings batch (lead questions, chat)
- Context: lead batched the gate-level owner questions (STATUS "Owner questions", owner backlog 2026-11-17, P4b open item). Owner answered "ok" to every lead recommendation.
- (1) Home with one PLAY button: approved as recommended. PLAY starts at the highest unlocked checkpoint with the last loadout; "Play from L1" and the skill pick move to a small secondary control (not removed), so energy farming from L1 (GDD §12 hypothesis 3) stays possible. Start Energy chip leaves Home. Needs a spec impact pass (GDD §3, §3b, §6.4, §10.3; MEC-007; MEC-008) before code; scheduled after U7.
- (2) P4b marble slots: GDD 8.2 wins (`10 / 25 / Mystery / 25 / 10`, no wheel). The D2/D3 mockup wheel goes to the GDD Parking lot. Closes the P4b blocker of 2026-11-16.
- (3) P2c OQ-C1..C5 provisional defaults confirmed as written in `docs/superpowers/plans/2026-11-04-p2c-shrink-challenge-tuning.md` (shrink cooldown 20000 / weight 2 from L27; "Challenge: <name>!" + star; challenge changes only interval x0.8 and cap +2; P2 exit playtest 2 testers, >= 30 runs, >= 10 reaching biome 4; OQ-C5: the lead tunes config-only with a bot report and re-tests, owner decides only if two tuning rounds fail).
- (4) Invulnerability after a Shield hit on a normal hazard: no (unchanged; only after a Shield hit on terrain, TER-R7).
- Process: Superpowers is not installed in the cloud session; owner approved running design -> plan -> TDD -> verify manually (AGENTS §4).

## 2026-11-19 - Invulnerable blink as one composite (owner bug "odd round dots")
- Context: owner saw round dots under the snake body (reported as "Invisibility"; there is no such skill, it is the MEC-019-R7 invulnerable blink after a Shield break). Root cause: `setAlpha(0.45)` on the snake Graphics and the capy face image fades every shape on its own; the overlapping strokes, joint discs and the head disc under the face add up and show as dots and a ring.
- Choice: below full alpha, `applySnakeFade` draws the opaque snake layer and the capy face into a board-sized RenderTexture (`snake-fade`, placed right after the face in the board container, so the board mask and layer order hold) and fades that texture; at full alpha nothing extra is drawn. `CapyHead.setAlpha` removed. Spec R7 numbers unchanged.
- Alternatives: blink by visibility on/off (no fade, and reduced motion would hide the snake for the whole timer); fake transparency by mixing snake colours toward the ground (the checker would not show through; the face image cannot be lightened by tint).
- Evidence: headless crops before (`tmp/qa/eyecheck-2026-11-19/INVULN-closeup-*`) and after (`tmp/qa/invuln-fix/crops.png`).

## 2026-11-22 — P4a skins (MEC-011) implementation choices
- Context: building MEC-011 on `feat/p4a-skins` across save v4, the shared SVG rig, Home, Characters and GameScene.
- Choice: (1) Home Characters entry is a round icon button (`face` icon) left of Settings (`homeRects().characters`, 8 mock px gap; Home top row shifted up 3 mock px on the short 640 board so all controls keep clear spacing). (2) Only `snake` and the equipped skin preload at boot; Characters lazy-loads the rest via `ensureSkinTextures`. (3) Each non-default skin defines an explicit `SKIN_BODY` set including `outlineStorm` for biome 6 so every skin passes the D3-R2 board contrast test. (4) Rare skin particles live on a dedicated `layers.skinFx` directly above `ground` and below `terrain` and `hazards` (R24), with colours in `TOKENS.d3.skinFx` to satisfy `tokenGuard`. (5) `skinFxEat` and `skinFxTrail` both use the `update(time)` clock and check `this.flow.status === 'playing'` so leaves stop during countdown/pause.
- Alternatives: preload all 5 skins at boot (slower startup); draw skinFx on `layers.effects` above hazards (violates R24); derive body colours automatically from head palette (failed contrast predictability across 6 biomes).
- Consequence: Characters opens immediately with the equipped skin and fills in the other thumbnails as they finish loading; adding future skins only adds data rows in `balance.json`, `skins.ts`, `capyRig.ts` and `text.ts`.

## 2026-11-23 — D4 "Duolingo Modern" Hybrid UI & `happy-dom` devDependency
- Context: Senior UI/UX audit found D3 "Juicy" suffered from glossy/sunburst clichés, over-saturation, broken signifiers, container bloat, and rigid Phaser-canvas menu layouts.
- Choice: (1) Adopt D4 "Duolingo Modern" Hybrid architecture: Vanilla TS + Modern CSS DOM overlay (`#ui-root` sibling to `#game`) for meta menus + overlays; Phaser retained for gameplay board, snake, VFX, and in-game HUD (harmonized in D4-P5). (2) Split rollout into 5 phase specs (`D4-P1`..`D4-P5`), independently audited by UI/UX critic, Phaser architect critic, and Claude Code CLI. (3) Add `happy-dom@^21.0.4` as a `devDependency` for DOM unit tests (owner-approved 2026-11-23); opt-in per file via `// @vitest-environment happy-dom` so the global `node` environment stays fast and untouched. Rejected: `jsdom` (heavier, slower startup). (4) Share one singleton `AudioContext` and mute flag in `synth.ts` and set `audio: { noAudio: true }` in Phaser config. (5) Simplify Home in `D4-P3` to a single `PLAY` CTA (owner ruling 2026-11-23).

## 2026-11-23 — D4-P2 flat cel-shaded Duolingo vector rig & SVG confetti seam
- Choice: (1) Skin art drops SVG `<defs>`/`<linearGradient id="face">` in favour of flat cel layers (`crown`, `shade`) so multiple `HeroStage` and thumbnail SVGs can share one HTML document with zero DOM id collisions. Outlines are warm hue-shifted (`capy #7A4A26`, `ginger #A3541C`, `pup #8A5A30`, `tuxedo #2E3448`); `snake` keeps `#2B3A8F` to merge with the board body; `SKIN_BODY` is left for `D4-P5`. (2) Celebration particles use zero-dependency inline SVG + WAAPI behind a `CelebrationFx` interface (`setCelebrationFx`), leaving a clean seam for optional Lottie/Rive later without adding runtime dependencies now.

## 2026-11-23 — D4-P3 owner ruling: simplified Home (PLAY only) & thin Phaser shims
- Choice: (1) Simplified Home shows a single PLAY button starting at the highest unlocked checkpoint, a passive checkpoint status pill, a mascot speech bubble, and Characters + Settings icon buttons (plus debug Export log). Removed checkpoint stepper, Start from L1, pre-run Loadout detour, and Start Energy chip from Home; carried energy still applies to runs in `Session`. (2) `HomeScene` and `CharactersScene` are thin shims calling `bridgeOf(this).open(...)` on `create()` and `close(token)` on `SHUTDOWN` via `src/game/scenes/phaserPort.ts`, keeping `boot.test.ts`, `navGuard.test.ts`, and `goTo('Home')` intact. (3) `startRun()` and `beginRun()` both call `ensureSkinTextures` before starting `GameScene`. (4) `TOKENS.d4.bg` (`#FAF9F5`) replaces the blue boot background.

## 2026-11-23 — D4-P3 mascot head portraits replace the SVG worm hero on Home/Characters (owner)
- Choice: Home, the Characters stage and the 5 Characters tiles use 512x512 transparent WebP head portraits (`public/skins/<skin>.webp`, `skinPortraitUrl()`). `createHeroStage` gains `mode: 'portrait' | 'svg'`, default `'svg'` so the D4-P2 rig, its tests and the stylebook stay unchanged. Portraits have one baked face, so blink/expression swaps are dropped in portrait mode; liveliness comes from CSS idle float + breath, `lookAt` lean/tilt written as `--lean-x/y/r` CSS vars (they compose with every keyframe instead of fighting the animation's `transform`), and class-driven reactions (`is-jelly`/`is-hop`/`is-recoil`/sticky `is-hurt`).

## 2026-11-23 — D4-P4 passive countdown layer & Results Loadout entry
- Choice: (1) `Countdown` renders in a passive `.d4-countdown-layer` (`pointer-events: none`) outside `UiHost`'s modal mount slot so `isModalOpen()` remains `false` and `MEC-001-R2` turns during countdown still register immediately. (2) `Results` exposes a compact `Skills` icon button (`results-skills`) whenever at least one skill is unlocked, preserving player access to the D4 `Loadout` screen after Home was simplified to a single `PLAY` CTA. (3) `main.ts` passes `TOKENS.d4.bg` into `setBandLock(on, TOKENS.d4.bg)` so resizing a mounted DOM screen after gameplay never exposes the previous biome's blue band.

## 2026-11-23 — D4-P5 in-run Phaser tokens, badge text contrast & finger placement fallback
- Choice: (1) In-run Phaser colours live in `TOKENS.d4run` (`src/game/uiTokens.ts`), mirroring `tokens.css` because Phaser cannot read CSS custom properties. The board contrast gate (`>= 3:1` across 6 biomes × 5 skins × 11 hazards) beats aesthetics. (2) Semantic skill cost badges (`#1CB0F6` ready, `#AFAFAF` short; never red) use dark ink `#163042` (`>= 5.8:1` on both fills) instead of white (which fails `3:1` on cyan/gray). (3) `hintPlacement` in `d3HudLayout.ts` places the touch swipe-hint finger left of the hint if clear of skill buttons + badges (including horizontal swing), then mirrors right, then falls back above the hint centred in the middle corridor. (4) Quota/energy/hint labels adapt ink (`#4B4B4B` on light biomes 1–5, `#FFFFFF` on Storm biome 6).

## 2026-11-24 - Vendored Rigby2D Phaser runtime for MetaBgScene
- Vendored `rigby2d-phaser-0.5.1.mjs` (MIT OR Apache-2.0, with license files and `THIRD_PARTY_NOTICES.md`) into `src/game/vendor/rigby2d/` to drive the skeletal wind foliage animation in `MetaBgScene` (`BgLoop`) across all 5 DOM meta screens without adding an npm dependency or a second WebGL context.
- `MetaBgScene` runs as a single persistent parallel Phaser scene behind `#ui-root` (`#ui-root.d4-live-bg`), sleeps automatically during `GameScene`, and falls back to static `public/bg/aqua-marsh.webp` when Reduce Motion is enabled or WebGL is unavailable.

## 2026-11-24 - Rigby2D animated snake head on the gameplay board (`ANIM-SNAKE-R1..R7`)
- Context: replace the static/tween SVG snake head on the gameplay board for the `snake` skin with the finished 6-clip Rigby2D rig (`idle`, `eat`, `dead`, `poke`, `celebrate`, `denied`) plus synced `mango` and `eat_burst` eat props, reusing the existing vendored `rigby2d-phaser-0.5.1.mjs` runtime.
- Choice: split the animation state machine, eat-prop smoothstep sync, heading-pivot math, and fallback predicate into Phaser-free `src/game/art/snakeRigModel.ts`, driven by `balance.ui.snakeRig` (no magic numbers), with a thin Phaser wrapper `src/game/art/snakeRig.ts` (`timeScale = 0` so rig pose and eat props share one deterministic clock). Preload runs in `BootScene` (WebGL-only) with an idempotent guard in `GameScene.preload()`. Because the rig origin sits at the bottom centre ("feet", `designHeight = 200`), `rigWorldPoint` offsets by `headPx / 2` along the rotated vertical axis so heading rotation (`atan2(dy, dx) + PI/2`) pivots cleanly around `snakeHeadPoint()`. `GameScene` keeps `drawSnake(..., drawFace=false)` for the body and falls back live to `CapyHead` on non-WebGL, Reduce Motion, unloaded assets, or non-`snake` skins.
- Out of scope (deferred): wiring `idle`/`poke`/`celebrate`/`denied` on the DOM Characters screen (keeps existing WebP portrait hero for now).

## 2026-11-24 - Rigby2D snake hero on DOM meta screens (`ANIM-SNAKE-R8..R12`)
- Context: display the Rigby2D snake head (`idle`, `poke`, `celebrate`, `denied`) on the DOM meta screens (`Home`, `Characters`, `Results` new best, `Loadout`) for the `snake` skin while keeping other skins, non-WebGL, and Reduce Motion on the existing DOM hero portrait.
- Choice: render the standalone `SnakeRig.createOverlay()` inside `MetaBgScene` on a dedicated unzoomed second camera (`heroCam`) above `BgLoop` (`main` camera ignores the rig; `heroCam` ignores `BgLoop.objects`) rather than adding a second parallel Phaser scene. Reason: `MetaBgScene` already owns the meta-screen WebGL lifecycle (sleeps during `GameScene`, wakes on meta screens, ignored by `phaserPort`'s `activeScene()`, gated on WebGL + Reduce Motion), so reusing it avoids a second parallel scene in `main.ts` and `phaserPort.ts` while `heroCam` keeps 1:1 `[0..WIDTH, 0..HEIGHT]` coordinates unaffected by `coverCamera` zoom. DOM screens pass slot rects and reactions (`poke`/`celebrate`/`denied`) through `MetaHeroPort` on `uiBridge`/`bridge`/`phaserPort` (zero Phaser imports in `src/game/dom/`). `uiHost` toggles `#ui-root.d4-live-snake-hero` so CSS hides only `.d4-hero[data-qa="hero-snake"] .d4-hero-img` while preserving the clickable hit box and ground shadow. `balance.ui.snakeRig` adds `metaHeadFrac` (`0.84`) and `metaFeetFrac` (`0.92`) for zero magic numbers.
- Rejected: (1) a separate `MetaHeroScene` (extra parallel scene lifecycle and `activeScene()`/`navGuard` surface for no gain since the canvas is already hidden when `MetaBgScene` is off); (2) rendering `dead` on `DeathCard` overlay (DeathCard is a modal over `GameScene`, where `MetaBgScene` is sleeping and `GameScene` already plays the `dead` rig clip on the board).

## 2026-11-25 - Dead hero on the DeathCard (`ANIM-SNAKE-R13`)
- Context: owner asked for the snake's current `dead` animation centered on the Run Over card. This reverses the 2026-11-24 rejection (2) above.
- Choice: the DOM card gets a `death-hero` slot outside the opaque sheet and reports its rect through `DeathHero.onSlot`; `HudScene` (awake during the run, unlike `MetaBgScene`) draws a full-screen Phaser dim plus a `SnakeRig.createOverlay()` rig playing `dead` (holds last frame), placed each frame with `metaHeroPlacement`. When live, the scrim drops `is-frost` (DOM blur would blur the canvas rig) and the Phaser dim takes its place. Fallback (Reduce Motion, non-WebGL, non-snake skin): same slot shows the static skin portrait with the normal frost.
- Rejected: waking `MetaBgScene` over `GameScene` (its BgLoop would cover the board); CSS mask hole in the frost (fragile across browsers).

## 2026-11-25 — Game Over overlay with Play again / Continue placeholder (GAMEOVER-R1..R5)
- **Context:** owner found the death card too fast (auto-advanced to Results after 1.4 s) and asked for: title on top, dark backdrop, hero centered, two bottom buttons (quick restart, Continue for a future rewarded ad) and a countdown that turns Continue into a button leading to Results.
- **Decision:** no auto-advance after death. "Continue" is a placeholder (tap does nothing) until ads + revive land in M4; revive (a core rule) was explicitly deferred by the owner. Countdown length lives in `juice.death.continueMs` (5000). Quick restart routes through `Results` with `{ again: true }`, which calls the existing `bridge.playAgain()` instead of restarting scenes from `HudScene`, so the run is recorded exactly as on the normal path. The humorous death line is no longer shown (data kept for later).
- **Consequence:** the Phaser fallback `DeathCard` (no DOM bridge) still uses tap-anywhere → Results.

## 2026-11-28 — Rigby2D rigs for board rock and fence hazards (supersedes ART-005 ANIM-HAZ-R6 for rock/fence)
- **Context:** the owner exported Rigby2D rigs for `rock` (warn/land/idle/crumble/break_<dir>) and `fence` (warn/rise/idle/crumble/break_<dir>) from the animation lab and asked to bring them into the game. ART-005 ANIM-HAZ-R6 said "no Rigby2D on board" (static atlas).
- **Decision (owner, option A):** rock and fence use their Rigby2D rigs on the board; every other hazard keeps ANIM-HAZ-R6. Shield break plays `break_<side>` (the side the head came from); timeout plays `crumble`. Rig poses are a pure function of sim state and time (no rig-internal clocks), so pause and Slow-mo stay deterministic. Animated rigs are capped (`balance.ui.hazardRig.maxLive`); over the cap a cell shows a frozen idle frame. Fixed terrain (MEC-019) idles on a frozen frame and animates only crumble and break. Warn keeps the procedural MOT-4 telegraph (ANIM-HAZ-R4). Reduce Motion / non-WebGL / rig not loaded fall back to the procedural art. Spec: ART-005 §11 (ANIM-HAZ-RIG-R1..R7).
- **Fairness (ANIM-HAZ-R11 kept):** `land`/`rise` start at a balance offset where the body is already down; `crumble` is time-scaled to `hazard.crumbleMs` with alpha capped at 0.70 from t = 0; break overlays start at alpha <= 0.70. No sim rule or sim balance value changes.
- **Rejected:** (B) bake rig frames into a static atlas (owner preferred live rigs); lengthening `hazard.crumbleMs` to the clip length (changes placement timing).

## 2026-11-30 — Rock/fence rig warn clip replaces the procedural telegraph (owner)
- **Context:** with the Rigby2D rigs on board, rock and fence showed both the rig `warn` clip (at 0.45 alpha) and the old MOT-4 ring/dash/"!" telegraph. The owner asked to drop the old warning because the rigs have their own appear sequence.
- **Decision:** when the hazard rig layer is active, rock and fence (timed MEC-004 and fixed MEC-019) draw no procedural telegraph; the rig `warn` clip loops at `balance.ui.hazardRig.warnAlpha` (1). ANIM-HAZ-R4 (telegraphPulse rhythm) no longer applies to these two; the fallback path (Reduce Motion / non-WebGL / rig not loaded) keeps the procedural telegraph. Other hazards unchanged.
- **Trade-off:** the rig warn clip loops at a fixed 1 s rhythm, so the "urgent last 300 ms" step of MOT-4 is lost for rock/fence; revisit after playtest if late landings feel unfair.

## 2026-11-30 — Fixed terrain rock/fence idle animated, rig cap lifted for an FPS measurement (owner)
- **Decision (owner, option 1):** MEC-019 fixed terrain `R`/`F` cells loop the rig `idle` clip (sim-time driven, per-cell phase) instead of a frozen frame; `balance.ui.hazardRig.maxLive` raised from 24 to 289 (17×17 board = no cap) so the owner can measure FPS on device. A `?debug=1` readout (`<fps> fps · <n> rigs`, top-left of the board) was added for that.
- **Follow-up:** after the device measurement, either keep it, or restore a cap (the 24-cap path, `allocateLive`, is unchanged and freezes the lowest-priority idles).

## 2026-11-30 — Rock/fence hit animation before the Game Over card (owner)
- **Decision:** a death on a rock/fence rig cell plays that cell's `break_<side>` clip (the rigs' only hit clip) at full alpha, then the Game Over card appears `balance.ui.hazardRig.deathHoldMs` (1800 ms) later than usual (`JuicePlayer` `deathHoldMs` dep). Detection uses the rig cell actually hit (died reports the hit cell or the head before it), because fixed terrain dies with cause `terrain`. Wall/self/other deaths keep the old timing. ANIM-HAZ-RIG-R8.
- **Note:** the hit rock/fence shatters and is hidden for the rest of that run (the run is over anyway).

## 2026-11-30 — Merged in-run top bar, banner band and status chip removed (owner)
- **Context:** in-run HUD clutter (`docs/design/hud-redesign-brief.md`). Owner idea: merge the Level pill and the mango quota bar into one bar next to Score, show level-up inside it, drop the flag chip. agy (Neon medium) built `docs/design/mockups/d4/hud-topbar-merge.html` and evaluated it; owner approved agy's proposal.
- **Decision:** HUD-TOP-R1..R13 (`docs/specs/features/2026-11-30-hud-topbar-merge-design.md`): variant g "LV n" cap; level-up/biome/challenge/checkpoint/incoming/tips become short bar messages; eating cancels a showing message (lead ruling: eat feedback first); skill unlock = NEW tag, active skill = countdown ring; fixed-width score pill with `12.4k`; board 340 px also at 640.
- **Rejected:** variant b round badge with a bare number (could read as lives); keeping the 30 px banner band; changing controls in the same task (parked by owner, the `?pad=1` prototype did not improve the UI).
- **Risk:** a level-up in a 190 px bar is less visible than the full-width banner; mitigated by a one-shot board-frame gold pulse + sound (HUD-TOP-R9). Long strings need new short copies (provisional, owner batch).

## 2026-11-30 — Skills move above the board; double-tap halves fire skills (owner)
- **Context:** owner: the bottom area (2 skill buttons + energy bar) is a sensitive thumb zone — distraction and mis-taps. Two independent proposals were made and cross-critiqued: A (agy, `hud-bottom-proposal-a.html`: centred dock, 2 pills 12 px apart, energy rail with cost ticks) and B (Claude subagent, `hud-bottom-proposal-b.html`: low corner keys, non-interactive centre energy gem, 56 px runway). Lead verdict: B safer for resting-thumb and wrong-slot taps (structural), A safer for palm/edge and reach (fixable in B).
- **Decision (owner idea, approved with lead recommendations):** both superseded. A skill row sits between the top bar and the board: slot 1 icon left, slot 2 right, energy bar between them filling centre-outward; each half shows `energy / cost` of its skill capped at 100% (display-only cap, energy pool rule MEC-006 unchanged: max 100). A full half lights its skill; unaffordable skills are grey (plus non-colour cues). Firing: double-tap on the left/right half of the play area (board + empty area below, excluding Pause and D-pad keys) = slot 1/2; a touch moving more than ~12 px is a swipe, never a tap; icons stay tappable as fallback; J/K unchanged; first-unlock tip in the top bar. One skill: fixed layout, empty side = faint locked socket ("L6"), only that half fills, double-tap on either side fires it. No skill: L1 hides the row; from L2 bar + two locked sockets. Bottom area is empty (steer hint, optional D-pad only).
- **Gate:** this is a GDD §3 control change, approved by the owner 2026-11-30. Reusable: double-tap detection from the reverted `?pad=1` prototype (`6a54db4`).
- **Rejected:** energy max = highest equipped cost (rule/balance change); single-skill full-width bar or centred icon (layout jumps at the second unlock).
- **Risks:** double-tap is invisible (tip + tappable icons); readiness is now read at the top of the board (light-up + sound); two HUD rows on top must stay flat (~48 px).

## 2026-12-01 - Authored biome blueprints replace random obstacles; grid grows per biome (owner)
- **Context:** random obstacles pile up (11-13 families at once from L23), biomes lack identity, and FPS falls with obstacle/rig count on low-end phones (PLAYTEST 2026-12-01).
- **Decision (owner, brainstorming 2026-12-01):** random director off by config (`director.enabled: false`, code kept); one blueprint per biome with fixed positions that adds pieces every level (stage 1-5) and clears at a biome change; rules unchanged (warn/solid/crumble/Shield/invulnerability); themes 1 rock rows, 2 fences, 3 ice+mud, 4 spike+coconut, 5 gate+bomb, 6 maze+shrink, rock as the sparse signature obstacle; NPC/bird/rotten rocks parked; grid 11/13/13/15/15/17 with the board kept at 340 px; blueprint format "one map per biome, cell = kind + stage", all in config.
- **Process:** work split into S1 grid, S2 blueprint system, S3 biome 1-3 content, owner device playtest, S4 dynamic families at fixed positions, S5 biome 4-6 content, S6 rig pose cache; new version branch `version/v0.4` from `version/v0.3.1`. Spec: `docs/specs/features/2026-12-01-biome-blueprints-design.md`.

## 2026-12-01 - S1 grid per biome: implementation rulings that differ from the plan
- `loadBalance` (tests/support/balance.ts) strips `board.sizeByBiome` by default so legacy suites keep the 17 x 17 board; grid tests opt in.
- Juice events carry the grid they were emitted on (`inputGrids`) instead of a snapshot getter, so events from before a resize land on the old grid.
- Templates b1s1..b3s2 had tiles moved toward the centre (commit 5fdbd71) so the centred crop keeps them and MEC-019 checks pass per grid.
- `Effects.rebase` resizes live effects at a resize; effects alive during the 400 ms zoom change size mid-life (accepted).
## 2026-11-30 — HUD-TOP implementation rulings (lead)
- **Context:** choices made while implementing HUD-TOP / HUD-SKILL (`feat/hud-topbar-skillrow`) and in the final whole-branch review; none changes an approved gameplay rule.
- **Decisions:**
  - Unaffordable cost chip is hollow (outline, no bright fill), not dashed; it sits on the tile's bottom edge inside the row (never over the board frame), white text on the dark off face (>= 4.5:1).
  - Short first-unlock tip `Double-tap = skill` (provisional copy, fits the bar lane).
  - One-shot tips are sticky: an eat-cancel or a level-up never drops them (HUD-TOP-R7).
  - `ui.topBar.queueMax` = 10 bar steps.
  - The slot-2 NEW tag is mirrored to the tile's top-left so it stays on canvas.
  - Double-tap is silent (no fire, no feedback) while the skill row is hidden at L1.
  - First-checkpoint tip `Energy carries over` (MEC-008 §8).
  - MOT-4-R8 quota flash / last-mango pulse and MOT-4-R10 energy cues are kept on the new widgets.
  - The run-start challenge line uses `bar.challenge.<level>`.
  - A bar message wider than the bar lane auto-shrinks its font down to a 14 px design minimum (never an ellipsis).
  - Double-tap tracks one tap pointer; a pointer that turns the snake gives up that slot, so a second finger can double-tap while the first holds and steers (two-thumb play).

## 2026-12-01 - Swipes may start below the board (HUD-SKILL-R4 amendment)
- Owner request after a device play: the empty area below the board must accept swipes. The below-board zone now starts swipes and still feeds the double-tap detector (a touch past the tap slop is a swipe, never a tap). HUD objects (Pause, skill tiles, D-pad keys) keep swallowing their own taps.
- Steer trail points outside the board rect are skipped so swipes from below leave no marks over the HUD.
- Same session: live HUD restyled to match the approved mockups (`hud-topbar-merge.html` variant g, `hud-skillrow-top.html`); layout and palette values in `d3HudLayout` / `uiTokens` (agy Neon medium).

## 2026-12-01 - Fence cubes are never blank (ART-005 Q3 amendment)
- Owner: blank fence cubes look like their backs. Non-angry cubes now use the rig's calm faces (`face_look_l`, `face_look_r`, `face_sigh`), picked by a cell hash so walls vary; Q3 angry/puff placement on timed walls is unchanged. The fence `idle`/`warn` clips key the `face` slot to alpha 0, so the renderer forces it opaque for calm faces.

## 2026-12-01 - One batched Extern for board hazard rigs (PERF-RIG-R1..R4)
- **Context:** FPS fell to <= 30 by level 5-6 on the owner's Redmi 12 (Helio G88, WebGL 1). A device CPU profile (adb + CDP) showed the main thread CPU-bound: Phaser `setAttribPointers` was the top function (18.9%), 88% of it from the pipeline clear/rebind Phaser runs around every `Extern`, i.e. once per Rigby2D rig per frame.
- **Decision (owner picked option A, "optimise rigs first"):** hazard rigs are detached `RigbySkeleton`s (not on the display/update list; `HazardRigLayer.sync` already drives their pose) drawn by one `RigBatch` Extern in `src/game/art/rigBatch.ts`. Each rig's translate/rotate/scale/flip is applied to its vertices on the CPU so all rigs share one projection; rigs draw top row first. Local patch to the vendored `rigby2d-phaser-0.5.1.mjs`: `rigbyPhaser()` also returns `RigbySkeleton` and `internals` (`Renderer`, `drawSkeleton`, `atlasTextures`, `saveGl`, `restoreGl`); re-apply it if the runtime is upgraded.
- **Result:** visuals identical (headless screenshots); Redmi 12 ~16 rigs 20-25 -> 45 fps, 22-25 rigs -> 32-40 fps. Snake-head and meta rigs stay single Externs (one each).
- **Rejected for now:** baking rigs to sprite sheets (bigger win, changes the look; needs owner art approval), lowering `maxLive` (hides the problem). Next hotspot is per-frame `Graphics` re-tessellation (snake jelly body ~3000 commands, mango, HUD tiles: ~37% CPU).

## 2026-12-02 - S2 biome blueprints lead rulings
- Source: [BP-R1..R14](specs/features/2026-12-01-biome-blueprints-design.md); shipped S2 Tasks 1-4.
- Ice ring design check: MEC-012-R7 is checked on every staged blueprint layout. Ice is a runtime BFS wall but free for BP-R10 connectivity; mud never is a wall.
- Test fixture `loadBalance` forces the director on for legacy suites (a patch can override it) and keeps their fixed grid. `loadGameBalance` also defaults the director on, but preserves per-biome grids and attaches blueprints.
- Placeholder content was converted from old templates by `tools/blueprints/convert.mjs`, with hand edits; the converter expects the old schema and is not re-runnable against shipped config. Designed content comes in S3 (biomes 1-3), then S5 (4-6).
- Ruling R4: escape search is generalised to the level grid (cols x rows), with matching timeline dimensions, instead of a fixed 17 x 17.
- Ruling R3 (owner-confirmed 2026-12-02): Shield-broken blueprint cells return as warnings at the next level up, because every in-biome level up compares the live layout against the staged blueprint (MEC-019-R4, BP-R5).
- `FixedTerrainState.variant` / `terrainChanged.variant` stay 0 because `fixedTerrain.variants` ships false; wire the mirror through when variants is enabled.
- Blueprint ice exit ring is a design-time check only; with the director off nothing can fill it; if the director is turned on, reserve the 4-neighbours of active `I` cells at runtime first.
## 2026-12-02 - Dead-code trim after the D4 DOM menus
- **Context:** since D4 the meta screens (Home, Loadout, Settings, Results, Characters) are DOM screens; the old Phaser menu layouts, entrance orders and widget helpers were only kept alive by their own tests. Found with an esbuild metafile of `src/game/main.ts` (files never bundled) plus an export-usage scan of `src/`.
- **Removed:** `flow/{charactersLayout,homeIdle,loadoutLayout,resultsLayout,resultsSeq,settingsLayout,sweepModel,entranceOrder}.ts`, `ui/heroSpec.ts`, `ui/skin/ringSpec.ts` (+ `paintRing`, `ringTexture`), legacy helpers (`roundIconButton`, `tap`, `logoLine`, `hill`, `bigLabel`, `snakeHero`, `headerButton`, `smoothPath`, `homeRects`, `logoLetters`, `captureGroup`, `knobX`, `trackColor`, `runSlide`, `trackAlpha`, `slideFrom`, `badgeIsNew`, `stepCheckpoint`, `RESULTS_BUTTONS`, `drawCard`, `chargeSegment`, `readySweep`, `pulseScale`), `MENU`/`D3_HERO` metrics and dead tokens (`sky.top/bottom`, `menu`, `shadow`, `d3.divider`, `d3.shape.selectedRing/selectedLift`) with the tests that only covered them.
- **Kept on purpose:** `src/core` test/bot surfaces (`testing.ts`, `simInternal.ts`, `fairness/`), test seams (`__resetAudioForTests`, `setCelebrationFx`, `pivotAt`, `liveParticles`), the debug art preview, the SVG capy rig helpers, and the old text helpers (`levelBanner`, `deathMessage`, ...) for a later pass. `hudText.runStartLines` is unused but looks like a dropped MEC-003 §8 run-start line, not dead code: flagged for review instead of deleted.

## 2026-12-02 - D-pad slide between keys (DPAD-R1..R4)
- Owner: D-pad keys too small and pinned too low; proposed sliding the finger from key to key. Approved design: cross centred in the space under the board, keys 50..68 board px by free height (short 640 screens keep about the old size so the board never shrinks), one hit zone with a dominant-axis sector and a 0.35-key dead zone; a turn fires only when the sector changes. Swipe/double-tap blocking relies on Phaser's default global top-only input (the HUD zone sits above the Game scene's below-board swipe zone).

## 2026-12-03 - Blueprint checks: traps only, start lane on run-start levels (owner)
- **BP-R11 / MEC-019-R11:** the lead ruling FT-6 ("every free cell in a free 2 x 2 block") was stricter than the approved TER-R11 (no 1-wide dead end): it banned open 1-wide passages and any piece one cell from the edge. Owner picked option B: reject only 1-wide dead ends (peeled cells with at most one free neighbour) and pockets cut off by one narrow gate cell that contain no free 2 x 2 block. FT-6 is superseded.
- **BP-R12 / MEC-019-R12:** runs start only on level 1 and the checkpoint starts (`checkpoints.milestones[].start`: 4, 6, 8, 10, 12), so the start lane is checked only there. As a safety net `applyStartTerrain` skips lane tiles on any start (debug / editor Play), and they come back through the normal BP-R5 warn path. BP-R10 now seeds its region check from the first free cell instead of the snake head.

## 2026-12-03 - Rule tests use a frozen terrain fixture
- **Context:** the owner now edits `config/terrain.json` in the blueprint editor; 20 rule tests hard-coded placeholder cell positions and broke on every map edit.
- **Decision:** mechanic/rule tests (and `tests/support/balance.ts`) read `tests/fixtures/terrain.fixture.json`, a frozen copy of the pre-S3 placeholder set. Only `tests/core/blueprintContent.test.ts` (BP-R3, BP-R10..R14), the editor tests and bar-message names read the shipped file.
- **Consequence:** map edits only need the content checks to pass; rule tests stay stable. A rule change that needs new tile shapes edits the fixture, not the shipped maps.

## 2026-12-03 - Lab rigs port (pickups, ice, mud) over a batched BoardRigLayer
- **Context:** the owner wants the animation-lab mango/golden/orb, ice, mud and coconut rigs in the game without losing the PERF-RIG FPS win. Spec `docs/specs/features/2026-12-03-lab-rigs-port-design.md`, reviewed independently by Codex and agy.
- **Decision:** a generic `BoardRigLayer` (pure poses, detached skeletons, one `RigBatch` per depth layer); variants by per-instance slot masks, never `setSkin` (Rigby2D shares one skeleton per key); one mud skeleton drawn in two passes via `drawSkeleton` `skip`; all tracks on sim seconds; render keys `(family, x, y)`. Owner: the mango ripeness arc is dropped on the rig path (the `urgent` shiver is the rot cue; fallback keeps the arc); coconut is ported with S4.
- **Consequence:** slices 1 (pickups) and 2 (ice + mud) need no core rule change; each passes a matched baseline/candidate Redmi 12 capture (p95 frame time ≤ 1.10 × baseline, zero fallbacks) before merge. P4b marble machine stays parked.

## 2026-12-10 - Marble machine: outcome first, simulate then replay (owner)
- **Context:** GDD §8.2 says the outcome is decided first and the physics is "guided" into the slot. Steering a live Matter body with forces risks jitter, stuck marbles and untestable behaviour.
- **Decision:** `rollShot` (pure, `src/meta/`, seeded RNG, pity, rarity) picks the slot and commits state and save immediately. A headless Matter simulation then searches launch seeds (max ~200 tries, max ~6 s per shot) until the marble naturally lands in the chosen slot, records the trajectory plus bumper-hit events, and the scene only replays it. Steering with a light force stays as the fallback if no seed lands in time. Supersedes the "guided physics" wording of GDD §8.2 (outcome-first and exact odds are unchanged).
- **Launch:** spring plunger at the lower right, marble rides a scripted lane tween (`lane-path.json`, 24 points) over the right pillar, enters the arch at the top right and hands over to the simulated trajectory. x10 shots are rolled in order (pity applies in sequence) and launched ~80 ms apart.
- **Assets:** cabinet frame from Codex (`docs/design/marble-machine/v1/codex/`), backdrop and sprites from agy where better; layers cut to `v1/cut/`. D4 flat style for UI chrome; the cabinet may be richer (GDD §10).
- **Open (owner):** slot odds (GDD `10/25/Mystery/25/10` chosen 2026-12-10; mockup odds and the WHEEL slot are out of P4b scope until decided); Mystery when every skin of the rolled rarity is owned.
- **Risk to verify first (spike):** every one of the 5 slots must be reachable by simulation within the caps with the authored peg layout; otherwise adjust the layout or fall back to steering.

## 2026-12-10 - Marble machine S1: rarity set, pity reset, save v5, duplicate coins (owner)
- **Rarity:** MEC-011 has only default / common / rare skins, so the Mystery slot rolls common 70 / rare 25 (the GDD's Epic 5 is dropped; a future Epic skin only needs a config key).
- **Duplicates (owner):** when every skin of the rolled rarity is owned, the win converts to coins: common 25, rare 100 (`balance.marbleMachine.duplicateCoins`).
- **Pity:** +1 per coin-slot shot, reset on any Mystery result (skin or duplicate coins); forced Mystery at `pityLimit - 1` consecutive coin results (40).
- **Save v5:** `marbles` and `pity` are additive, but the version is bumped so the `.v4.bak` backup protects the currency fields; the 4 -> 5 migration sets both to 0.
- **Session:** `shoot()` rolls and saves before returning; the seed that drove the roll is returned for the S3 physics replay. Marbles come only from `debugAddMarbles` until MEC-009.

## 2026-12-11 - Marble machine: Epic placeholder and duplicate coins (owner)
- **Slot odds:** GDD §8.2 (10 coins 30% x2, 25 coins 17.5% x2, Mystery 5%); mockup odds are not used.
- **Epic:** Epic skins will come later. Until then Rare is the top tier, so the Mystery rarity roll stays Common 70 / Rare 25; when the first Epic skin ships, add `epic: 5` to `rarityWeights` and `epic: 200` to `duplicateCoins` (needs the `balance.ts` schema and `marbleMachine.ts` types extended).
- **Duplicate coins (owner):** Common 25, Rare 100, Epic 200. Supersedes the GDD's old 60 / 150 / 400; GDD §8.2 updated.

## 2026-12-11 - Marble machine: review gates, marble payout, Mystery fallback (owner)
- **Mystery fallback (owner, option A):** when every skin of the rolled rarity is owned, the Mystery win pays the duplicate coins (Common 25, Rare 100). No reroll to another rarity, so the published rarity odds stay exact. Confirms the S1 rule; closes the open item of 2026-12-10.
- **Marble payout (owner, provisional):** marbles earned at the end of every run (death or win) = mangoes eaten in that run (the Results EATEN stat: golden and Mango Rain mangoes count 1 each; a checkpoint start counts only this run). Ratio in config (`marblesPerMango`, 1). Replaces the GDD §7 formula until the economy is tuned; the full-clear bonus is deferred with it.
- **Review gates (owner):** each marble slice ends with an agy visual QA pass (screenshots at 540x960 and 540x1200, plus a capture of the motion from S3 on), then the owner looks as an end user, then merge. The owner is not the first reviewer.
- **Art:** mushroom-like pegs are accepted. Remaining art before S3: launch lane, plunger, and a clearer small/big coin pocket. New motion may borrow from the snake rig.
- **Scope:** S5 added: MEC-009 marble payout on Results (count-up) plus the Results / Home entry after the first run; until S5 the screen is reachable only with `?debug=1`.

## 2026-12-11 - Marble machine S4: reveal and input (owner + lead after two independent reviews)
- **Skin reveal (owner, option A):** a blocking modal with a wobbling capsule, then the skin card with Equip / Nice!; it stops auto-fire. **Duplicate (owner):** the player must see that the win became coins, so the card shows an owned skin of the rolled rarity with "OWNED" and "Converted to +N coins". The shown skin is a cosmetic pick from a stream derived from the shot seed; `rollShot` and the odds do not change.
- **PUSH input (lead, Codex + Sonnet reviews):** one activation path per gesture: tap fires on `pointerup`, hold fires at `holdMs` and repeats after each landing, `click` only for keyboard / assistive activation. Reason: a click after a long press or a cancelled pointer is not reliable on touch, and click-based firing double-fires at the end of a hold.
- **Sim off the main thread (lead):** not now. A Promise wrapper still blocks; only a Worker helps. Rule: 6x CPU-throttled warm p95 <= 50 ms and max <= 100 ms keeps the synchronous solver; otherwise a Worker solver becomes an S4 task. The Redmi 12 gate stays before the S4 merge (moved from S3).

## 2026-12-11 - Marble S4: launch-seed table instead of a Worker (lead)
- **Problem:** the trajectory search runs on the tap; under 6x CPU throttling one `simulateShot` took up to 191-443 ms (PLAYTEST), failing the MM-R47 rule.
- **Options:** (W) Web Worker solver + start the press animation at once (Codex proposal; only ~200 ms of overlap because `planReplay` needs the first sim frames; async races and worker bundling of Matter); (T) a generated table of launch seeds whose first trial lands in each slot, so a tap simulates one trial; (do nothing) fails the rule.
- **Chosen: T.** 256 seeds per slot in `src/game/marble/launchTable.ts`, picked per shot by `launchSeed(slot, shot.seed)`; `simulateShot` still verifies the landing and falls back to the search if the table is stale; a unit test fails until the table is regenerated (generator: `tools/marble-preview/launchTableGen.test.ts`, `MARBLE_TABLE_WRITE=1`). Result at 6x: p95 4-6 ms, max 10-24 ms.
- **Rejected W because** it adds async state to the tap path for a cost T removes. **Open risk:** Codex's critique of T was cut short (harness stopped it for low RAM), so T had no independent critique; the Redmi 12 gate is the check. 1280 distinct trajectories in total.

## 2026-12-13 - Skin concepts approved, Epic tail (owner + lead)
- Owner: all 14 skin concepts in `docs/design/skins-research.md` are approved; batches as proposed (data-driven skin list first).
- Owner: Epic skins get their own tail tip and a patterned body on top of the GDD 8.3 Epic set (animated head, death reaction, sound); Rare and below keep the plain tail. Rejected: same tail for every tier (the tail is on screen the whole run, so it is the strongest premium cue after the head).
- Lead: tail tip = one sprite on the last segment; body pattern = pre-baked texture / tint, not per-frame Graphics (Redmi 12 CPU budget); verify at the Redmi 12 gate before the first Epic ships.
## 2026-12-12 - Marble S4c debug + egg (lead)
- A bad forced slot throws `RangeError` (debug only, never reachable from the player UI).
- A forced "new skin" falls back to any unowned rarity, then to the duplicate outcome.
- A force is cleared when the marble screen closes, so it never outlives the screen that shows it.
- The waiting egg is not snapped on tab return: the idle wait is not time-based, so there is nothing to catch up and snapping would skip the taps, the BOOM and the fanfare. Mid-shake / mid-BOOM still snaps.

## 2026-12-13 - Marble S5 payout and entry (owner + lead)
- Owner: every run end pays marbles, quit included; Results gets a marbles count-up and a "Marble machine" button under Play again; Home gets the top-right star icon after the first run, with a marble-count badge (MEC-009).
- Lead: the marbles chip is a new first row on Results; the carried-energy chip stays (MEC-008 still shows it). The 2026-11 note that the marbles card slot shows "Energy saved" is superseded.
- Lead: unlock is a saved flag `marbleUnlocked` (save v6, migration from `bestScore > 0 || marbles > 0`), not `bestScore > 0`, because a first run can score 0 and still end.
- Lead: debug runs pay marbles too (S5 QA needs quick payouts). Note: `?debug=1` is not build-gated and writes the player's real save, like the existing +50 pill; acceptable while debug stays an unadvertised dev URL.
- Lead (Opus review 2026-12-13): Home keeps preloading the marble art once the machine is unlocked (players who unlocked it will open it; the files are cached after the first load); revisit at the Redmi 12 gate if Home first paint suffers. Results rows at 360x640 have little slack after the marbles row; the i18n layout pass (long locales) re-checks it.

## 2026-12-13 - Marble S5 F3: death and clear payouts only (owner verification)
- Owner replaces the earlier quit-pays decision: only death and win (`clear`) pay `eatenInRun * marblesPerMango` (MEC-009-R2), including debug runs. Pause > Quit and active-run abandonment via `startRun` pay 0.
- Quit still unlocks the machine and retains all existing run-end effects. Results has no marbles row (`marblesEarned = 0`) and keeps the Marble machine button.

## 2026-12-13 - Results screen B and reveal v2 (owner)
- Owner picked Results direction B ("One card") from three mockups after an independent visual review; the mascot hero stage, stats card, progress bar, energy / checkpoint chips and the first-run tip leave the Results screen; checkpoint unlocked + energy saved become a short toast. Lead: the Skills orb stays as a third small button when skills are unlocked (only post-run route to the Loadout).
- Owner approved the Marble reveal v2 prototype (Mystery landing beat, no-card skin reveal with the mascot celebrate rig, coin-arc duplicate conversion, gold egg for every Rare skin as a static gold tint until real art arrives with the Epic batch). Spec MM-R62..R68.

## 2026-12-13 - Skin animation tiers (owner + lead, 2-round agent critique)
- Owner: Common skins keep all 6 base clips (`idle, eat, dead, poke, celebrate, denied`) with simple motion, because every menu calls poke / celebrate / denied and a frozen head reads as a bug. Owner approved the direction below on 2026-12-13.
- Lead, after independent critique by Claude Sonnet and Gemini Neon (agy), both "accept with changes" in round 2: one shared rig state machine for all skins; tiers only add data-driven layers. Value goes where the eye is: in-run = themed Rare trail / eat sparks, Epic tail tip + baked pattern + eat-pop + death burst + own SFX; menus = Rare 1 / Epic 2 fidgets and the Epic signature idle flourish.
- Rejected: in-run head reaction states (`alert` on hazardIncoming would warn only Epic owners, breaking MEC-011-R1; `hurt` / `levelUp` / `skill` cannot be read at 24-40 px), separate per-tier machines, Rare body gradient (owner keeps Rare single-colour), eat clip under 220 ms (forces a redo of 5 rigs), one shared Common runtime skeleton.
- Lead: rigs load lazily (equipped skin pinned + 2 LRU, texture destroyed on eviction) because `SnakeRig.preload` loads every rig and 19 skins would hold ~76 MB of GPU textures on the Redmi 12. Spec: `docs/specs/features/2026-12-13-skin-anim-tiers-design.md` (SKA-R1..R16).
- Lead (spec v2, outsider-implementer review, 2026-12-13): the spec is rewritten as a handoff for an external team. Epic skins are shop-only (marble odds unchanged, as skins-research recommended); Epic patterns become procedural markings in the existing `drawSnake` marking pass (max 2 extra fills per marked bead) instead of baked texture stamps, because per-bead stamps cannot keep the bead draw order; the device gate (p95 <= +10 %) decides. Common/Rare "single-colour body" means the existing simple markings (ginger tabby, pup spots), not a plain fill. No fidget blend (rigs use an external clock with `mix = 0`); no looping celebrate (Results B has no mascot).

## 2026-12-13 - SKA S1 skin data (lead decisions Q2-Q13, worker implementation)
- `snake` is listed as `tier: common` (Common rules); `skinRarity` keeps reporting it as `default` with price 0 by id (MEC-011-R2, unchanged behaviour).
- Tier rules are enforced in `parseBalance` (a bad profile stops boot, like every other balance error) as well as tested; Rare also follows the spec section 5 ladder (no `tailTip`, Epic marking, own sfx, `fx.death` / `eatPop` / `unlock`).
- `fx.*` values are non-empty shape strings (`star4`, `leaf`) until S3 defines the R19 FX id format. `balance.skinAnim` and `tailTip` defaults are deferred to S2 / S4 (no S1 consumer).
- `src/meta` may import only itself (ARCHITECTURE, `tests/boundary.test.ts`), so `src/meta/skins.ts` declares its own `SKIN_TIERS` / `SkinTier`; `tests/meta/skins.test.ts` keeps it equal to `src/core/skinProfiles.ts`.
- `SkinId` stays as a `string` alias (avoids touching 20 files); `RIGGED_SKINS` and the rig preload order now follow `skins.list` (pup before tuxedo). Epic counts as rare for `SkinBodySpec.rare` (tip sparkle, pop colour). Lookups fall back to `snake` for unknown ids.

## 2026-12-14 - SKA S2 rig state and loading (lead decisions D1-D7, Q9-Q12, worker implementation)
- D1 any started clip (poke, celebrate, ...) restarts the fidget idle-loop count, not only a fidget: the spec only says "then reset the counter"; restarting keeps fidgets away from player-driven reactions.
- D2 a second `dead` request restarts `dead` (today's behaviour, R3 "priority >= interrupts" + R5 "restart"); every other request is dropped while `dead` (R4); only `reset()` leaves it.
- D3 fidget durations are per-skin balance keys `ui.snakeRig.skins.<id>.fidget1Ms` / `fidget2Ms` (same pattern as the base clips); a test reads every rigged skin's JSON and checks each configured clip duration against the JSON clip length within 1 ms (ART-004 ANIM-PUP-R2). A fidget without a duration key never plays.
- D4 eviction frees the Phaser page texture, the Rigby2D cache entry AND the vendored Rigby2D renderer's own GL copy of each page: the renderer (`game.renderer.rigby2d`) builds `entry.textures` on first draw (one GL texture per page, via `createTexture`) and only `renderer.rigby2d.deleteTexture(tex)` frees it (it flushes first if that texture is bound). Freeing only the Phaser texture would leak ~4 MB of GPU memory per evicted rig. Rig objects of that skin are destroyed before the free (evict listeners run first).
- D5 uiHost hides only the portrait the live rig replaces (`MetaBgScene.liveHeroSkins()`), else a preview of a not-yet-loaded skin would show no head; the Characters halo shows while a static head waits.
- D6 (R14) MetaBgScene snapshots the skins with a ready overlay rig when the context becomes `reveal`; any other skin (e.g. the won skin equipped from the reveal) keeps the static head until the reveal closes.
- D7 on non-WebGL the Epic marking keeps its motion and the unlock burst plays (FX counts scaled by `nonWebglCountScale`).
- Q9 boot: the equipped rig loads in `MetaBgScene.preload` (Boot no longer loads skin rigs). Headless check (540x960, dev build, 3-4 runs each): after the Home hero mounts, the static portrait shows for 90-142 ms before the live background and rig, against 86-102 ms on the pre-S2 build. The window exists before S2 too (MetaBg starts lazily at the first screen mount), and in both builds the live background and the rig switch on together, so the equipped rig stays in `MetaBgScene.preload` (not moved to Boot).
- `snakeRigMachine.ts` is split from `snakeRigModel.ts` for file size; its tests stay in `tests/game/snakeRigModel.test.ts` (spec section 9) plus `tests/game/snakeRigFidget.test.ts` for the `SnakeRig` wrapper.

## 2026-12-14 - SKA S2 review round 2: a persistent RigLoaderScene owns rig downloads (lead decision)
- Runtime rig downloads ran on `MetaBgScene`'s own Phaser loader, but `MetaBgScene` sleeps during runs and `uiHost.mount` sleeps then wakes it synchronously on every menu-to-menu switch. Dropping its loads on sleep (`detach` + `load.reset()`) lost the freshly equipped skin on every navigation (review2 F10) and could not abort in-flight XHRs / image decodes, so late files landed in the cache untracked (F3 residual). Phaser has no API to cancel an in-flight file.
- Fix at the root: a tiny persistent `RigLoaderScene` (key `RigLoader`, `visible: false`, no game objects) is launched once by Boot and is never slept or stopped; it is the `SkinRigLoader` runtime scene, so a navigation, sleep or wake never drops or stalls a download, and every file that lands is settled by the loader (resident or evicted within SKA-R11). It attaches only on WebGL (SKA-R10). `MetaBgScene` and `GameScene` only request rigs and react to `rigReady` / `evict`; their own loaders are used only for the pinned rig in their `preload` (a scene cannot sleep while preloading), which keeps the Q9 boot behaviour and SKA-R12 (a run whose pinned rig is still downloading on `RigLoader` uses the static head, no blocking). The foreground-scene lookup of the DOM bridge ignores `RigLoader` like `MetaBg`.

## 2026-12-17 - Agent setup alignment (owner decisions)
- **Branching:** the only model is `master` <- `dev` <- `version/vX.Y` <- task branches, direct `--no-ff` merges, no PR (AGENTS §6). CONTRIBUTING.md rewritten to match; the `<version>-dev/-fit/-refactor` intermediate branches are dropped.
- **Superpowers source:** the owner's local fork (`superpowers-dev`, enabled in the user-level Claude settings) is the one in use. The project `.claude/settings.json` no longer enables `superpowers@superpowers-marketplace` from GitHub, so the two copies cannot both load. The local path is machine-specific, so it stays out of the repo; another machine must enable its own Superpowers in user settings.
- **Subagents:** Claude subagents are allowed when they fit (not "workers only"); the lead picks Claude subagents or Codex / agy per task. Maximum subagent depth is 2: the lead may spawn a subagent, and that subagent may spawn one more level, no deeper.

## 2026-12-19 - Nozvi studio intro: separate boot entry (owner approved design and result)
- **Choice:** port the studio intro from NOZVI-GAME-01 unchanged into `src/game/boot/studioIntro/` and add a light entry `src/boot.ts` that `index.html` loads; the game (`src/game/main.ts`, Phaser) is imported dynamically after the 8 s hold (tap skips).
- **Why:** the intro paints at once with no Phaser download or parse in the way, and the long import happens on a still frame (orbit spin paused), the same pattern as GAME-01, so studio branding is shared across Nozvi games. `main.ts` only adds one `GAME_BOOTED_EVENT` dispatch in `postBoot`; the intro fades out on it (6 s fallback).
- **Trade-off:** about 8 s more before the game on every launch (owner accepted; tap skips). Dev deep links `?level=N` / `?skipSplash=1` skip the intro so QA drivers keep their timings. The retry button is an icon only because i18n is not loaded yet. The stage scale is a JS-set `--boot-scale` number: `scale(min(100vw / 390, ...))` is a length, not a number, and invalidates the transform.


## 2026-12-19 - Open v0.5 with the Results screen "B revised" (owner decision)
- The owner opened `version/v0.5` (from `version/v0.4`) for the Results redesign: mockup direction B revised (`docs/design/mockups/d4/results-v05.html`), spec `docs/specs/features/2026-12-19-results-v05-design.md` (RES-V5-R1..R10).
- Marbles leave the Results body: no MARBLES chip, no Machine button; the Marble machine entry is the top-bar star, as on Home, with a dot instead of the count (owner). MEC-009-R7/R8 are superseded on Results; payout rules are unchanged.
- v0.4 is not merged into `dev` yet (Redmi 12 gate still open); v0.5 work stacks on it.
- **Update 2026-12-19 (owner):** v0.4 declared done; `version/v0.4` merged into `dev` (phase exit) without waiting for the Redmi 12 gate; the open device checks move to v0.5.

## 2026-12-19 - Loading screen v2 and the desktop portrait column (owner approved)
- **Name on the loading screen:** the owner chose "Mango & Snake" and the Sniglet font for the title. It ships as an image (`public/loading/logo.png`, re-export with `tools/art/export-loading-logo.html`), so no font file is added. Home's "MANGO SNAKE" logo and the page `<title>` are unchanged until the owner decides a game-wide rename. Superseded 2026-12-21 by LOGO-R1 (new logo, derived WebP via tools/art/logoImage.py).
- **Approach A:** restyle `BootScene` with a two-stage load (loading assets first, then everything else with real progress) instead of a DOM overlay before the game import; reuses the Phaser `FIT` portrait frame, the loader progress and the i18n label. Trade-off: a short dark-teal moment while stage 1 loads.
- **D4-P3-R3 amended:** the first canvas frame and the page band are `TOKENS.surface.marshDeep` (`#083D42`), not the cream D4 background, so intro -> loading -> Home share one frame colour (owner approved).
- **Desktop:** the studio intro is narrowed to the canvas column (`frameWidth`), the owner's target being Home's look on a 1440x900 window.
- **Minimum show time (owner, after trying it):** the loading screen was too fast to see, so it stays at least 2.5 s (`ui.loading.minShowMs`, LOAD-R10). The bar never runs ahead of the real load; a slow network still shows real progress.

## 2026-12-19 - v0.5 scope rulings (owner)
- **Game name:** the game is renamed "Mango & Snake" everywhere (Home logo, page `<title>`, store / portal text, every locale). Supersedes the "unchanged until the owner decides" note of the loading-screen entry above.
- **Lab rigs slice 2 (ice + mud, `feat/lab-rigs-tiles` at `2ecda78`):** stopped for good, not merged. The owner has a separate plan for rig work; LAB-RIGS slice 2 tasks are dropped from the queue.
- **v0.5 scope additions:** SKA S3 (themed Rare FX, skin batch 1, capy `fidget_1`), the pending sound effects (`docs/sound/sound-effects/README.md`), and the Results "+marble" flight from the MANGOES tile to the top-bar Marble star (moved out of the GDD parking lot; needs its own spec).
- **Performance:** graphics re-tessellation work waits for the Redmi 12 measurements (USB debug session).

## 2026-12-19 - Safe margins and the Nunito face fix (owner approved the mockup)
- **Context:** the owner saw UI text in the phone's font and a layout pressed against the top and bottom edges (Redmi 12). Mockup with real frames: `docs/design/mockups/d4/safe-area-fonts.html` (approved; frames taken in debug mode, which the owner asked not to do again).
- **FONT-R1 (root cause):** `index.html` declared the Nunito Vietnamese and Latin-ext subsets with a weight range (`font-weight: 700 900`). Chrome 159 on MIUI picked that range face for Latin text, found no glyphs in its `unicode-range`, and fell back to the system font ("Roam together") instead of the Latin Nunito file; Lilita One (one face) was fine. Fix: one face per fixed weight (700 / 800 / 900) for each subset, same files. Rejected: renaming the family (the name was not the cause; tested on the device).
- **SAFE-R1..R3:** one pure `safeArea(designH)` gives extra margins that grow above 640 design px and are capped: menus padding floors (top ~30 / bottom ~62 at 735; DOM `--safe-top` / `--safe-bottom` from `stageVars`), in-run top group offset (`runTop`, replaces the old 0..28 short/tall lerp, amends HUD-SKILL-R8) and extra bottom pad (`runBottomExtra`). A 640-tall screen is unchanged.
- **D-pad (lead, after the device check):** moving the board down made the optional D-pad touch the board frame; the cross now keeps `0.75 x runBottomExtra` (12 px at 735) above and below and its keys shrink instead (64 -> about 52 on the Redmi 12; 68 still reached on very tall screens). Swipe players (default) are not affected.
- **SAFE-R4:** Results PLAY AGAIN to Home row gap 10 -> 18 px (independent review). Secondary labels stay at weight 700+ (no 600 file added).
- Marble machine: the larger bottom padding scales the cabinet down ~4 % on tall screens (accepted).
- **Update 2026-12-19 (owner, after playing it): SAFE-R2/R3 reverted.** The in-run screen felt cramped with the top group moved down, so the run goes back to the old layout (0..28 px top offset, 12 px bottom pad, D-pad without the frame gap; HUD-SKILL-R8 / DPAD-R1 as before). `safeArea()` now only serves the menus (SAFE-R1); FONT-R1 and SAFE-R4 stay.

## 2026-12-20 - SKA port wave 1 (owner)
- **Context:** the lab (`rigby-animal-kit/animation-lab`) finished and the owner approved 13 skin rigs on 2026-12-19; the owner asked to bring them into the game. Spec: `docs/specs/features/2026-12-20-ska-port-wave1-design.md` (SKA-W1).
- **Two waves instead of S3/S4/S5:** wave 1 = 10 Common / Rare skins (duck, frog, panda, fox, pig, hamster, mangocat, axolotl, otter, envcat) + capy `fidget_1`; wave 2 = koi, sprite, dragon with the Epic pipeline. Reason: an Epic at 2000 coins without its tail, eat-pop and own sounds would look underwhelming; those assets are not ready.
- **Fidget count is a tier minimum** (Common 0, Rare >= 1, Epic >= 2, max 3; new clip `fidget_3`). Reason: the owner approved 3 fidgets for axolotl (Rare) and dragon (Epic) in the lab. Rejected: drop the extra clips; per-skin exceptions in config.
- **Static fallback heads of new skins are rig renders** (idle / eat / dead stills from the lab), not hand-built SVG layers. Reason: identical to the rig, no code drawing per animal. The five existing skins keep their SVG heads.
- **Capy:** the lab rig with `fidget_1` ships in wave 1 and the owner reviews it in the game (revert to the old rig if rejected).
- **envcat** ships in wave 1 without a seasonal window; **pumpkin** is dropped (lab, 2026-12-15).
- **Skin packages (lead, owner asked for one clean shared format):** all per-skin data moves into one `balance.json` `skins.list` entry per skin (profile, rig clip times, head palette or stills, body art, halo) validated by the one skin parser in `src/core/skinProfiles.ts`, and every skin file to `public/skins/<id>/`; `ui.snakeRig` keeps only shared rig tuning, names stay in the locale files. One folder per skin so wave 2 tails / sounds have a fixed home. Rejected: a separate `config/skins.json` (first draft; `parseBalance` already owns `skins.list` and is called from 4 runtime and ~90 test sites, so a second file needs plumbing everywhere); one JSON file per skin (shop order would need a second list); keeping `public/rigs/<id>/` for skin rigs (the split is what made skins hard to manage; the lab sync tool is updated instead). Done as a no-visible-change refactor branch before the new skins.

## 2026-12-20 - Bottom navigation approved (owner)
- **Decision:** the meta screens get a persistent bottom dock (direction A v1 of `docs/design/mockups/d4/home-bottom-nav.html`): Shop (cart icon; opens the Marble machine until a real shop exists) / Skin / centre coin / Skill / Settings. Tab screens are the existing Marble, Characters, Loadout and Settings screens without Back buttons; one shared coins + marbles row on every tab; Loadout loses its own PLAY (the saved loadout goes with the next PLAY). Centre coin = PLAY on Home, a house (back to Home) on the other tabs, as shown in the approved mockup `nav-tabs/index.html`.
- **Supersedes:** the 2026-11-23 owner ruling "Home = PLAY only" and the GDD 10.3 screen flow, once the spec lands.
- Rejected: A v2 (softer, smaller dock), B (floating pill), C (tab bar + big PLAY on Home).

## 2026-12-20 - Owner rulings: rigs, translations, cleanup, order
- **Rigs:** today's rig speed stays (no slowing of the 13 lab rigs). **`ginger_v2` replaces `ginger`** under the id `ginger` (SKA-W1-R16).
- **Translations:** no native reviewers are available; translate to the approved glossary (`docs/i18n/README.md`) and run one agy research session that checks the 9 AI locales against it and against store / game conventions per language (queued after the rename, so the new name is in every locale). Locales stay "AI provisional" in the docs.
- **Cleanup (done 2026-12-20):** worktrees `NOZVI-GAME-03-ska-s2`, `.claude/worktrees/marble-s2`, `.claude/worktrees/s2` removed (junctions unlinked first); merged branches deleted; `feat/lab-rigs-tiles` deleted (slice 2 stopped for good); `docs/design/image.png` reference deleted. `feat/p2c-shrink-tuning` (unmerged, 2026-11-05) kept.
- **Order (owner approved the lead's proposal):** rename "Mango & Snake" -> agy translation check -> SKA-W1 Part A -> bottom navigation (spec + plan + build) -> SKA-W1 Part B -> "+marble" flight, then SFX when the files exist -> SKA wave 2 when its assets exist. TECH-ISSUES fixes and testing move to v0.6.
- **Later the same day:** blueprint **S4 (dynamic families at fixed positions) moves to v0.7**; no spec or code exists yet (S1-S3 merged, S5 biomes 4-6 drafts only). **Biome names follow the art direction** (option a): Aqua Marsh, Berry Jelly, Mint Frost, Sunny Pop, Indigo Plaza, Cosmic Fruit replace Mango Orchard, Rice Paddy, Frozen Pond, Rocky Hills, Backyard, Storm Garden; done in the rename task, then checked in the agy translation session.
- **Rename task (owner approved the lead's design, 2026-12-20, RENAME-R1..R4):** the Home logo is the loading-screen "Mango & Snake" logo image (the old SVG wordmark is removed); page title and the brand strings read "Mango & Snake" in every locale (not translated); the default skin is renamed "Snake" (translated like the other skin names); biome names are translated by meaning in each locale and go to the agy translation check.

## 2026-12-20 - Bottom navigation rules (owner)
- **Decision:** spec `docs/specs/features/2026-12-20-bottom-nav-design.md` (NAV-R1..R16). The Shop tab is shown **locked** (greyed + lock, toast "Play 1 run to unlock") before the first run ends; rejected: hidden, always open. Results stays unchanged with the dock hidden (its own buttons remain). Loadout reached from Results keeps its PLAY and Back (Back keeps today's target, Home); the Skill tab has no PLAY.
- **Technical (lead):** the dock is one persistent DOM layer in `UiHost`, mounted once, so tab switches never re-mount it (TI-15 screen-switch cost). Pure model `src/game/flow/navModel.ts`. MEC-009-R6 is amended (Home star button -> Shop tab).

## 2026-12-20 - Bottom navigation: approvals after real-frame review (owner)
- **Decision:** after reviewing real frames, the owner approved: Characters shelf tiles 84 -> 74 px and the EQUIPPED / BUY CTA 56 px so both sit above the dock; dock labels 12 px (was 13) so long locale labels ("Cửa hàng", "Optionen") fit; the Skill tab scrolls on 360x640 while the skill cards keep the approved size; the Skill note (`nav.skillNote`) reads "These skills go with you on your next run" (NAV-R8), because the centre PLAY coin has no text any more. Locales re-translated, AI-provisional (I18N-R4).
- **Technical (lead):** dock bottom padding = max(22px, OS inset) instead of the SAFE-R1 comfort margin. The layout class `d4-nav-screen` is separate from dock visibility, so the Marble cabinet never re-lays out when the dock hides. The mascot is hidden on the idle Shop tab but shown during the egg reveal (MM-R63 / MM-R65 kept).

## 2026-12-21 - Meta r3: mockup r3 is a layout map, not a visual target (owner)
- **Decision:** the r3 Settings tab (and any later r3 screen) takes its look from the owner reference images and the finish of the live r3 dock / Skins tab; mockup r3 gives only the group order, names and row content. Visual QA compares real frames with the references and the build, never with the mockup. Spec META3-R13 and the References line amended.

## 2026-12-21 - Meta r3 build choices (lead)
- **Decision:** dock icons are raster WebPs (128 px, play 256 px) in `public/ui/nav/` made with agy and `tools/art/navIcons.py`, not hand-drawn SVG (owner 2026-12-20). The Contact Us address and the shown version live in `config/about.json`, not in code (META3-R16). Show Hints is a plain settings field with a sanitizer default, no save version bump. The Skins tray keeps the half-cut last row as the scroll cue (META3-R9) even though the design critic asked for full rows; the counter stays fixed in the tray header instead. Settings tab controls keep 48 px hit areas while the visual rows stay compact so the tab fits 360x640 without scrolling.

## 2026-12-21 - Meta r3 feedback round 2 (owner + lead)
- **Context:** owner per-screen feedback on the device (META3-R18..R27).
- **Decision (owner):** Skills cards have EQUIP and, for a skill already in a slot, a disabled IN USE label; no remove, so MEC-007-R8 (slots always full) stays. Skill levels / Upgrade are parked in the GDD. Coin icon = flat engraved mango (no 3D relief); marble matches the machine marble.
- **Decision (lead):** legal URLs live in `config/about.json` next to the support e-mail. One custom language picker serves the Settings tab and the Pause sheet; its open list is `position: fixed` and measures its containing block with a probe (the Pause frost scrim has a backdrop-filter, so the viewport is not the block; `offsetParent` is null for fixed elements). The Skins pedestal top follows the rig feet line, `(1 - balance.ui.snakeRig.metaFeetFrac)` of the slot height, set from TS: the DOM pedestal paints over the canvas rig, so a fixed 15 px edge covered the head on stages shorter than ~187 px.
- **Consequence:** the Results -> Loadout flow gets the same cards; titles on every dock screen rise with the smaller pill row.

## 2026-12-21 - Home logo rig port (owner + lead)
- **Decision (owner):** the Loading screen uses the new logo as a static image and the old logo is removed; the game loads a lighter WebP derived from the source PNG (resize only, `tools/art/logoImage.py`, 720 px).
- **Decision (lead):** rig and source image are kept byte-exact (sha256 from the lab handoff) with `.gitattributes -text`; the static image lives in `public/ui/logo/` because `Logo.png` and the atlas page `logo.png` collide on case-insensitive file systems. The playback model is the single source of truth (rig timeScale 0, clip times written each frame). A logo load error is recognised by the Rigby2D file-key prefix `rigby2d:logo:` and never fails the background.

## 2026-12-21 - Skin wave 1 Part B rulings (lead)
- **Pager dropped:** SKA-W1-R15 (paged 3x2 shelf) is superseded by the owner-approved two-row carousel tray (META3-R28..R31), which holds 15+ skins.
- **Stills source:** the lab already ships the rig-render head stills (`public/rigs/<id>/<id>-head-*.webp`, 512 px, owner-approved lab commit `2e8f196`); no new render job; `tools/skins/import.mjs` reads them there first.
- **One texture per still:** a stills skin loads 3 shared textures (idle / eat / dead) that every expression and size maps to (`headKey` returns `stillhead:<id>:<file>`), not 24 copies; otherwise the Characters screen would hold ~240 MB of head textures.
- **Colours:** belly / pattern tones not given by the research doc were picked by the implementer; otter belly lightened to #EBCFAC so the board outline keeps 3:1 contrast on biome 1. ginger keeps its old `eatProp` with the `ginger_v2` rig (no lab game-config for it).

## 2026-12-22 - Skin reveal architecture (owner approved the result)
- **Decision (lead, owner approved 2026-12-22):** during a reveal the dim, halo and rotating rays are painted on the Phaser canvas behind the live rig (not a hole in a DOM dim, which always showed a seam and left the DOM silhouette behind the rig); the DOM overlay keeps only foreground UI. The live rig is fitted to the portrait's measured opaque rect (alpha bounds) with the rig's idle drawn bounds, so the portrait -> rig swap never changes size; if either cannot be measured the portrait stays. One dim value (`ui.skinReveal.backdropColor/Alpha`, alpha 1) for DOM and canvas. Buying and the egg share one reveal and one head box.

## 2026-12-22 - One voice per skin (owner)
- **Decision (owner):** every skin, Common included, has one call, used when the player gets the skin (after the shared sting, never over it) and on a menu tap. No other per-skin sounds for Common / Rare; locked skins do not call.
- **Why:** the animal is large and touched on purpose in menus, while in a run the head is 24-40 px and the eat cue repeats constantly. One file per skin keeps the cost at 15 files instead of about 90.
- **Rejected:** Epic-only voices (duck, frog and pig, the most recognisable calls, are Common); binding the sound to the `poke` clip (it also plays without a tap, and not at all without a rig).

## 2026-12-22 - Open v0.6; resource loading done properly; Android APK (owner)
- **v0.6 opened** from `version/v0.5` (7911ade) for the technical debt; `perf/resource-loading` is its first task branch. **v0.5 closed the same day (owner):** merged into `dev`; its four open items move to v0.6 (Results screen phrases; purchase / insufficient coins / collision sounds; the Results "+marble" flight; debug isolation).
- **Resource loading:** no hurry, the proper fix instead of a patch: clean code, one owner of all resources, nothing loaded twice, less CPU and GPU work. The loading screen keeps its 2.5 s minimum. Evidence: `docs/design/resource-loading/EXPERIMENTS.md`. The lessons go into `docs/POST-PROJECT-IMPROVEMENTS.md` when the fix is finished.
- **Android APK is certain**, the web version stays. The owner approved adding Capacitor on `perf/resource-loading` for test APKs (the way NOZVI-GAME-01 uses it): phone numbers so far come from Chrome, not from the app's WebView.
- **Android application id:** `com.nozvi.mangosnake` (owner). It cannot change after the first Google Play release.
- **New dependencies:** `@capacitor/core`, `@capacitor/android` (runtime) and `@capacitor/cli` (dev), all 8.5.2 as in NOZVI-GAME-01; reason: the Android APK. `npm audit` reports nothing for the runtime packages; the CLI's own dependencies have high-severity advisories (build machine only).

## 2026-12-23 - The Android app comes first (owner)
- The app is the priority; the web version stays but is not a priority for now. Performance is measured and accepted **inside the app** on the Redmi 12 and the Xiaomi 11T Pro; the web build only has to keep working.
- Consequence for the asset work: CPU, GPU memory and app size matter most; download time on a slow network matters less.
- **Vendored Rigby2D, second local patch (ASSET-R10):** rigs draw from the texture Phaser uploaded instead of uploading every atlas page again. Phaser owns and deletes it. Reason: half the GPU memory of the rigs, and no upload while a rig is drawn for the first time. Rejected: letting Rigby2D own the texture, because Phaser would then upload it anyway.
- **Reveal art is its own bundle (ASSET-R11, lead):** every player can buy a skin, so rays and reveal effects load after the run files for everybody, the machine only once unlocked. The three ray textures stay on the GPU as before (deviation from the first spec table): freeing them would upload them again during a reveal.
- **Only used files live in `public/` (owner asked for the clean-up, 2026-12-23):** everything there ships in the app. Source pictures go to `assets/raw/` or `docs/design/`; `tests/game/assets/publicFiles.test.ts` guards it.
- **Unused texts removed (owner, 2026-12-24):** 126 keys left over from earlier screens. The MEC specs (§8) still name some old message keys; the game shows the short bar texts since HUD-TOP: `banner.new.X` -> `bar.new.X`, `skill.reject.X` -> `bar.reject.X`, `toast.mangoStolen` -> `bar.tip.stolen`, `tip.orb.first` -> `bar.tip.orb`, `death.X` -> `cause.X`. The old wording and translations are in git before this commit.
- **Remotion trial clip removed (owner, 2026-12-24):** it was only on the debug art page (entry of 2026-11-07) but shipped in the app.
- **Menu music starts by itself in the app (owner, 2026-12-23):** when Home opens, with a soft fade-in and without a tap; the sound settings still count. Checked on the Redmi 12: the app's WebView plays through the game's audio route before any touch. On the web the first tap stays necessary. Built together with the sounds still owed (Results phrases, purchase, insufficient coins, collision) and the sound groups (ASSET-R13), **after** the technical work.
- **Studio intro becomes a still picture (owner, 2026-12-23, later):** the animated studio intro is not needed. Not scheduled yet; the picture comes from the owner.
- **Tabs prepared behind the loading picture (owner, 2026-12-23):** a longer loading (about 1 s was named for the Redmi 12) is accepted in exchange for no freeze on the first visit of a tab. Final go after the Redmi numbers.
- **Pictures ship as WebP q90 with lossless alpha (ASSET-R14, owner approved the art 2026-12-24):** compared picture by picture with the PNG. Masters stay untouched in `assets/raw/png/<same path>.png`; copies are committed, made by `tools/art/shipPng.py`. Rejected: q80 (0.5 MB less, more loss on small saturated art); converting during the build (needs an encoder on every build machine, and dev would show other pictures than the app); WebP bytes under a `.png` name (the T8 trial). WebP does not lower GPU memory.

## 2026-12-24 - Clean-up before features: guards first, then removal (owner)
- **Scope (owner):** this phase is clean code, removal of leftovers and architecture. The economy gets a phase of its own for discussion; nothing of it is decided.
- **Golden runs guard the rules (CC-01..CC-03):** 120 recorded runs (30 levels, 2 seeds, shipped config and director on) over a frozen config. Swapped random draws in spike, gate, bomb, npc and coconut are all caught. Rejected: the live config (every tuning change would break the recordings).
- **No import cycles, scenes on top (CA-03, CA-05):** `hazards/families.ts` holds the family list, the registry fills it; reading it before that throws instead of meaning "no hazards". Rejected: a list of tolerated exceptions, because all of them could be fixed.
- **`HudScene` needs the UI bridge:** the Phaser Pause, Countdown and Game Over drawings only ran without it, which never happens in the app. The HUD tests moved to the bridge path first. It now throws without a bridge.
- **`noUnusedLocals` is on**, instead of a lint dependency.
- **Death lines removed (owner):** nothing showed them since GAMEOVER-R1. **Kept:** the unused `juice.banner` numbers, because removing them touches the config schema.

## 2026-12-24 - Presentation config leaves the rules layer (CA-04)
- `Balance` (core) holds rules, economy and session numbers; `GameBalance` (`src/game/config`) adds `audio`, `ui`, `juice`, `motion`, `skinAnim`, `flow`. `config/balance.json` stays one file.
- Rules are checked first, then presentation, so with two faults the one reported first may differ. `meta/settings.ts` still reads `audio` from the JSON.

## 2026-12-24 - docs/ keeps what is still used (owner)
- **Kept:** GDD, STATUS, DECISIONS, PLAYTEST, MEC and ART specs, measurements, research, and the 32 feature specs whose requirement IDs the code cites (`docs/specs/features/`); their IDs are defined nowhere else.
- **Removed:** 62 finished plans, 9 replaced specs, D2 / D3 mockups with `tools/design`, the pictures made on the way to the marble machine, rejected icon drafts and sound takes. They stay readable in git (`git show 2dd0491:<path>`), so the repository's history does not get smaller.
- **Folders:** `docs/superpowers/` is gone; plans live in `docs/plans/` only while the work runs. The `endgame` takes stay, because the open Results phrases describe them.

## 2026-12-24 - Vite 8.3.8 (owner approved)
- Smallest step that closes the dev server advisory (first fixed in 8.3.7); no other direct dependency changed. `npm audit` still lists 1 high and 3 moderate findings, all under `@capacitor/cli` (`tar`, `xcode`, `uuid`): a build tool, not in the app; fixed the same day with `@capacitor/cli` 8.7.2 (owner approved). `@capacitor/core` and `@capacitor/android` stay at 8.5.2: they ship in the app and had no finding.

## 2026-12-24 - Debug is a separate build, reached through neutral seams (DBG)
- One gate in `main.ts`: dev server or `VITE_DEBUG=1`, and `?debug=1`; the native app of a test build needs no query. `vite build --mode debug` sets the flag, so no new dependency and no `.env` file.
- Debug changes the game through its save plus `session.reload()`; where behaviour must differ it is injected (shot source, run planner). `skipTo` and "unranked" runs stay in core and session as neutral functions.
- The run log keeps the stored names `debug` and `debug_skip`, so old saves and logs load and stay out of the statistics.

## 2026-12-24 - Full screen on Android without a new plugin (FULL-R1..R3, owner approved)
- Capacitor 8 already ships `SystemBars`; its `hidden` option hides the bars at the start and a few lines in `MainActivity` hide them again on focus. `@capacitor/status-bar` was not needed.
- `appCategory="game"` is set with the portrait lock, because newer Android versions ignore a fixed orientation on large screens for apps that are not games.
- The canvas limit went from 1200 to 1320 (22:9) instead of stretching: the Redmi 12 needs 1232 once the bars are gone.

## 2026-12-24 - .env stays local, .env.example is in git (owner)
- The owner keeps `.env` on the machine; git holds the template. So a fresh clone cannot build before the copy is made: the build stops with a message that says so.
- One check (`parseAppInfo`) serves the build and the app; Gradle reads the same file, so Settings and the APK cannot show different versions (they did: 0.5.0 and 1.0).
- Tests get fixed values from `vitest.config.ts` and need no `.env`.

## 2026-12-25 - App icon 7A: the skins around the mango treasure (ICON-R1..R3, owner)
- **Decision (owner):** icon 7A, five skins looking at one glowing mango on the loading-screen background. Chosen over the lead's pick 7C (three animals), which reads better at 48 px and below.
- The Android picture is scaled to the 66 dp safe zone inside plain teal instead of being split into layers: the glow cannot be cut out cleanly. The price is no depth effect when the launcher moves the layers.
- Exported with Pillow, as in the other `tools/art` scripts; `sharp` was not added.

## 2026-12-25 - Brighter in-run backdrops for biomes 2-6 (owner)
- **Decision (owner):** the five vivid backdrops shown in the mockup `run-look` are approved as they are. The lead and agy had proposed to tone down biomes 3, 4 and 6 (glare in long play, biome 4 close to the mango colour); the owner kept them. This replaces the "deep, 25-45 %" rule of `background-style-guide.md` for the in-run backdrops; the guide is updated when they are built.
- **Decision (owner):** swipe hand 2 (plain white hand). With one skill the energy bar stays as in the game today: only the equipped half fills, from the centre (HUD-SKILL-R2 / R5 unchanged; the left-to-right idea is dropped).
- The new skill strip is approved in direction only; the owner wants adjustments, not listed yet.
- **Decision (owner):** the backdrops of all six biomes are approved. The top row (pause, level, star) and the skill icons are redrawn to match the leafy skill buttons; mockup `run-look/hud.html`, not approved yet.
- **Decision (owner):** the new clock, shield and mango rain icons stay, each with a not-enough and an enough-energy state; tail snip is redrawn. The picture-based top rows (A teal glass, B cream) are rejected: the top row is polished in code, with no extra pictures to load.
- **Decision (owner):** no leaves on any HUD part; tail snip shows scissors only; everything else in `run-look/hud.html` is fine. Sockets, rail and energy badge became vector as well, because the leaves were part of the pictures.
- **Decision (owner):** the design `docs/specs/features/2026-12-25-run-look-design.md` is approved.

## 2026-12-25 - Render scale and the orb pull (owner)
- The owner saw jagged buttons, icons and effects. Cause: a 540 px canvas stretched 2x on a 1080 px phone. D3-R7b is now built: canvas = 540 x R, R = device px / 540, between 1 and `ui.renderScaleMax` (2). Scene coordinates stay 540 wide; cameras zoom by R and texts are drawn at R. `MetaBg` already fits its cameras to the canvas.
- The phone comes first; a desktop window gets its own R from the same rule. **Gate (owner): the Redmi 12 test.** R = 2 fills four times the pixels; if it costs too many frames, lower `renderScaleMax` (1.5 fills 2.25 times).
- Eaten orb: option 2 of three animated mockups (the orb is pulled into the bar). The number changes at once, not on landing, so it never lags behind what a skill can use. The unlock of a skill keeps its dots.

## 2026-12-25 - RUN-LOOK built (lead)
- `boardContrast.test.ts` stayed as it is; it changed four floor pairs of the mockup (biomes 1, 3, 4, 5 are darker or calmer in the game).
- The HUD parts are SVG strings turned into textures once, and fills are cropped pictures: no `Graphics` is redrawn per frame except the countdown ring.
- The swipe hand fades out fully at the end of its loop (it stopped at 45 % before): a large hand jumping back would be seen.
- `d4run.energy.trackBorder` is now the bright edge of the energy rail, so the contrast test guards a colour that is on screen.
- **Open (owner):** 22 of 670 real bar messages (es, pt, fr, de, id, vi) are wider than the bar at the 14 px minimum of HUD-TOP-R5, as before RUN-LOOK, and the message font has no Vietnamese accented letters (a fallback font draws them). Nunito has them but is wider (41 messages too long). Proposal: Nunito, and two lines at 11 px for long messages.

## 2026-12-25 - Marble machine feedback (owner)
- The owner approved the animated mockup: landed marbles vanish, running bar under the machine, egg hit effect, banner for the total. This reverses the 2026-12-24 choice of no panel over the machine; the banner starts at five marbles, so small series are not interrupted (MM-R87..R91).
- Lead: quick taps on PUSH must not close the banner by accident, so it ignores taps for `bannerGuardMs` (400). `sumGrowStep` / `sumGrowMax` are gone with the growing label.
- Vietnamese words in the new parts use Nunito: Lilita One has no Vietnamese letters. The reveal's older hint ("tap the egg") still mixes two fonts.

## 2026-12-25 - One door for debug (owner)
- The owner asked for every debug tool inside the DBG button, with marbles to test and control of the odds. This lifts "No new debug controls" of MEC-009-R9 (DBG-R10).
- Lead: the odds are changed in the injected shot source, on a copy of the config, and are never saved, so the real rules and the real odds sheet stay as they are.
- Lead: the `ui:dialog-open` event had no other user than the old debug sheet and is removed; the FPS line starts off.

## 2026-12-26 - Hard maps, slice 1 (lead; design approved by the owner)
- Timed pieces are one new family beside the random ones, drawn through the existing gate, spike and coconut views; the random families stay as they are for director-on runs.
- The state key `families.pieces` exists only while a biome has pieces, so the golden runs of the other biomes did not change.
- The blueprint editor keeps `pieces` when it saves but does not draw them yet; a wall on a piece or a lane is an issue and blocks Save.
- The map name of biome 4 is new in all ten languages (AI-provisional except en).

## 2026-12-26 - Merge into v0.6; shop and Rare body research (owner)
- The owner accepted the shop and Rare body research as the foundation and asked to merge the work. The single numbers and the change "a Rare may have a body pattern" are still open.
- Merged in one go: resource loading, clean code, app icon, in-run look, marble feedback, debug panel, hard maps slice 1, research. The Redmi 12 measurement of the in-run look comes after the merge, not before.

## 2026-12-26 - Egg pocket sound, and how missing sounds are made (owner's pick; lead)
- The owner refused five short egg sounds ("buried", "not wow") and chose version 6 of the next round: hit, run up, warm open chord, creature.
- sfx-skill (sounds written as layers) against agent-audio (Stable Audio 3, prompt to WAV), tried outside the repo: the layers give exact notes, length and level; the prompted takes were too low for a phone or had bells against the prompt. Lead: short and frequent cues as layers, melodies from the approved instrument takes; a generator only for textures.
- Nothing from Stable Audio 3 is in the game, so its licence does not apply to it. No new dependency.

## 2026-12-26 - Ten marbles a batch (owner)
- The owner: the row of ten blue marbles loses one with every landing, but PUSH could fill it up again without end. Now ten marbles are one batch (MM-R71).
- Lead: a series and a batch are the same thing, so the limit lives in `seriesModel` and the big total comes after every full batch. Odds, prices and pay-out are unchanged.

## 2026-12-26 - Four cues instead of beeps (owner's picks)
- The owner picked by ear, on a page with the real music and timing: run won 1, skill unlocked 2, start of a run 1, refused 1 (AUD-R19).
- Lead: a win reuses the engine event `died` (fade the run music, menu music later on Results) instead of a new one: the end of a run sounds the same way either time, and the mix model stays as it is.
- Lead: the start sound replaces the tap on every button that starts a run; two sounds on one press were heard as a fault in the marble machine (AUD-R18).

## 2026-12-26 - The music makes room (owner)
- The owner refused three trial mixes (-5 to -12 dB): the music has to get out of the way. Asked for: silence while loading, a slow rise, silence on Results until its own sounds are over, music nearly gone under the total and a new skin, one track leaving before the machine's begins (AUD-R20).
- Lead: level 0.08 and a from / until pair per cue instead of one hold time for all; the times follow the files. Checkpoint, biome and skill unlock follow the same rule; frequent sounds (level, mango, orb, coin pocket) do not lower the music, or it would pump.
- Lead: `loading` is a screen of the mix model without a track, so no other part needs to know about silence. The crossfade is gone.

## 2026-12-28 - All six biomes are final (owner)
- **Decision (owner):** the biomes of the game are locked as shown on `docs/design/mockups/d4/biomes/`: order, names, backdrops and floor colours, the map and the build-up of all 30 levels, obstacle families and their timing.

  | Biome | Levels | Name | Map | State |
  |---|---|---|---|---|
  | 1 | 1-5 | Aqua Marsh | Twin Stones | in the game |
  | 2 | 6-10 | Berry Jelly | Field Corner | in the game |
  | 3 | 11-15 | Mint Frost | Ice Channel | in the game |
  | 4 | 16-20 | Sunny Pop | Coconut Fort | in the game |
  | 5 | 21-25 | Indigo Plaza | Cat Street | to build; chickens slower on L23 |
  | 6 | 26-30 | Cosmic Fruit | Shifting Garden | to build |
- **What this means:** a change to a map, an obstacle or a timing needs the owner's word first. Still open, without touching the maps: the exact chicken speed on L23, the drawn cat and chicken, fixes for a level the playtest proves unfair (proposed to the owner, not changed quietly).
- **Where the data is:** `config/terrain.json` (biomes 1-4), `docs/design/terrain/hard-maps.json` (5 and 6 until they are built).

## 2026-12-28 - Owner approves the biome mockup: maps L21-25 and the look of L1-30
- **Decision (owner, on `docs/design/mockups/d4/biomes/`):** Cat Street (L21-25) is approved, with slower chickens on L23 only; hedge, storm and bomb keep the look of the concept sheets (the hedge stays a violet jelly block with a face); the pictures of L1-20 are approved, rock and fence as frame sheets included, and the keyhole of the open gate stays.
- **Still to be shown:** the drawn cat and chicken. The mockup used the ginger, tuxedo and duck skins as stand-ins.

## 2026-12-28 - Rock and fence play frame sheets made from their rigs (BOARD-ART-R15)
- **Request (owner):** make every obstacle a texture and test it in the game; this changes "rock and fence keep theirs" of the entry below. The owner approved the look the same day.
- **Choice:** the game draws the calm clips once from the rigs into textures (20 pictures per second). Same look, no new download, follows any change of the rig; the rig still plays the crash.
- **Alternatives:** still pictures with math motion (loses the faces and the sleep); sheets made offline (a bigger download, a second source of the look).
- **Cost:** about 21 MB of texture memory (computed) and about 240 ms once, when the first run starts on the Redmi 12.

## 2026-12-28 - Board pieces: pictures for the map, rigs for characters (BOARD-ART)
- **Decision (owner):** map pieces (gate, spike, coconut, ice, hedge, ring, bomb, Tail Snip wall) are sprites of one atlas; cat and chicken become Rigby2D rigs; rock and fence keep theirs. The art comes before the maps of biomes 5 and 6 (HARD-MAPS had it last). Look: gate A without padlock, golden coconut.
- **Why:** a rig per cell costs CPU on the Redmi 12 (TI-04) and biome 6 can show about 100 cells; code-drawn shapes are cut into triangles every frame (TI-03, TI-56). Seen side by side in `docs/design/mockups/d4/board-art/`.
- **Trade-off:** sprites do not bend; squash, tremble, blink and turn are math on the snapshot. Speed on the Redmi 12: L15 37 to 54 fps, L20 47 to 53 fps (PLAYTEST 2026-12-28).

## 2026-12-28 - The blink fix of 2026-11-19 is in the game, rebuilt
- Context: the fix for the round dots (owner bug, entry 2026-11-19) stayed on the cloud branch `ccr-e8439e06-xspfcy` and never reached a version branch. The bug was still there on v0.6, stronger with the bead body and the head rigs.
- Lead: same idea, new code. `SnakeFade` draws the visible opaque parts (body layer, static head or rig with its props) into one board-sized texture on a faded frame and fades that. The parts are hidden by alpha 0, not by `visible`, which already means "this head is in use". The texture is made at the first blink, so most runs never pay for it.
- Lead: a local patch in the vendored Rigby2D runtime: a rig projects by `projectionWidth` / `projectionHeight` (the target Phaser is drawing into) instead of the canvas size; drawn into a texture it was squeezed before. On the canvas both are the same.
- Alternatives: a canvas-sized texture without the patch (about 2.4 times the pixels per faded frame on a tall phone); a merge of the old code (it knows neither rigs nor the render scale).
- Evidence: headless Chrome 360x780@3, level 3: the faded frame equals 45 % snake over the ground (mean difference 0.4 of 255, only edge pixels differ). Not measured on a phone.
- Not taken from that branch: the `eyepack` capture driver (needs Playwright and drives the Phaser menus that are DOM now) and the bot switch without terrain (it would also change the grid today).

## 2026-12-28 - Patrol monsters of the original concept instead of cat and chicken (owner)
- **Decision (owner):** the two patrol characters of L21-30 follow the original concept (`challeng-03`, row `npc`: a fat jelly blob, slow; a beetle, fast). A creature that lies in wait and watches the player is welcome too. The cat and chicken drafts were too far from the concept.
- **Why:** the BOARD-ART design said "no concept yet" by mistake, so the first drafts were made without it. Round one-piece monsters also read better at 20 to 31 px and cannot be taken for the cat skins of the player.
- **What stays:** maps, routes, speeds and rules (MEC-015, HARD-MAPS). "Lurker" is a look, not a new behaviour.
- **Picked (owner, same day):** L1, the one-eyed jelly, and L2, the clay pot with peeking eyes. Lead: the jelly takes the slow role (it is the fat jelly of the concept), the pot the fast one.
- **Approved (owner, 2026-12-29):** layered pictures moved by math (body, pupil, blink; pot, eyes, lid) instead of the Rigby2D rigs planned for cat and chicken. Both are one-piece front views, so walk clips per direction add nothing, and sprites cost less on the Redmi 12.
- **Done 2026-12-29:** names in GDD, MEC-015 and the texts. The keys `cat` and `chicken` in code and data can stay (lead).

## 2026-12-29 - Levels 21-25 built: speed of the pot, name of the map (lead)
- **Speed on L23:** 300 ms per cell (220 from L24), the owner's wish of 2026-12-28. It is clearly slower to the eye, still faster than the jelly (400), and its round trip (2400 ms) fits the 4800 ms beat of the jelly. Measured with 600 runs of the bot that only reacts: 8-10 % of the runs clear L23 at 220 ms, 7-11 % at 300, 9-12 % at 400, 13-18 % at 550. So a slower pot alone does not make L23 easier for that bot; the owner's play decides about more.
- **A new speed starts at the first cell of the route:** changing it in the middle would bring one step early, without a warning.
- **Name:** the bar said "Backyard Pens"; the map is now "Sneaky Street" (vi "Phố Rình Rập"), because "Cat Street" has no cat any more. The introduction says "They are watching!" ("Có kẻ canh me!", the owner's words).
- **Alternatives:** a speed table per level in the balance (one more place to look); a new piece for L24 (the monster would vanish and warn again at the level-up).

## 2026-12-29 - Levels 23-25 made easier: the pots guard the corners (owner asked, lead chose)
- **Decision:** the four peeking pots walk three cells (was five), one column further out (x 1 and 13, was 2 and 12), at 350 ms per cell on L23, L24 and L25 (was 300, then 220). Walls, jellies and gates stay. This replaces the speeds of the entry above.
- **Why:** the pots alone make these levels steep. The bot that only reacts clears 34-41 % of 300 runs without them. Slower pots on the old route hardly help (11, 10 and 2 % at 400 ms), because the old route closed the whole end of a house next to its door. Now the column next to the house is free.
- **Measured (300 runs, bot that only reacts):** L23 8 -> 16 %, L24 4 -> 19 %, L25 1 -> 9 %. For comparison, 40 runs: L20 20 %, L30 5 %. L23 and L24 are equal within the noise. The bot that plans ahead clears all levels.
- **Alternatives:** no new pots on L25 (13 %, but the last level would lose its second pair); 300 ms on the new route (17, 19 and 6 %); pots at 400 ms (as slow as the jelly, so the two roles look the same).

## 2026-12-29 - Levels 26-30 built: hedges, storm and bombs as pieces (lead)
- **Storm and Shield:** all authored pieces are one hazard family that a Shield breaks, but the storm ring must stay (MEC-018, MEC-019-R7). `HazardFamily` got an optional `breakableAt` per cell. Alternative: a second family only for the ring (its own clock, state key and biome change for one piece).
- **Storm and food:** the random storm waits when it would cut off the mango; the authored one is always on time and moves the mango first, because the map proof counts on its beat (HM-R9).
- **Bomb rules are shared:** `stepBomb` and `newBomb` serve the random and the authored bomb, so MEC-017 has one home.
- **Name:** "Final Garden" became "Shifting Garden" (vi "Vườn Đổi Cửa"), the name of the approved design. The new names in the other eight languages are provisional.

## 2026-12-29 - The dangers of the garden take turns (owner)
- **Decision (owner, after playing):** the levels are hard although the snake is slow, so the obstacles alternate, and memory must not grow. Lead: one round of 28.8 s on L27-30, spikes -> storm -> jellies -> bombs, with the hedge doors all the time (HM-R15).
- **Measured (200 runs, bot that only reacts):** L28 55 -> 64 %, L29 7 -> 28 %, L30 4 -> 28 %. Speed, quotas and walls are unchanged.
- **Memory:** nothing new is loaded; the board reuses its sprites (99 at most) and 102 textures stay 102. Heap after a forced garbage collection: 54.8 MB after 5 s, 54.7 MB after 60 s of L30.
- **Alternatives:** longer turns for the jellies (L29 25 %, no better); fewer pieces (every level would lose one of its ideas); a slower snake (the speed is not what makes it hard).

## 2026-12-29 - Audience 13+, marble machine stays, no purchases; shop numbers for a playtest (owner)
- The owner: the target audience is **13+**, the marble machine stays, and to offset it there are **no in-app purchases** (confirms GDD section 9). The numbers of the joint proposal of 2026-12-26 (half a marble per mango, 15 welcome marbles) are the starting point for a playtest, not final; its Rare price and egg weights are replaced by the shard rules below.
- Alternatives: children included (Google's policy for children forbids simulated gambling, so the machine would be at risk); 16+ (changes no rule we found and loses players of 13 to 15).
- Consequence: answer the age rating questions truthfully before a release; Apple may still rate the machine 13+ or 18+. The store listing must not look made for small children. Opt-in ads are not decided here. The daily gift is coins and marbles, every 7th day a green egg; eggs are green / purple / gold for Common / Rare / Epic; no counter for the 40-marble guarantee. A missed day keeps the progress. Commons are won or bought whole; Rare and Epic come in shards for a skin the player picks, coins buy shards, and an egg whose colour is complete becomes the next colour. Prices for the playtest: Common 800 coins, 10 Rare shards 600, 10 Epic shards 1,200, each pack once a day; 80 and 200 shards a skin (lead's proposal, the owner changed only the prices) ([research](design/economy/2026-12-29-daily-check-in.md), sections 4.1 and 9).

## 2026-12-30 - Economy v2 after the review (owner)
- **Decision (owner):** a locked Rare or Epic shows its name, the face stays a silhouette that fills with purple or gold; the faster pace of the corrected simulation is fine until the playtest; stock and exchange of "?" shards move from step 4 into step 2.
- **How we work (owner):** the lead splits and hands out the tasks without asking for each plan. The owner hears of everything that touches the GDD and approves looks by eye; when a look is not certain, several mockups.

## 2026-12-30 - Economy v2, step 1: choices while building (lead)
- **`settleRun` repairs the days itself (ECO-R20)**, besides the commands of the session: a run is the most common moment after a corrected phone clock, and a caller that forgets the repair would block the gift for days.
- **`complete` against `full`:** an egg that pays coins says why (all Commons owned, or no room for "?"), because the reveal shows two different things.
- **Simulation:** the players are a TypeScript module that Vite loads (`tools/economy/play.ts`), so the tool and its test run the same code as the game. The test fixes no day counts: they belong to tuning and to section 1 of the design.

## 2026-12-30 - Shards are puzzle pieces; the egg pocket changes (owner)
- **Decision (owner):** shard style B2 (puzzle) of mockup A. The picture in the Mystery pocket has to change: the colour is drawn only after the hit, and today's gold and purple capsule looks like a promise of a Rare or an Epic.
- **Decision (owner):** egg style A1 (classic); the pocket shows one pearly mystery egg (P1 with M1). Rejected: a changing egg looks like a game of timing, three eggs look like equal odds.
- **Decision (owner):** egg colours 70 / 25 / 5 instead of 60 / 30 / 10; without an Epic 73.7 / 26.3. A green egg still gives a whole skin, purple and gold 10 shards. Simulated, average player: all 14 on day 18 (was 16), first Epic day 17 (14), all 17 on day 32 (27).

## 2026-12-30 - The 7-day gift is an icon on Home (owner)
- **Decision (owner):** the gift gets an icon on the Home screen as in other games, and its egg is opened there, not at the marble machine (G1 and G2 of mockup B are dropped; G2 also stood where the row of ten marbles is).
- The row of ten marbles under the machine (MM-R88) stays as it is.
- Open: icon, place, and whether the gift needs a finished run (rule today, ECO-R14) or only a tap.

## 2026-12-30 - Gifts take turns, shards carry the avatar (owner)
- **Decision (owner):** coins one day, marbles the next: 50, 10, 100, 15, 150, 20, then the egg. In all 300 coins and 45 marbles a week instead of 180 and 18. Simulated: a light player owns all 14 on day 100 (was 132); the others hardly change.
- **Decision (owner):** the egg breaks as today, only in another colour. Shards show no animal head: a piece with a part of the avatar, "+10" and the total, flying like the marbles on Results.
- Lead: `dailyGift.steps` in the config is a list, one entry per day; its length gives the day of the egg.

## 2026-12-30 - Economy v2: looks approved, building starts (owner)
- **Decision (owner):** the mockups are approved. Shard piece V2 (avatar in the colour of the gem), gift icon "calendar" (draft d3). The gift needs a finished run and its icon stands on the right under the logo (H1), as advised.
- Lead: a locked Rare or Epic on Skins is S2, the filling silhouette with the number on it; the owner agreed to the advice in general, not to this point by name, so it is shown again on the phone. Below 32 px a plain piece is used: the tinted faces look alike there.
- Lead: a piece is composed once per skin on a canvas and then used as one picture, so ten flying pieces need no blending on the phone.

## 2026-12-30 - Economy v2: the game switches over (lead)
- The marble machine, runs, prices and Skins use the rules of economy v2 only; the old keys (`marblesPerMango`, `rarityWeights`, `duplicateCoins`, `skins.prices`) and the code behind them are deleted, not kept beside the new ones.
- The "collect" mark shows the skin the next shards really go to (ECO-R9), also when the player never chose one.
- A shard is drawn on a canvas in `src/game/assets`, because only that folder may load files (ASSET-R1); the three eggs belong to the `reveal` bundle, because the egg of the daily gift opens on Home.
- When the app comes back on another day, the open menu screen is drawn again; a screen that is busy with a reveal or a dialog stays, and the next screen has the right day.
- Debug "Next day" moves the stored days back by one, since the clock of the phone cannot be moved from the game.

## 2026-12-30 - Daily gift on Home, Results and Settings (lead)
- With the switch off an earned egg stays reachable: Home shows the egg alone, without count and dot, until it is opened (ECO-R17 before ECO-R18).
- Several waiting eggs open in one chain like at the machine (MM-R76); each is drawn and saved only when its own reveal starts, so closing the app loses nothing.
- The Settings tab had already started to scroll at 360 x 640; with a ninth row the rows are 34 px there and 36 px at 760 to 839 px, so that everything shows without scrolling (META3-R14).

## 2026-12-30 - Economy v2: machine and reveal (worker, for the lead to confirm)
- **Rare keeps the big show, in purple.** The plan moves "the gold path" to Epic; the owner wants the breaking of the egg exactly as today. So white-hot flash, two shockwaves, confetti and times stay for Rare and Epic alike, and only gold itself moved.
- The drawn egg shrinks to its waiting place before the reveal takes it: the landing beat stays untouched, at the price of about one second more for a single egg.
- A pack that completes a skin counts in the total of a series as shards and as a skin: the player saw both.
- Shards do not close by themselves (mockup B2); coins do, as before.

## 2026-12-30 - Economy v2 after the owner's first play (lead)
- **Draw after the last landing.** The result is still saved at the press (ECO-R7); only the show moved. All eggs turn at once and stop one by one instead of one full draw per egg: with three eggs that is about one second more, not six.
- **No choice of the collecting skin.** The button read as an action but was a state. The rule of the save stays (last pack bought, then most shards), so the save version does not change; `setCollect` is removed.
- **Pieces of the egg are pictures per colour, not CSS filters:** a filter on 40 moving sprites is expensive on the Redmi 12; the 24 files are small (`tools/art/eggBreak.py`).
- The second ray fan of a gold egg was purple (MM-R65); it is gold now, so no other colour shows.

## 2026-12-30 - Reduce Motion removed (owner)
- **Decision:** the whole feature goes, not only its switch: the setting, `prefers-reduced-motion` of the phone, every branch, CSS rule, number and text. Normal motion is unchanged; the still pictures for a phone without WebGL stay.
- **Void rules:** GDD 3 (accessibility), P3a-R8, D3-R28, MOT-0-R6 and the "reduced" halves of MOT-1 to MOT-4, SKA-R9, LOGO-R8, BODY-JELLY-R8, BOARD-ART-R6 (still pictures), ANIM-HAZ fallback for it, LOAD-R6 (its first case), RES-MF-R7, MM-R45, MM-R67, MM-R78 and MM-R86 (their Reduce Motion part), and any other line about it in older documents.
- **Cost, accepted by the owner:** a player who turned animations off on the phone now gets shake and flashes, and nobody can turn them off.
- **Save:** the old field is dropped by the settings sanitizer when a save loads; the save version stays 7.
- `resolveDisplay`, `osDisplay` and `setDisplaySettings` went too: since D3-R3 the look is always light, so Reduce Motion was their only use. `boardTheme` stays in the save, unused.
- `uiHost.syncReducedMotion` also switched the live background on once it was ready; that half lives on as `syncScreen`.

## 2026-12-30 - No switch for the daily gift (owner)
- The switch of ECO-R18 is gone with its saved field, its icon and the state "only an egg is left". A save that had it off gets the gift again; the save version stays 7.
- It was made for the EU proposal of November 2026 (research, section 4). If that becomes law, a switch may have to come back.
- The rows of Settings keep their height (the owner likes the screen as it is); the free room stays at the bottom.

## 2026-12-30 - Onboarding (owner and lead)
- Owner: the egg is the hero of the intro; first run without skills and pause; Slow-mo for finishing it; 10 marbles with a sure green skin; two pages for the double tap; no text about the guarantee at the machine.
- Lead: one step in the save instead of several flags; a missing step means `done`, so nobody who plays today sees it, and the save version stays 7.
- Lead: `skillsOff` exists in state and snapshot only while it is on; so the golden runs prove that all other runs did not change.
- Lead: Slow-mo is open from level 1; what keeps it away from a new player is the first run, not a level. The 10 marbles come at the end of the first run, not at the start, so they are a gift one sees.
- Lead (2026-12-31): the guide decides by the element, not by its place, what may react: a filter on the page root refuses presses, keys and scrolling for everything but the lit element. A covering layer with a hole would let neighbours through and break with every re-draw.
- Lead (2026-12-31): the sound engine asks the platform whether it may play before a touch instead of asking which platform it is; a browser that says no gets one tap before the intro. Only a new player's start uses it, everybody else is as before.
- The orb tip now goes to players who never cast a skill; before, it was lost for everybody who reached level 2 before the first orb came.

## 2026-12-31 - Sounds of bomb, storm ring and hedge (owner and lead)
- Owner: bomb 2, storm 1, hedge 1, picked on a listening page with the music and the timing of the game.
- Lead: these three first, because they are rare (2 to 8 a minute each) and deadly. Gates, spikes and patrols beat up to 123 times a minute on L25; a sound for each beat would be noise.
- Lead: warnings are read from the snapshot, not from new events, so the rules and the golden runs stay as they are, and a warning can end when its picture ends.
- Lead: eight WAV files, 0.7 MB, loaded with the others at the first touch; AAC for all effects is a point of the resource loading track.
- Owner (second round): gate 2, spikes 1, coconut 1, heard within 3 cells of the head. In a recorded 30 s of level 20 that is 22 sounds instead of 36; 2 cells gave 15. Patrol monsters stay silent (lead).
