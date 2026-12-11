# STATUS - project memory

**Updated:** 2026-12-11 **Milestone:** v0.4 authored biomes + lab rigs. **Current version branch:** `version/v0.4` (main checkout). **Older:** `version/v0.3.1`, `version/v0.3`, `version/v0.2`.

## Now (in progress)
- [ ] **Lab rigs slice 2 — baked ice + mud tiles** (branch `feat/lab-rigs-tiles`, worktree `.claude/worktrees/s2`, not merged). Approach chosen 2026-12-06 after independent Codex + agy proposals (spec §5b ANIM-TILE-R8..R10, decision record §12): clips baked once into a DynamicTexture atlas, played as Blitter bobs from the pure `tileRigModel.ts`, zero live tile skeletons. Done: C1 bake + `RigBatch` capture projection, C2 pure model (+ agy review fixes), C3 `TileRigLayer` + GameScene wiring, capture-viewport fix, C5 (atlas 71.4 MB → 15.9 MB, 530 regions, 2 pages, ~0.35 s bake in headless smoke, frames upright), agy QA (29 cases, committed `b6cfc47`). **C6 is uncommitted in the worktree:** game-lifetime cached atlas, lazy Reduce Motion capture, authored clip timings, 40 MB colour + depth-stencil budget. C6 check 2026-12-06: full suite 2311 passed, 3 stale QA assertions fail (bake/render QA lines 152/159/172 assume colour-only bytes and 16 MB); typecheck has 4 QA type errors (bake/render:196, model:796/809/810); build OK. **Left:** fix the stale QA assertions and types, commit C6 → Redmi 12 device gate (phone on adb) → owner device check → Opus final review → merge.
- [ ] **Marble machine (P4b):** spec `docs/superpowers/specs/2026-12-10-marble-machine-design.md` (MM-R1..R30, slices S1..S5, agy-then-owner review gate per slice). **S1** roll logic, headless sim + dev preview (`/tools/marble-preview/`), **S2** static DOM screen and the **mascot follow-up** are merged into `version/v0.4` (2026-12-11). Screen: `?debug=1` Home star button, debug `+50` marbles pill (worktree dev server `npx vite --port 5190 --strictPort` in `.claude/worktrees/marble-s2`). Mascot: live Rigby2D rig in the band under the cabinet (canvas is under the DOM), `shotReaction`: Mystery celebrate, coins poke, last marble / empty tap denied, grant poke; no grey face (owner). Owner decisions 2026-12-11 (DECISIONS): Mystery fallback = duplicate coins; provisional payout marbles = mangoes eaten (`marblesPerMango`, S5); mushroom pegs accepted. **Next: S3** - carry-over first: re-centre the off-centre result / toast pill ("No marbles") without overlapping the mascot; art step (launch lane, plunger; plunger must not cover the mascot); then replay (lane launch, trajectory replay, bumper hits, sounds). S4 reveal / auto-fire / Redmi 12 gate; S5 MEC-009 payout + Results / Home entry. Note: the bottom-right sparkle is a Gemini watermark baked into `public/bg/marsh-loop/foliage_bot_right.png` (all meta screens); only the Marble mascot covers it.
- [ ] **Owner device checks pending:** lab rigs slice 1 pickups (merged 2026-12-06), biomes 4-6 drafts, pup/capy rigs, rock/fence clips on timed hazards.
- [x] **Lab rigs slice 1 — pickups merged into `version/v0.4` 2026-12-06** (owner OK to merge). Redmi 12 gate pass (PLAYTEST 2026-12-03). agy black-box QA after merge: 25/29 → 2 real bugs fixed (expire ghost now has its own key `ghost:<key>`; in-batch `boardResized` shift), 2 test errors corrected with spec clarifications; 29/29.
- [x] **Biomes 4-6 drafts (S3/S5) merged 2026-12-06:** Avalanche Steps (rock staircases + mud strip, 24 rigs), Backyard Pens (fence pens + centre rock bar, 27), Final Garden (broken fence ring, ice cross, outer rock bars, 32); BP checks pass; style guide table. Owner's biome 2 S5 rock posts committed.
- [ ] **Untracked (owner drafts?):** `docs/specs/art/ART-004-pup-animation-brief.md`, `docs/design/image.png`, `docs/design/logo-studio-game.{jpg,svg}` — not in `docs/README.md`; ask before committing.

