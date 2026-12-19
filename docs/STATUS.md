# STATUS - project memory

**Updated:** 2026-12-19 **Milestone:** v0.4 authored biomes + lab rigs + marble machine + audio + i18n. **Current version branch:** `version/v0.5` (main checkout; opened 2026-12-19 from v0.4). **Older:** `version/v0.4` (owner declared done 2026-12-19, merged into `dev`), `version/v0.3.1`, `version/v0.3`, `version/v0.2`.

**Project completion handoff:** When the owner declares the project done, open [POST-PROJECT-IMPROVEMENTS.md](POST-PROJECT-IMPROVEMENTS.md) and surface its pending items in the handoff.
**Card-by-card log of the 2026-12-13 batch:** `.git/ledger-overnight-2026-12-13.md` (git common dir, not committed).

## Merged into `version/v0.4` on 2026-12-13
- **Marble machine** S4b/S4c/S4d (egg reveal, debug panel, board v2, rail fix) + **S5** MEC-009 (payout on death / win only, quit pays 0; save v6 `marbleUnlocked`; Home star + badge) + **reveal v2** MM-R62..R68 (landing beat, no-card reveal + mascot celebrate, Rare gold egg, duplicate coin arc + OWNED, 360x560..540x1200).
- **Audio v1** AUD-R1..R14 (2 music tracks, 6 sample SFX, Music / SFX sliders, pause fade 600 ms, ducking, first-tap unlock, mobile-safe suspend).
- **i18n v1** I18N-R1..R11 (10 languages, 9 AI-provisional - native review pending, vi reviewed by the owner; device language saved at first launch, no Auto option; in-run change applies after the run).
- **Results screen B** RES-B-R1..R9 (one score card with LEVEL / MARBLES / NEXT, PLAY AGAIN, Machine + Home, toast).
- **Docs:** skins research (14 concepts approved; Epic = own tail tip + patterned body), contribution guide, post-project notes, audio library, ART-004 pup brief, design assets. The 18 MB lossless menu WAV stays local (.gitignore).

## Now
- [ ] **Loading screen v2 (LOAD-R1..R10) + desktop portrait column (FRAME-R1..R4) merged into `version/v0.5`** (owner checked it in the browser 2026-12-19): owner device check on Redmi 12 (rig + bar frame time, 2.5 s minimum show `ui.loading.minShowMs`). Open owner question: game-wide rename to "Mango & Snake" (Home still "MANGO SNAKE"). Deferred minors: half-loaded mango rig counts as loaded (same as RIG-BOARD-R8); `frameWidth` uses `innerHeight` vs `100dvh`.
- [ ] **Results v0.5 (RES-V5) merged into `version/v0.5`:** owner device check on Redmi 12 (gold rays + bar fill frame time). Next v0.5 item: "+marble" flight from MANGOES to the star (parked in GDD).
- [ ] **Owner device checks (Redmi 12):** Marble reveal frame-time trace (egg idle, Rare BOOM, final idle; fallback = opaque dim instead of the backdrop blur while the rig is live); marble sim 6x-throttle rule on board v2 (MM-R47); Pause fade 600 ms; first-launch language + in-run hint; quit pays 0 marbles; Results B; lab rigs slice 1 pickups, biomes 4-6 drafts, pup / capy rigs, rock / fence clips.
- [ ] **Lab rigs slice 2** (`feat/lab-rigs-tiles`, worktree `.claude/worktrees/s2`, `2ecda78`, not merged): on hold by the owner; needs the Redmi 12 device gate.
- [ ] **Sound effects still pending generation / audition:** purchase success, insufficient coins, collision and the other cues listed in `docs/sound/sound-effects/README.md` (they keep their Web Audio synth tones until then).
- [ ] **Skins:** SKA S1 + S2 merged into `version/v0.4` (`87a0027`); Redmi memory gate still pending; next S3 (themed FX + batch 1 + capy `fidget_1`). Spec `docs/superpowers/specs/2026-12-13-skin-anim-tiers-design.md`, plan `docs/superpowers/plans/2026-12-14-ska-s2-rig-state.md`.

## Next (ordered, max 5)
1. Owner device pass (above), then decide slice 2.
2. Skins prerequisites + batch 1.
3. S4 dynamic families at fixed positions (spike, coconut, gate, bomb, maze, shrink); S6 rig pose cache (biome 6 has 32 rigs).
4. Graphics re-tessellation perf (snake jelly body, mango, HUD tiles ~37% CPU on Redmi 12).
5. P2 exit playtest verdict + overnight full fuzz -> merge older version branches into `dev`; v0.4 -> `dev` at the phase exit (Redmi 12 gate).

