# STATUS - project memory

**Updated:** 2026-12-20 **Milestone:** v0.4 authored biomes + lab rigs + marble machine + audio + i18n. **Current version branch:** `version/v0.5` (main checkout; opened 2026-12-19 from v0.4). **Older:** `version/v0.4` (owner declared done 2026-12-19, merged into `dev`), `version/v0.3.1`, `version/v0.3`, `version/v0.2`.

**Project completion handoff:** When the owner declares the project done, open [POST-PROJECT-IMPROVEMENTS.md](POST-PROJECT-IMPROVEMENTS.md) and surface its pending items in the handoff.
**Card-by-card log of the 2026-12-13 batch:** `.git/ledger-overnight-2026-12-13.md` (git common dir, not committed).

## Merged into `version/v0.4` on 2026-12-13
- **Marble machine** S4b/S4c/S4d (egg reveal, debug panel, board v2, rail fix) + **S5** MEC-009 (payout on death / win only, quit pays 0; save v6 `marbleUnlocked`; Home star + badge) + **reveal v2** MM-R62..R68 (landing beat, no-card reveal + mascot celebrate, Rare gold egg, duplicate coin arc + OWNED, 360x560..540x1200).
- **Audio v1** AUD-R1..R14 (2 music tracks, 6 sample SFX, Music / SFX sliders, pause fade 600 ms, ducking, first-tap unlock, mobile-safe suspend).
- **i18n v1** I18N-R1..R11 (10 languages, 9 AI-provisional - native review pending, vi reviewed by the owner; device language saved at first launch, no Auto option; in-run change applies after the run).
- **Results screen B** RES-B-R1..R9 (one score card with LEVEL / MARBLES / NEXT, PLAY AGAIN, Machine + Home, toast).
- **Docs:** skins research (14 concepts approved; Epic = own tail tip + patterned body), contribution guide, post-project notes, audio library, ART-004 pup brief, design assets. The 18 MB lossless menu WAV stays local (.gitignore).

## Now (v0.5 scope, owner rulings 2026-12-19 in DECISIONS)
- [x] **Redmi 12 device pass 1 (2026-12-19, PLAYTEST):** Results v0.5 pass; L1 41.6 / L15 18 / L26 26.8 fps; Graphics tessellation (jelly snake 2956 cmds/frame) is the top CPU cost; loading v2 first ~1.1 s at ~9 fps; Marble reveal 22 fps under the blur, cold PUSH 0.65-0.9 s frame; meta page band cream instead of `#083D42`.
- [x] **Device pass 2 (2026-12-19):** MM-R47, first-launch language, quit pays 0 pass; Pause 24 fps; GPU memory needs a clean measurement (Chrome restart, owner OK).
- [ ] **Fix plan from [TECH-ISSUES.md](TECH-ISSUES.md) (TI-01..TI-53)**: owner picks the order; suggested: quick wins (TI-40 band colour, TI-12 reveal blur, TI-10/11 pause and death card, TI-24, TI-06) -> TI-02 jelly snake -> TI-03 ground -> TI-04 rigs -> boot.
- [x] **Fonts + menu safe margins (FONT-R1, SAFE-R1, SAFE-R4)** merged 2026-12-19; the in-run part (SAFE-R2/R3) was reverted the same day at the owner's request (the run felt cramped).
- [x] **Game-wide rename to "Mango & Snake"** + art-direction biome names + default skin "Snake" (2026-12-20, RENAME-R1..R4).
- [ ] **Results "+marble" flight** from the MANGOES tile to the top-bar Marble star (owner approved; needs a spec).
- [ ] **SKA port wave 1 (replaces SKA S3):** 10 lab skins + capy `fidget_1`, spec `docs/superpowers/specs/2026-12-20-ska-port-wave1-design.md` + plan `docs/superpowers/plans/2026-12-20-ska-port-wave1.md` (owner delegated the technical design: one `skins.list` entry + one `public/skins/<id>/` folder per skin). **Part A done 2026-12-20** (`refactor/skin-packages` merged: one `skins.list` entry per skin, files in `public/skins/<id>/` via `skinAssets.ts`, `npm run skins:import`, package + locale test). Next: Part B `feat/ska-wave1` (plan B1/B4 carry the final-review follow-ups). Wave 2 = koi, sprite, dragon + Epic pipeline (later spec).
- [ ] **Meta r3 redesign - BUILT, owner per-screen feedback in progress (2026-12-21: dock done - capsule slide fix, PLAY centred, tap motion; run-start veil TI-54; sound deferred by the owner; owner verifies by eye, no frame captures):** branch `feat/meta-r3` (from `version/v0.5` b540cf2, not merged, not pushed). Spec `docs/superpowers/specs/2026-12-20-meta-r3-design.md` (META3-R1..R17), plan `docs/superpowers/plans/2026-12-20-meta-r3.md`, SDD ledger `.superpowers/sdd/2026-12-20-meta-r3/progress.md` (git-ignored; rulings + deferred minors). T1-T7 done: dock, Skins tab, grouped Settings + Show Hints + Contact Us; agy design critique on real frames 1 NOT READY -> 2 READY FOR OWNER (`tmp/qa/meta-r3-game-fix1/agy-critique-2.md`); final Opus review 'with fixes' -> fix wave done; Settings fits 360x640 in all 10 locales. Open minors for the owner: locked hero silhouette darker than tray tiles, Shop badge touches the cart edge, hero-pedestal gap at 390x844, Pause Settings list scrolls (Show Hints below the fold). On owner OK: `git merge --no-ff feat/meta-r3` into `version/v0.5`, GitNexus refresh. Note: `config/about.json` holds the shown version (bump per release); SKA wave 2 must widen the `is-rare` tile rule for Epic.
- [ ] **Sound effects pending generation / audition:** purchase success, insufficient coins, collision and the rest of `docs/sound/sound-effects/README.md`.
- Loading v2 deferred minors: half-loaded mango rig counts as loaded (same as RIG-BOARD-R8); `frameWidth` uses `innerHeight` vs `100dvh`.
- **Cleanup 2026-12-20 (owner OK):** old worktrees and merged branches removed, `feat/lab-rigs-tiles` deleted; only `feat/p2c-shrink-tuning` (unmerged) remains.

