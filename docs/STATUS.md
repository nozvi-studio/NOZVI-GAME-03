# STATUS - project memory

**Updated:** 2026-12-03 **Milestone:** v0.4 authored biomes — S1 grid per biome + S2 biome blueprints merged into `version/v0.4` (owner device OK 2026-12-02); HUD Direction A merged into `version/v0.3.1` and `version/v0.4`. **Current version branch:** `version/v0.4` (worktree `.claude/worktrees/v04`). **Older:** `version/v0.3.1`, `version/v0.3`, `version/v0.2`.

## Now (in progress)
- [ ] **Lab rigs port (2026-12-03):** spec `docs/superpowers/specs/2026-12-03-lab-rigs-port-design.md` approved (independent Codex + agy reviews folded in; owner: ripeness arc dropped on the rig path, coconut with S4). Slice 1 plan `docs/superpowers/plans/2026-12-03-lab-rigs-slice1-pickups.md` on branch `feat/lab-rigs-pickups` (not started). Start with Task 0 (Redmi tile probe, needs the phone on adb).
- [x] **S3 biomes 1-3 (2026-12-03):** owner designed Twin Stones / Field Corner / Ice Channel in the blueprint editor; shipped in `config/terrain.json` (biome 4 placeholder restored, owner OK). Style learned in `docs/design/blueprint-style.md`. Rule tests now use `tests/fixtures/terrain.fixture.json`. Blueprint editor (BPE-R1..R9) and relaxed BP-R11/R12 checks merged earlier the same day.
- [x] **D-pad slide (DPAD-R1..R4, 2026-12-02):** bigger centred D-pad, slide between keys; owner device OK; merged into `version/v0.4`.
- [x] **S2 biome blueprints (BP-R1..R14): merged into `version/v0.4` 2026-12-02** (owner device OK). Random director off (`director.enabled: false`); per-biome staged blueprints in `config/terrain.json` (placeholder content); ice/mud cells; Ruling R3 owner-confirmed (Shield-broken cells return at the next level up). Workers: Codex implement/review, agy Neon QA (found + verified the rig-pool kind fix), Opus final review. Follow-ups in DECISIONS: variant=0 and runtime ice ring when director/variants are turned on.
- [x] **S1 grid per biome (GRID-R1..R8): merged into `version/v0.4` 2026-12-01** (owner device OK). Spec `docs/superpowers/specs/2026-12-01-biome-blueprints-design.md`.
- [x] **HUD Direction A (2026-12-02):** merged `feat/hud-topbar-skillrow` into `version/v0.3.1` and `version/v0.4` (owner OK).
- [x] **Bar message timing + dead-code trim (2026-12-02):** `ui.topBar.msgMs` 1000 -> 1600 ms (owner: messages too fast) and old Phaser menu code removed; merged via `version/v0.3.1` into `version/v0.4`. Follow-up: `hudText.runStartLines` is unused - check the MEC-003 §8 run-start challenge line still shows.
- [x] **Rig FPS (2026-12-01):** all hazard rigs draw through one `RigBatch` Extern (PERF-RIG-R1..R4); Redmi 12: 22-25 rigs ~18 -> 32-40 fps.
- [ ] **Owner device checks pending:** pup/capy rigs, rock/fence clips on timed hazards.
- [ ] **Untracked:** `docs/specs/art/ART-004-pup-animation-brief.md`, `docs/design/image.png` in the main checkout (owner drafts?) — not in `docs/README.md` yet.

## Next (ordered, max 5)
1. Lab rigs slice 1 (pickups) → slice 2 (ice + mud); coconut with S4.
2. S3: owner device check of biomes 1-3; biomes 4-6 drafts in the owner's style (owner edits in the editor). Then S4 dynamic families at fixed positions (spike, coconut, gate, bomb, maze, shrink), S5 biomes 4-6, S6 rig pose cache.
3. Graphics re-tessellation perf (snake jelly body, mango, HUD tiles ~37% CPU on Redmi 12).
4. P4b (MEC-009 marbles, MEC-010 marble machine) — **parked by the owner 2026-12-03** (also blocked on slot odds).
5. P2 exit playtest verdict + overnight full fuzz → merge older version branches into `dev`.

## Blockers / open decisions
- **P4b:** marble slot odds mockups `2 / WHEEL 15% / SKIN 5% / 5 / 2` vs GDD §8.2 `10 / 25 / Mystery / 25 / 10` (DECISIONS 2026-11-16).
- **Batched owner questions:** provisional strings (P3, MEC-019, MEC-011), Shield normal-hit invulnerability.

## Known issues / tech debt
- Windows Vitest needs `--configLoader native --pool threads --maxWorkers 2`; full-suite load timeouts (fuzz/core) recur, pass in isolation. **Never run bot and fuzz (or Chrome QA) at the same time.**
- `git checkout` / `git commit` / `npm install` need `BypassSandbox: true` on Windows; checkout may fail to write `.git/HEAD` (fix: `git symbolic-ref HEAD refs/heads/<branch>`).
- HUD debug "+1" tap does not level up in headless runs (pre-existing).
- Stray file `D:\tmp_rv2.ts` from a subagent (owner to delete). Empty locked folders `.claude/worktrees/rig-batch`, `bp-spec` (delete after reboot).
- Dev server for the owner's phone (the v04 worktree was removed 2026-12-02; `version/v0.4` is checked out in the main repo): `npx vite --host --port 5181 --strictPort`; open `http://<LAN IP>:5181/?debug=1&level=N`.

## Last session summary
- 2026-12-03 (b): owner parked P4b; lab rigs port brainstormed → spec, reviewed independently by Codex + agy (Notion skills leading-multi-agent-work / delegate-workers), v2 approved and merged; slice 1 plan written.
- 2026-12-03: owner's biomes 1-3 shipped from the blueprint editor; rule tests moved to a frozen terrain fixture; owner style guide written.
- 2026-12-02 (b): bar messages 1000 -> 1600 ms; dead-code trim; `version/v0.3.1` merged into `version/v0.4`.
- 2026-12-02: HUD Direction A committed and merged (v0.3.1 + v0.4); S2 resumed with workers (Codex: Task 3 re-review, Task 4, docs, review minors; agy Neon: QA found the rig-pool kind bug, re-check PASS; Opus final review READY); lead fixed the rig pool; owner device OK; S2 merged into `version/v0.4`; Ruling R3 confirmed.
- 2026-12-01..02: device profile on Redmi 12 (adb + CDP) → rig batch (FPS fix, merged into the HUD branch); owner brainstorm → authored biome blueprints + grid per biome (spec approved); S1 executed with subagents (8 tasks + final review), HUD branch merged into the v0.4 line, S1 merged into `version/v0.4`; S2 Tasks 1-2 done, Task 3 paused in its fix round.
- 2026-11-30 (c): HUD-TOP final whole-branch review fixes.
- 2026-11-30 (b): loaded Notion skill `leading-multi-agent-work`; HUD-TOP spec written and approved.