## Working rules learned (also in Claude memory)
- Never start dev servers on port 5173 (owner uses it); one heavy worker at a time on this 7.7 GB machine (never agy + Codex together); workers never run `gitnexus analyze`; check Codex-written non-ASCII docs for mojibake; every visual deliverable passes an independent design-literate visual review on real frames served over http before the owner sees it.

## Known issues / tech debt
- Windows Vitest needs `--configLoader native --pool threads --maxWorkers 2`; `tests/core/fairness/fullTable.test.ts` can time out under full-suite load. Never run bot and fuzz (or Chrome QA) at the same time.
- `git checkout` / `git commit` / `npm install` may need the sandbox bypass on Windows; checkout may fail to write `.git/HEAD` (fix: `git symbolic-ref HEAD refs/heads/<branch>`).
- Escape on Pause re-pauses at once on desktop (pre-existing). The page is 4 px taller than the viewport (pre-existing shell artefact). Unused i18n keys and the CJK `.d4-results-title` CSS rules are left for a cleanup.
- Dev server for the owner's phone: `npx vite --host --port 5181 --strictPort`; open `http://<LAN IP>:5181/?debug=1&level=N`.

## Last session summary
- 2026-12-19 (lead): loading screen v2 (owner mockup: background, Sniglet "Mango & Snake" logo image, gold bar led by the mango rig) as a two-stage Boot load; intro kept in the portrait column on desktop; first frame `#083D42` (D4-P3-R3 amended); minimum 2.5 s show added after the owner tried it; merged into `version/v0.5` and pushed. Owner skipped the GitNexus rebuild for this task.
- 2026-12-19 (lead): owner declared v0.4 done; `version/v0.4` merged into `dev` (`85d9006`) and pushed; `version/v0.5` pushed. This repo now pushes as the Nozvi account (remote URL carries the user name).
- 2026-12-19 (lead): opened `version/v0.5`; Results "B revised" (owner-approved mockup `results-v05.html`, star with a dot) implemented with tests, CSS, 10-language strings; real-game frames checked at 360x640/780 in vi + de. GitNexus still not installed (needs owner OK for `npx gitnexus`).
- 2026-12-19 (lead, docs only): extracted the background / loading-screen style guide `docs/design/background-style-guide.md` (Aqua Marsh recipe, six-biome palette, wordmark, loading bar, prompt); open owner question: art-direction biome names vs in-game names. GitNexus index missing (`.gitnexus/` absent) - rebuild before the next code task.
- 2026-12-19 (lead): Nozvi studio intro ported from NOZVI-GAME-01 (`feat/studio-intro`): new entry `src/boot.ts`, 8 s intro then the game; tests + typecheck green, frames checked at 390x844 and 360x640; owner accepted it the same day and asked to push `version/v0.4`.
- 2026-12-17 (lead, docs only): reviewed the Claude setup; owner aligned branching (`version/vX.Y` only), Superpowers (local fork), subagent depth 2; CONTRIBUTING, project settings, DECISIONS and docs map updated.
- 2026-12-14 (SKA S2 worker): rig state machine (priority, sticky dead, contexts, menu fidgets), Reduce Motion x WebGL matrix, shared LRU rig loader (equipped + 2, GL copies freed), Characters debounce, Marble commit load; tests + typecheck green; headless memory gate 3 pages (Phaser and Rigby2D); visual before/after left to the lead.
- 2026-12-13 (SKA S1 worker): skins.list profiles + tier rules in `parseBalance`, meta/art/rig registry read the list, marble never awards Epic; tests + typecheck green; visual before/after check left to the lead.
- 2026-12-13 (later): skin animation tiers designed (owner: Common keeps all 6 clips, simple motion); 2 critique rounds with Sonnet + agy (both accept with changes); spec + DECISIONS + docs map on `docs/skin-anim-tiers`, not merged yet.
- 2026-12-13 (lead batch, paused once and resumed): Marble S4c QA, S5, reveal v2; audio v1; i18n 10 languages; Results B; skins research + approvals; all with worker implementation, Sonnet / Opus reviews, agy QA and independent visual gates; pending workspace docs and assets committed; everything merged into `version/v0.4`.
- 2026-12-12 and earlier: see `git log` and the previous STATUS in history (`git show 45fdb61:docs/STATUS.md`).