## Next (ordered; owner order 2026-12-20, DECISIONS)
1. ~~Rename~~, ~~agy translation check~~, ~~layout sweep~~ done 2026-12-20 (`docs/i18n/review-2026-12-20.md`, `docs/i18n/layout-2026-12-20.md`; ja / ko title weight to check on the Redmi in v0.6).
2. ~~SKA-W1 Part A `refactor/skin-packages`~~ done 2026-12-20.
3. ~~Bottom navigation~~ done 2026-12-20 (NAV-R1..R16 merged; Redmi check at 60 Hz only: 0 dropped frames, one 214 ms Shop switch -> TI-15; re-check >= 84 fps with 120 Hz on in v0.6).
4. Meta r3 (`feat/meta-r3`): owner device check -> merge (before SKA-W1 Part B, which touches the Skins tab).
5. SKA-W1 Part B `feat/ska-wave1` (B1..B8, incl. `ginger_v2` as `ginger`), then the Results "+marble" flight (needs a spec) and SFX when the files exist; SKA wave 2 when its assets exist.
6. v0.6: TECH-ISSUES fixes (TI-01..TI-53, incl. S6 rig pose cache = TI-04), loading v2 minors, P2 exit playtest + fuzz. Blueprint S4 (dynamic families) moved to v0.7 (owner).

## Working rules learned (also in Claude memory)
- Never start dev servers on port 5173 (owner uses it); one heavy worker at a time on this 7.7 GB machine (never agy + Codex together); workers never run `gitnexus analyze`; check Codex-written non-ASCII docs for mojibake; every visual deliverable passes an independent design-literate visual review on real frames served over http before the owner sees it.

## Known issues / tech debt
- Windows Vitest needs `--configLoader native --pool threads --maxWorkers 2`; `tests/core/fairness/fullTable.test.ts` can time out under full-suite load. Never run bot and fuzz (or Chrome QA) at the same time.
- `git checkout` / `git commit` / `npm install` may need the sandbox bypass on Windows; checkout may fail to write `.git/HEAD` (fix: `git symbolic-ref HEAD refs/heads/<branch>`).
- Escape on Pause re-pauses at once on desktop (pre-existing). The page is 4 px taller than the viewport (pre-existing shell artefact). Unused i18n keys and the CJK `.d4-results-title` CSS rules are left for a cleanup.
- Dev server for the owner's phone: `npx vite --host --port 5181 --strictPort`; open `http://<LAN IP>:5181/?debug=1&level=N`.

