# STATUS - project memory

**Updated:** 2026-12-02 **Milestone:** v0.4 authored biomes — S1 grid per biome merged; S2 biome blueprints in progress (PAUSED by owner mid Task 3). **Current version branch:** `version/v0.4` (from `version/v0.3.1` `e06fede`; also carries `feat/hud-topbar-skillrow` = new HUD + rig batch). **Active task branch:** `feat/biome-blueprints` in worktree `.claude/worktrees/v04`. **Older:** `version/v0.3.1` (HUD branch not merged there yet), `version/v0.3`, `version/v0.2`.

## Now (in progress)
- [ ] **S2 biome blueprints (BP-R1..R14), PAUSED 2026-12-02.** Plan `docs/superpowers/plans/2026-12-01-s2-biome-blueprints.md` (5 tasks); SDD ledger `.claude/worktrees/v04/.superpowers/sdd/2026-12-01-s2-biome-blueprints/progress.md` (git-ignored; read it to resume).
  - Task 1 director switch (`director.enabled`, shipped false) — done, reviewed (`1085a56`).
  - Task 2 blueprint format + design checks (`src/core/blueprint.ts`) — done, reviewed (`a4f000e`).
  - Task 3 blueprints drive terrain + biome clear + placeholder content — implemented `69c1c3d`; review found director-on fuzz/bot crash (escape search was 17x17-only, ruling R4: search on the level grid). Fix is committed **unreviewed** as `4932e49` (wip). Bot/fuzz verification was stopped by the owner (ran ~50 min with bot + full fuzz in parallel).
  - Resume: run `npx vitest run tests/core/fixedTerrainFuzz.test.ts --mode fuzz` and `tests/core/fairness/escape.test.ts` (one at a time), then scoped re-review of `69c1c3d..4932e49`, then Task 4 (ice/mud cells) and Task 5 (QA + docs), final review, owner device check, merge into `version/v0.4`.
- [x] **S1 grid per biome (GRID-R1..R8): merged into `version/v0.4` 2026-12-01** (owner device OK). Spec `docs/superpowers/specs/2026-12-01-biome-blueprints-design.md` (approved; S1+S2).
- [x] **Rig FPS (2026-12-01):** all hazard rigs draw through one `RigBatch` Extern (PERF-RIG-R1..R4); Redmi 12: 22-25 rigs ~18 -> 32-40 fps.
- [ ] **HUD Direction A** (energy/steer, mockup `hud-energy-steer.html`) is uncommitted WIP in the main checkout on `feat/hud-topbar-skillrow`; once committed, merge that branch into `version/v0.3.1` and `version/v0.4`.
- [ ] **Owner device checks pending:** pup/capy rigs, rock/fence clips on timed hazards.
- [ ] **Untracked:** `docs/specs/art/ART-004-pup-animation-brief.md` (owner draft?) — not in `docs/README.md` yet.

## Next (ordered, max 5)
1. Resume S2 (see above). Next session: use Sonnet for implementers/reviewers, Opus only for the final branch review; load the Notion skill `leading-multi-agent-work` first.
2. S3: designed blueprints for biomes 1-3 (owner reviews on device). Then S4 dynamic families at fixed positions (spike, coconut, gate, bomb, maze, shrink), S5 biomes 4-6, S6 rig pose cache.
3. Graphics re-tessellation perf (snake jelly body, HUD tiles ~37% CPU on Redmi 12).
4. P4b (MEC-009 marbles, MEC-010 marble machine) — **blocked** on slot odds choice.
5. P2 exit playtest verdict + overnight full fuzz → merge older version branches into `dev`.

## Blockers / open decisions
- **P4b:** marble slot odds mockups `2 / WHEEL 15% / SKIN 5% / 5 / 2` vs GDD §8.2 `10 / 25 / Mystery / 25 / 10` (DECISIONS 2026-11-16).
- **Owner to confirm (S2 ruling R3):** a Shield-broken blueprint cell returns (warn) at the next level up; alternative: stay broken until the biome ends.
- **Batched owner questions:** provisional strings (P3, MEC-019, MEC-011), Shield normal-hit invulnerability.

## Known issues / tech debt
- Windows Vitest needs `--configLoader native --pool threads --maxWorkers 2`; full-suite load timeouts (fuzz/core) recur, pass in isolation. **Never run bot and fuzz (or Chrome QA) at the same time.**
- `git checkout` / `git commit` / `npm install` need `BypassSandbox: true` on Windows; checkout may fail to write `.git/HEAD` (fix: `git symbolic-ref HEAD refs/heads/<branch>`).
- HUD debug "+1" tap does not level up in headless runs (pre-existing).
- Stray file `D:\tmp_rv2.ts` from a subagent (owner to delete). Empty locked folders `.claude/worktrees/rig-batch`, `bp-spec` (delete after reboot).
- Dev server for the owner's phone: `cd .claude/worktrees/v04 && npx vite --host --port 5181 --strictPort`.

## Last session summary
- 2026-12-01..02: device profile on Redmi 12 (adb + CDP) → rig batch (FPS fix, merged into the HUD branch); owner brainstorm → authored biome blueprints + grid per biome (spec approved); S1 executed with subagents (8 tasks + final review), HUD branch merged into the v0.4 line, S1 merged into `version/v0.4`; S2 Tasks 1-2 done, Task 3 paused in its fix round.
- 2026-11-30 (c): HUD-TOP final whole-branch review fixes.
- 2026-11-30 (b): loaded Notion skill `leading-multi-agent-work`; HUD-TOP spec written and approved.