## Next (ordered, max 5)
1. Finish slice 2 (above); then coconut rigs with S4.
2. S4 dynamic families at fixed positions (spike, coconut, gate, bomb, maze, shrink); owner edits biomes 4-6 in the editor if wanted; S6 rig pose cache (biome 6 has 32 rigs).
3. Graphics re-tessellation perf (snake jelly body, mango, HUD tiles ~37% CPU on Redmi 12).
4. P4b marble machine: plan S3 (carry-over pill fix, art step, replay), then S4 and S5.
5. P2 exit playtest verdict + overnight full fuzz → merge older version branches into `dev`.

## Blockers / open decisions
- **Device gate for slice 2** needs the Redmi 12 on USB (adb: `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe`).
- **P4b:** WHEEL remains outside P4b scope. Mystery fallback decided 2026-12-11 (duplicate coins, option A).
- **Batched owner questions:** provisional strings (P3, MEC-019, MEC-011), Shield normal-hit invulnerability.

## Known issues / tech debt
- Windows Vitest needs `--configLoader native --pool threads --maxWorkers 2`; `tests/core/fairness/fullTable.test.ts` times out under full-suite load, passes alone. **Never run bot and fuzz (or Chrome QA) at the same time.**
- `git checkout` / `git commit` / `npm install` need `BypassSandbox: true` on Windows; checkout may fail to write `.git/HEAD` (fix: `git symbolic-ref HEAD refs/heads/<branch>`).
- Claude in Chrome extension was not connected 2026-12-06; headless smoke runs via a Node CDP script (Chrome `--headless=new --use-angle=swiftshader`), PLAY via `[data-qa=home-play]`, scene key `Game`.
- Phaser 3.90 Extern rendering resets `gl.viewport` (`pipelines.rebind`); any capture into a DynamicTexture must restore it per draw.
- Stray file `D:\tmp_rv2.ts` (owner to delete). Empty locked folders `.claude/worktrees/rig-batch`, `bp-spec`; leftover worktrees `p2c`, `agent-adb059…` to check and clean (remove the node_modules junction first).
- Dev server for the owner's phone: `npx vite --host --port 5181 --strictPort`; open `http://<LAN IP>:5181/?debug=1&level=N`.

## Last session summary
- 2026-12-11 (marble): took over S2 from a stopped Codex run; polish verified and committed; owner decisions recorded (Mystery fallback A, provisional marbles = mangoes, review gates, S5); debug `+50` pill; agy visual QA (9 findings incl. white-on-white odds sheet) fixed by Codex; S2 merged. Mascot follow-up (3 owner iterations, 2 agy rounds) merged. Owner deferred the off-centre pill to S3.
- 2026-12-11: Revised the contribution guide to document version branches, their Dev, Fit and Refactor branches, and task branches. Added examples for Git and GitHub. AGENTS.md §6 still describes the previous branch hierarchy.
- 2026-12-11: Repository orientation on `version/v0.4`. Checked the bootstrap and GameScene frame call, and synced the P4b queue and open decision with the 2026-12-10 decision record. No gameplay changes or test runs.
- 2026-12-11: status refresh from the repo only, no code changed. Marble sim + dev preview are merged into `version/v0.4` (`1a59bd0`); slice 2 is further along than the old STATUS said (C5, agy QA, uncommitted C6 on `feat/lab-rigs-tiles`).
- 2026-12-06: Notion skills `leading-multi-agent-work` + `developing-with-workers` loaded. Slice 1 merged; agy QA → ghost-key fixes merged. Biomes 4-6 drafted and merged. Slice 2: Codex + agy independent proposals → baked-atlas design (spec §5b, plan `docs/superpowers/plans/2026-12-06-lab-rigs-slice2-tiles.md`); C1 Codex, C2 Sonnet subagent (parallel worktrees), agy review (7 findings, 6 fixed, 1 moot), C3 Codex; smoke found the atlas budget overrun → C5.
- 2026-12-03 (c): lab rigs slice 1 Tasks 0-7 implemented; tile probe and device gate recorded in PLAYTEST.
- 2026-12-03 (b): owner parked P4b; lab rigs spec reviewed by Codex + agy, approved; slice 1 plan written.
- 2026-12-03: owner's biomes 1-3 shipped from the blueprint editor; rule tests moved to a frozen terrain fixture; owner style guide written.
- 2026-12-02: HUD Direction A, S2 biome blueprints, D-pad slide merged into `version/v0.4`.