## Last session summary
- 2026-12-21 (lead, Sonnet subagents + agy + Opus review): owner ruled mockup r3 is a layout map only (spec/DECISIONS); resumed meta r3 from the stash, finished T5+T6 (review + 1 fix round), T7 polish (48 px hit areas, roomy layout >= 760 px), real-frame capture vs `version/v0.5` baseline, agy critique -> visual fix wave -> READY FOR OWNER, docs, final Opus review + fix wave. 3008 tests green, typecheck clean.
- 2026-12-20 (lead, Sonnet subagents + agy): external UI feedback debated with agy; mockups r3 (two styles) built and agy-approved, but the owner found them far worse than the build -> owner chose a prototype in the game, Style B, Skins variant B with a 4-column tray, agy-generated dock icons (home + cart regenerated). Spec + plan written and approved; SDD run: T1-T4 done and reviewed on `feat/meta-r3`; paused by the owner during T5+T6 (WIP stashed).
- 2026-12-20 (lead): bottom-nav merged into `version/v0.5` (NOT pushed yet - push waits for the owner). Owner disliked the shipped tabs on the device -> redesign: agy as strict game designer (owner rule: the lead never judges visuals itself) critiqued the build, Sonnet built mockups r1/r2, agy re-reviewed to "READY FOR OWNER"; mockup server was on port 5187 (stopped with the session). Open owner chores: delete stray `D:\c` QA output (rm blocked by safety check); Redmi 12 fps re-check with 120 Hz on (60 Hz pass only).
- 2026-12-20 (lead, Sonnet subagents + Opus branch review): bottom navigation dock built (spec + plan + T1..T4 + 4 visual fix waves after real-frame QA and two independent visual reviews); owner approved Skin tiles 74 px, CTA 56 px, 12 px labels, Skill tab scroll, Skill note "on your next run"; reveal keeps the mascot celebrate; merged into `version/v0.5`.
- 2026-12-20 (lead, Sonnet subagents): SKA-W1 Part A A1..A5 — per-task reviews clean, Opus branch review "with fixes" -> one fix wave (CODEMAP, 4 mockup paths, per-frame rig config allocation, `skins:import` id checks, SKA-W1-R7 save test); browser QA vs baseline frames PASS (`tmp/qa/ska-a-baseline/`, `tmp/qa/ska-a-after/`); parked minors: `HudScene.deathSkin` write-only, `rig: null` + `rigSpec` untested.
- 2026-12-20 (lead, docs only): bottom navigation mockups (3 directions -> owner kept A v1; A v2 rejected; tab screens on real frames with the Shop cart opening the Marble machine); all D4 mockups listed with status in `docs/design/UI-MOCKUPS.md` section 6.
- 2026-12-20 (lead, docs only): owner asked to bring the lab skins over; brainstormed with the owner (two waves, fidget minimum rule, capy ships now, rig-render fallback); SKA-W1 spec + SKA amendment + DECISIONS on `docs/ska-port-wave1`.
- 2026-12-19 (lead): UI font fallback on MIUI fixed (Nunito weight-range faces, FONT-R1) and safe top / bottom margins for menus and the run (SAFE-R1..R4) after an owner-approved real-frame mockup; owner rule: owner-facing frames never in `?debug=1`.
- 2026-12-19 (lead): Redmi 12 device pass 2 + `docs/TECH-ISSUES.md` backlog for fix planning (owner request).
- 2026-12-19 (lead): Redmi 12 device pass 1 over USB (PLAYTEST entry); device QA drivers committed in `tools/qa/`; removed `docs/design/image.png` (owner).
- 2026-12-19 (lead): loading screen v2 (owner mockup: background, Sniglet "Mango & Snake" logo image, gold bar led by the mango rig) as a two-stage Boot load; intro kept in the portrait column on desktop; first frame `#083D42` (D4-P3-R3 amended); minimum 2.5 s show added after the owner tried it; merged into `version/v0.5` and pushed. Owner skipped the GitNexus rebuild for this task.
- 2026-12-19 (lead): owner declared v0.4 done; `version/v0.4` merged into `dev` (`85d9006`) and pushed; `version/v0.5` pushed. This repo now pushes as the Nozvi account (remote URL carries the user name).
- 2026-12-19 (lead): opened `version/v0.5`; Results "B revised" (owner-approved mockup `results-v05.html`, star with a dot) implemented with tests, CSS, 10-language strings; real-game frames checked at 360x640/780 in vi + de. GitNexus still not installed (needs owner OK for `npx gitnexus`).
- 2026-12-19 (lead): Nozvi studio intro ported from NOZVI-GAME-01 (`feat/studio-intro`): new entry `src/boot.ts`, 8 s intro then the game; tests + typecheck green, frames checked at 390x844 and 360x640; owner accepted it the same day and asked to push `version/v0.4`.
- 2026-12-17 and earlier: see `git log` and the previous STATUS in history (`git show 45fdb61:docs/STATUS.md`).
