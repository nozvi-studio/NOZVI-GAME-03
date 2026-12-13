# STATUS - project memory

**Updated:** 2026-12-13 (session paused by the owner) **Milestone:** v0.4. **Version branch:** `version/v0.4` (main checkout, still at `45fdb61`). **Note:** this STATUS lives on `feat/marble-s5` because the main checkout has a colleague's uncommitted docs (CHANGELOG / CODEMAP / README / STATUS); merge it over the main checkout's STATUS when merging.
**Full card-by-card log:** `.git/ledger-overnight-2026-12-13.md` (git common dir, not committed) - read it first when resuming.

## Ready to merge into `version/v0.4` (waiting only for a clean main checkout)
- `feat/marble-s5` (worktree `.claude/worktrees/marble-s5`) = Marble S4b/S4c/S4d (colleague) + S5 MEC-009 (payout on death/win only, quit pays 0; save v6 marbleUnlocked; Home star + badge) + audio v1 (music, 6 SFX, Music/SFX sliders, pause fade 600 ms, ducking, first-tap unlock) + i18n (10 languages, AI-provisional; device language saved at first launch, no Auto option; "Applies after this run" hint) + Results screen B (one card, LEVEL/MARBLES/NEXT chips, toast). All verified: full suite + typecheck, agy QA, visual gates, Sonnet + Opus reviews.
- `docs/skins-research` (worktree `.claude/worktrees/skins-research`): skin research; owner approved all 14 concepts; Epic = own tail tip + patterned body (GDD 8.3 + DECISIONS on that branch).
- Merge order: `docs/skins-research`, then `feat/marble-s5` (`--no-ff`, union CHANGELOG / DECISIONS / README). Then refresh GitNexus (`node .gitnexus/run.cjs analyze --index-only --workers 2`, in the background).

## Now (paused)
- [ ] **Marble reveal v2** (`feat/marble-reveal-v2`, worktree `.claude/worktrees/marble-reveal-v2`, head `2228aad` = WIP, NOT verified). Spec `docs/superpowers/specs/2026-12-13-marble-reveal-v2-design.md` (MM-R62..R68), approved prototype `docs/design/marble-machine/v2/reveal-proto.html`. Built + fix round 1 done; fix round 2/2 (the last allowed) was interrupted. **Resume:** run tests + typecheck on the WIP; finish the open items from the last visual review (sizing by `min(vw,vh)` for skin / egg / ribbon / BOOM from 360x560 to 540x1200; reserve the mascot box (rig stays bottom-right) so name / Equip / hint never sit under it; scrim .78 + blur 8 px with only the coin pill above; duplicate path subdued (soft halo, no big rays, coins above the head, OWNED #FFD54A + 3 px dark stroke); hint max(14px,3.8vw)); then capture real frames at 360x640, 360x560, 540x960, 540x1200 (route in the ledger), independent visual review, Sonnet review, Opus final, merge into `feat/marble-s5`. If the visual gate fails again, report to the owner (retry limit reached).
- [ ] **Lab rigs slice 2** (`feat/lab-rigs-tiles`, worktree `.claude/worktrees/s2`, `2ecda78`): on hold by the owner; needs the Redmi 12 device gate.

## Test backlog for the owner (note only, test later)
- Lab rigs slice 2 device gate (ice / mud animation, bake hitch, FPS, Reduce Motion); biome testing (owner to say which); re-check Pause fade (600 ms); first-launch language + in-run hint; quit pays 0 marbles; Results B on the phone; reveal v2 once built.

## Owner decisions this session (also in DECISIONS on the branches)
- Marble first; quit pays 0 marbles; Results B; reveal v2 prototype + gold tint for every Rare skin; Equip pill under the name; duplicate auto-closes ~2.3 s with tap-to-skip; i18n 10 languages AI-translated (native review pending; vi reviewed by the owner); no Auto language option; in-run language change applies after the run; all 14 skins approved, Epic tail.

## Working rules learned (also in Claude memory)
- One heavy worker at a time on this 7.7 GB machine (never agy + Codex together); workers never run `gitnexus analyze`; Codex writes non-ASCII docs through PowerShell ANSI -> check for mojibake; every visual deliverable passes an independent design-literate visual review on frames served over http before the owner sees it.

## Known issues
- Windows Vitest needs `--configLoader native --pool threads --maxWorkers 2`. Escape on Pause re-pauses at once on desktop (pre-existing). The page is 4 px taller than the viewport (pre-existing shell artefact).
