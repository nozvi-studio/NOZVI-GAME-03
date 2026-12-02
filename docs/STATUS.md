# STATUS - project memory

**Updated:** 2026-12-02 **Milestone:** HUD Direction A merged into `version/v0.3.1` (owner OK on v0.3); bar messages slowed; dead-code trim merged. Active S2 biome-blueprints work lives on `version/v0.4` (read STATUS on `feat/biome-blueprints`). **Current version branch:** `version/v0.3.1` (from `version/v0.3` at `3ad1a84`). **Older version branches:** `version/v0.3` (P3/P4a + D4 + Mystic + jelly body), `version/v0.2` (P2 exit pending).

## Now (in progress)
- [x] **Bar message timing (2026-12-02, merged):** owner: skill / "incoming" messages read fine but go by too fast; `ui.topBar.msgMs` 1000 -> 1600 ms (MEC-003-R12). Owner to confirm the feel on device.
- [x] **Dead-code trim (2026-12-02, merged `chore/dead-code-trim`):** old Phaser menu layouts/entrances/widgets, ring + hero specs, MENU metrics, dead tokens removed (DECISIONS 2026-12-02). Left for later: legacy text helpers in `text.ts`; `hudText.runStartLines` unused - check whether the MEC-003 §8 run-start challenge line is still shown.
- [x] **HUD Direction A (2026-12-02, merged into `version/v0.3.1`):** Unified Conduit Pill skill row, Stacked Motion Track steer hint, NEW tag removed (mockup `hud-energy-steer.html#dir-a`). Owner OK on v0.3. Still to merge into `version/v0.4`.
- [x] **Rig FPS (2026-12-01, `perf/rig-batch` from `feat/hud-topbar-skillrow`):** device profile on the owner's Redmi 12 (PLAYTEST 2026-12-01); all hazard rigs now draw through one `RigBatch` Extern (PERF-RIG-R1..R4): 22-25 rigs ~18 -> 32-40 fps, look unchanged. Next perf target: per-frame `Graphics` re-tessellation (snake jelly body, mango, HUD tiles ~37% CPU). Merge back into `feat/hud-topbar-skillrow` after owner OK.
- [x] **Fence calm faces (2026-12-01, on `feat/hud-topbar-skillrow`):** blank fence cubes read as backs; every non-angry cube now shows look-left / look-right / sigh (ART-005 Q3 amended). Owner device check pending.
- [x] **HUD-TOP + HUD-SKILL mockup parity & below-board swipe on `feat/hud-topbar-skillrow` (2026-12-01, committed):** aligned `HudTop`, `SkillRow`, `d3HudLayout` and `uiTokens` to the approved mockups (`hud-topbar-merge.html` variant g + `hud-skillrow-top.html`), enabled below-board swipe start with off-board trail skip (`HUD-SKILL-R4`), updated spec/GDD/CHANGELOG/DECISIONS; headless screenshots verified; full suite + typecheck green. Next: owner device check, then `--no-ff` merge into `version/v0.3.1`.
- [x] **In-run HUD: merged top bar (HUD-TOP-R1..R13), design APPROVED 2026-11-30:** spec `docs/superpowers/specs/2026-11-30-hud-topbar-merge-design.md`, mockup `docs/design/mockups/d4/hud-topbar-merge.html` (agy Neon medium, variant g). Amendment HUD-SKILL-R1..R8 approved same day: skill row above the board, centre-out energy, double-tap halves (control change, owner OK); mockup `hud-skillrow-top.html`. Owner OK'd the skill-row mockup. Plan `docs/superpowers/plans/2026-11-30-hud-topbar-skillrow.md` (10 tasks) is implemented on `feat/hud-topbar-skillrow`, final-review fixes applied; awaiting owner device check.
- [x] **Swipe pad + double-tap prototype (`?pad=1`)** built then reverted on owner request (2026-11-30); HUD restructure paused pending the design discussion above.
- [x] **Rigby2D rock/fence hazards (2026-11-28..30, merged):** warn clip only (no procedural telegraph), fixed terrain idles live, hit `break_<side>` plays before Game Over (`deathHoldMs` 1800 ms, ANIM-HAZ-RIG-R1..R8). Rig cap lifted to 289 for an owner FPS check; `?debug=1` shows `fps · rigs`.
- [x] **Rigby2D heads for all 5 skins (merged):** snake, ginger, tuxedo, pup, capy in gameplay + meta screens.
- [ ] **Owner device checks pending:** pup/capy rigs, rock/fence clips on timed hazards, FPS with many rigs.
- [ ] **Untracked:** `docs/specs/art/ART-004-pup-animation-brief.md` (owner draft?) — not in `docs/README.md` yet.

## Next (ordered, max 5)
1. Merge `version/v0.3.1` (HUD Direction A, bar timing, trim) into `version/v0.4`.
2. Reskin remaining hazard art (pop-up cubes, bomb; spike/ice/coconut per ART-005); capy extra clips — owner will request.
3. Perf: per-frame `Graphics` re-tessellation (jelly body, mango, HUD tiles).
4. P4b (MEC-009 marbles, MEC-010 marble machine) — **blocked** on slot odds choice.
5. P2 exit playtest verdict + overnight full fuzz → merge `version/v0.2` / `version/v0.3` into `dev`.

## Blockers / open decisions
- **HUD redesign:** owner approval needed for any input/control change (swipe zone, double-tap skills).
- **P4b:** marble slot odds mockups `2 / WHEEL 15% / SKIN 5% / 5 / 2` vs GDD §8.2 `10 / 25 / Mystery / 25 / 10` (DECISIONS 2026-11-16).
- **Batched owner questions:** provisional strings (P3, MEC-019, MEC-011), Shield normal-hit invulnerability, skill pills vs banner band position.

## Known issues / tech debt
- Windows Vitest needs `--configLoader native --pool threads --maxWorkers 2` (`--maxWorkers 1` under load); full-suite load timeouts (fuzz/core) recur, pass in isolation. Do not run Chrome QA and fuzz/bot together.
- `git checkout` / `git commit` / `npm install` need `BypassSandbox: true` on Windows; checkout may fail to write `.git/HEAD` (fix: `git symbolic-ref HEAD refs/heads/<branch>`).
- Codex unavailable on the ChatGPT account (rejects gpt-6.1-sol / gpt-6-sol); agy or lead implement.

## Last session summary
- 2026-12-02: bar messages 1000 -> 1600 ms; dead-code trim (esbuild reachability + export scan); owner: P4b and P2 exit not yet, hazard reskin later.
- 2026-11-30 (c): HUD-TOP final whole-branch review fixes (second-finger double-tap while steering, bar message auto-shrink >= 14 px, cost chip inside the row, NEW text key, docs drift, DECISIONS rulings entry).
- 2026-11-30 (b): STATUS refreshed; loaded Notion skill `leading-multi-agent-work`; owner proposed merging Level + mango bar; agy built mockup + evaluation; owner approved; spec HUD-TOP written (`docs/hud-topbar-merge` merged into `version/v0.3.1`).
- 2026-11-30: rock/fence warn = rig clip only, fixed-terrain idle live, hit clip before Game Over (ANIM-HAZ-RIG-R8), debug FPS readout; HUD redesign brief written; `?pad=1` swipe-pad prototype merged then reverted (owner).
- 2026-11-28: imported animation-lab rigs (pup, capy, ginger, tuxedo, rock, fence); GDD UI sections synced to D4 + Mystic UI.
- 2026-11-25: Game Over Play again/Result fixes (GAMEOVER-R5); jelly body merged; `feat/d4-art-direction-reskin` merged --no-ff into `version/v0.3`.
