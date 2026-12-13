# STATUS - project memory

**Updated:** 2026-12-13 (resumed; reveal v2 done) **Milestone:** v0.4. **Version branch:** `version/v0.4` (main checkout, still at `45fdb61`). **Note:** this STATUS lives on `feat/marble-s5` because the main checkout has a colleague's uncommitted docs (CHANGELOG / CODEMAP / README / STATUS); merge it over the main checkout's STATUS when merging.
**Full card-by-card log:** `.git/ledger-overnight-2026-12-13.md` (git common dir, not committed) - read it first when resuming.

## Ready to merge into `version/v0.4` (waiting only for a clean main checkout)
- `feat/marble-s5` (worktree `.claude/worktrees/marble-s5`) = Marble S4b/S4c/S4d (colleague) + S5 MEC-009 (payout on death/win only, quit pays 0; save v6 marbleUnlocked; Home star + badge) + audio v1 (music, 6 SFX, Music/SFX sliders, pause fade 600 ms, ducking, first-tap unlock) + i18n (10 languages, AI-provisional; device language saved at first launch, no Auto option; "Applies after this run" hint) + Results screen B (one card, LEVEL/MARBLES/NEXT chips, toast) + Marble reveal v2. All verified: full suite + typecheck, agy QA, visual gates, Sonnet + Opus reviews.
- `docs/skins-research` (worktree `.claude/worktrees/skins-research`): skin research; owner approved all 14 concepts; Epic = own tail tip + patterned body (GDD 8.3 + DECISIONS on that branch).
- Merge order: `docs/skins-research`, then `feat/marble-s5` (`--no-ff`, union CHANGELOG / DECISIONS / README). Then refresh GitNexus (`node .gitnexus/run.cjs analyze --index-only --workers 2`, in the background).

## Now
- [x] **Marble reveal v2** merged into `feat/marble-s5` (MM-R62..R68): landing beat, no-card reveal + mascot celebrate through a mask hole, Rare gold egg, duplicate coin arc + OWNED, 360x560..540x1200 via container-query units (the UI host scales the 360x640 stage), keyboard / screen-reader continue button. Visual gate PASS (40 real frames), Sonnet + Opus reviews fixed. **Owner device check:** Redmi 12 frame-time trace of the reveal (egg idle, Rare BOOM, final idle); fallback = opaque dim instead of the backdrop blur when the rig is live.
- [ ] **Lab rigs slice 2** (`feat/lab-rigs-tiles`, worktree `.claude/worktrees/s2`, `2ecda78`): on hold by the owner; needs the Redmi 12 device gate.

## Test backlog for the owner (note only, test later)
- Lab rigs slice 2 device gate (ice / mud animation, bake hitch, FPS, Reduce Motion); biome testing (owner to say which); re-check Pause fade (600 ms); Redmi 12 trace of the Marble reveal; first-launch language + in-run hint; quit pays 0 marbles; Results B and the Marble reveal on the phone.

## Owner decisions this session (also in DECISIONS on the branches)
- Marble first; quit pays 0 marbles; Results B; reveal v2 prototype + gold tint for every Rare skin; Equip pill under the name; duplicate auto-closes ~2.3 s with tap-to-skip; i18n 10 languages AI-translated (native review pending; vi reviewed by the owner); no Auto language option; in-run language change applies after the run; all 14 skins approved, Epic tail.

## Working rules learned (also in Claude memory)
- Never start dev servers on port 5173 (owner uses it); one heavy worker at a time on this 7.7 GB machine (never agy + Codex together); workers never run `gitnexus analyze`; Codex writes non-ASCII docs through PowerShell ANSI -> check for mojibake; every visual deliverable passes an independent design-literate visual review on frames served over http before the owner sees it.

## Known issues
- Windows Vitest needs `--configLoader native --pool threads --maxWorkers 2`. Escape on Pause re-pauses at once on desktop (pre-existing). The page is 4 px taller than the viewport (pre-existing shell artefact).
