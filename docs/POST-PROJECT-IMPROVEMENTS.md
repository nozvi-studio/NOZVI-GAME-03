# Post-project improvements

When the owner formally declares the whole project done, open this file during that session. Surface the pending items in the completion handoff so the owner can decide which improvements to schedule. Keep this list deferred until project completion.

## Deferred improvements

- [ ] Align the branch hierarchy in [AGENTS.md §6](../AGENTS.md#6-code-rules) with [CONTRIBUTING.md](../CONTRIBUTING.md#branch-structure). The guide describes task branches under a version's Dev, Fit or Refactor branch. AGENTS.md still describes task branches created directly from the version branch. Obtain owner approval before editing AGENTS.md.
- [ ] Review whether the contribution guide is ready to reuse in other repositories. Walk through one task from branch confirmation to integration, checking the branch creation commands, Conventional Commits examples, and PR base and head. Record any changes needed to make those examples reusable.

### AI collaboration and repository maintenance

- [ ] **Branch creation.** Make branch confirmation consistent across AI contributors. Before creating a task branch, confirm the exact parent branch, task branch, merge target, and local merge or GitHub PR workflow when the owner has yet to specify them.
- [ ] **Code conventions.** Define one naming and code-style guide with examples for packages and modules, classes and interfaces, functions and methods, fields and properties, parameters and local variables, constants, and configuration property keys. Check existing conventions and compatibility requirements before proposing renames.
- [ ] **Cleanup co-worker.** Define a dedicated co-worker role that uses the approved conventions to audit and clean up the repository. Give it a scoped set of files, require behavior-preserving changes, and review a small batch before broader cleanup.
- [ ] **Completed plans (in force; done for the old ones 2026-12-24).** Plans live in `docs/plans/` and are deleted when their work is complete. Keep enduring requirements, decisions, and verification evidence in the corresponding project records, and remove links to deleted plans from the docs map and active status.
- [ ] **Clean up after every task (owner rule, 2026-12-23, extended 2026-12-24, in force now).** Research, tests, browser runs and trials create many temporary files. The work is done only when they are gone:
  - **A feature declared done has no temporary files left:** mocks, mockup pages, trial tests, comparison pages, test builds and captures all go.
  - **While working, keep them together:** one folder per feature, named after its branch (`tmp/<branch>/`, or outside the repository), with a short `NOTES.md` that lists what else was created and where (other folders, servers, phone data). Deleting the folder and working through the list is the clean-up.
  - A test that guards the feature is not temporary: it lives in `tests/`. A script worth keeping goes to `tools/` and removes what it creates itself. Example: `tools/qa/shot.mjs` left a browser profile per run, 643 MB in one day, until it was made to delete it (2026-12-24).
  - On the owner's phone: save the player's data first, put it back afterwards and compare it.
  - Keep temporary files outside the repository, in one folder per task. Inside the repository only `tmp/<branch>/` is allowed (git-ignored).
  - Before reporting "done", delete what the task created: browser profiles, trial builds, screenshots, traces, logs, downloaded files. Stop the servers and browsers it started, remove the phone's port links, and check that the ports are free.
  - First move what must last (numbers, conclusions, the few pictures that prove something) into the right document.
  - Delete only what this task created. List older or unknown files with their size and ask the owner.
  - The final report says what was deleted and what was left, with sizes. Example of the cost: on 2026-12-23 one day of phone measurements had left 1.4 GB of trial builds and browser profiles, and the repository's `tmp/` held 409 MB from November and December. An old server that was still running also answered in place of a new build, and a measurement got the wrong label.
- [ ] **Changelog review.** The owner observed AI contributors checking `git log` without opening [CHANGELOG.md](../CHANGELOG.md). When a task involves checking current changes or preparing a release, read the `[Unreleased]` section and summarize the relevant entries. Use `git log` to cross-check commit and merge history when needed.
- [ ] **Project log and startup context.** Replace the single chronological stream with an index that lets AI find the current version, recent decisions, and task-specific history without reading the full log. Keep active work discoverable from Status and make older entries easy to open by version or task. The owner reported that an initial Claude read-only request already showed about 600,000 tokens in `.token-ledger`. Verify that reading and what the ledger counts, then measure the same startup request before and after restructuring.

### Asset loading (lessons of ASSET-R1..R16, v0.6)

- [ ] **Start with one owner of all loads.** A manifest, one store and a test that forbids loads elsewhere, from the first asset on. Adding them late meant moving every screen, one step at a time.
- [ ] **Order loads by what the player does next:** loading screen, Home, the run, then art behind the menus. Loading ahead without a shared owner made PLAY slower.
- [ ] **Measure on the weakest phone, inside the app, next to a screenshot.** Good numbers twice hid a wrong picture; desktop and Chrome numbers did not predict the app.
- [ ] **Keep `public/` free of sources from day one,** with a test that fails on unused files. Names built in code (`<id>-locked.webp`) make a plain text search wrong in both directions.
- [ ] **Upload one picture per frame and once per rig.** Decoding or uploading many at once is what froze the loading screen, not the download.

### Clean code and architecture (lessons of the v0.6 clean-up, 2026-12-24)

- [ ] **Guard first, then remove.** Recorded golden runs over a frozen config for the rules, contract tests for the scenes, and only then deletions. Prove each guard with deliberate faults: before that, emptying the board drawing was noticed by 2 of about 2,000 tests although line coverage was high.
- [ ] **Move the tests to the path the app uses before deleting the old one.** 32 HUD tests only covered a drawing path that never ran in the app.
- [ ] **Write the import direction down as a test on day one,** without a list of exceptions. Every exception found late (4 upward imports, 3 cycles) could simply be fixed.
- [ ] **When a new screen replaces an old one, delete the old one in the same change,** with its texts, styles, tokens and tests. About 1,300 lines had stayed behind.
- [ ] **Let the compiler find leftovers** (`noUnusedLocals`), and search again after each deletion: every round uncovered more.
- [ ] **One owner per stored file.** Crash records were lost because two parts wrote the same log.
- [ ] **Check research against the code before acting on it.** Most findings held; a few numbers and two statements did not.

### Sound effect design and audio pipeline

- [ ] **Define an SFX taxonomy and spec before generating assets.** Categorize every cue upfront into five standard groups with explicit duration, pitch contour, and envelope targets: (1) UI / navigation (30–180 ms, dry, no melody, 2 light descending beats for refusal/denied), (2) core pickups / high-frequency cues (60–160 ms, gentle rising contour, softened 3–5 kHz to avoid ear fatigue), (3) impacts and actions (60–350 ms, immediate <5 ms attack after trimming to stay synced with visuals), (4) pacing and state signals (50–420 ms, readable by ear without looking), and (5) claims, unlocks, and rewards (180–1000 ms, ascending major intervals, often two-phase physical onset + tonal payoff).
- [ ] **Group related cues into shared Audio Families.** Lock paired or sequential cues to the same instrument/material and vary only pitch, brightness, or beat count so they feel cohesive (e.g. woodblock family for UI click, countdown tick, countdown GO, and shop denied; bubble-pop family for mango, golden mango, shield activate, and shield break; xylophone/marimba family for reward tiers).
- [ ] **Apply reward tiering and tight beat counts.** Scale reward length and sparkle strictly by value so players feel importance by ear: Tier 1 frequent cues stay crisp and brief (e.g. 2-beat level up, ~180–250 ms; small coin claims), Tier 2 mid milestones (320–550 ms: purchase, checkpoint, skill unlock), Tier 3 peak rewards (550–1000 ms: New Best, Common/Rare skin reveal, full Victory).
- [ ] **Use stylized cartoon vocabulary for AI SFX prompts (e.g. ElevenLabs SFX v3).** Avoid realistic or heavy foley words (*dirt, grit, shears, hollow hum, chewing, collapsing, wind*) that bias generation toward raw or eerie outputs. Use playful stylized materials (*bouncy woodblock, bubble pop, toy xylophone/marimba, rubber bonk*), explicit negative constraints (*no dark or scary tone, no reverb, no voice*), and higher prompt influence (50–60%) when enforcing exact 1–2 beat counts.
- [ ] **Standardize the 10-second audition checklist.** Before approving any WAV, verify: (1) trimmed leading silence with near-zero onset, (2) 10x rapid-repeat ear-fatigue test for frequent cues, (3) ~25% volume phone-speaker playback over the actual menu/gameplay music, and (4) sequential pair audition (`Tick → GO`, `Collision → RunLost`, `Collision → ShieldBreak`, `Capsule → SkinReveal`).
