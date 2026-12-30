# Docs map (read this instead of scanning docs/)
Updated: 2026-12-30

## 1. Document index
Only files listed here exist. Status: Draft / Approved / Deprecated.
| ID | File | Owns (source of truth for) | Status |
|---|---|---|---|
| CONTRIBUTING | [CONTRIBUTING.md](../CONTRIBUTING.md) | Git workflow: `version/vX.Y` ← task branches, commits, local `--no-ff` merges, push approval (same rule as AGENTS §6) | Approved |
| POST-PROJECT | [POST-PROJECT-IMPROVEMENTS.md](POST-PROJECT-IMPROVEMENTS.md) | Deferred improvements to surface when the owner declares the project done | Draft |
| GDD | `docs/GDD.md` | Product intent, scope, milestones, mechanics index | Draft |
| AUDIO | [Audio library](sound/README.md), [how we make sounds: results and lessons](sound/SOUND-METHOD.md), [sound effects](sound/sound-effects/README.md), [marble sound set](sound/sound-effects/marble/README.md) | **State of every sound (in the game / missing), how to add one**, music and mix style, prompts | Current |
| UI-MOCKUPS | `docs/design/UI-MOCKUPS.md` | Index of the D4 mockups (bottom navigation, tab screens, Results, safe area, HUD; status of each) and rules for agents | Draft |
| HUD-BRIEF | `docs/design/hud-redesign-brief.md` | In-run HUD inventory (outside the board), input model, clutter and swipe/skill problems, owner goals and research questions for a HUD redesign | Research brief (not approved) |
| HUD-TOP | `docs/specs/features/2026-11-30-hud-topbar-merge-design.md`, mockup `docs/design/mockups/d4/hud-energy-steer.html#dir-a` (Direction A, current look; earlier `hud-topbar-merge.html`) | Merged in-run top bar (level + mango progress + bar messages), banner band and status chip removed, skill NEW tag / countdown ring, 340 px board (HUD-TOP-R1..R13); skill row above the board with centre-out energy + double-tap halves (HUD-SKILL-R1..R8, mockup `hud-skillrow-top.html`); superseded bottom proposals `hud-bottom-proposal-a.html` / `-b.html` | Approved |
| RUN-LOOK | `docs/specs/features/2026-12-25-run-look-design.md`, mockup `docs/design/mockups/d4/run-look/hud.html` | Brighter in-run screen: backdrops and floors per biome, one vector HUD family, new skill icons with two energy states, swipe hint (RUN-LOOK-R1..R11) | Approved |
| BLUEPRINTS | `docs/specs/features/2026-12-01-biome-blueprints-design.md` | Grid per biome (11..17, GRID-R1..R8) and authored biome blueprints that build up L1-L5 and clear per biome, random director off by config (BP-R1..R14); sub-projects S1..S6 | Approved/Implemented |
| HARD-MAPS | `docs/specs/features/2026-12-26-hard-maps-design.md`, data `docs/design/terrain/hard-maps.json` | Levels 16-30: authored maps with timed gates, spikes, coconuts, animals, hedges, storm and bombs (HM-R1..R15) | Approved |
| BOARD-ART | `docs/specs/features/2026-12-28-board-art-design.md`, plan `docs/plans/2026-12-28-board-art.md` | Every board piece as a picture, the two patrol monsters as layered pictures (BOARD-ART-R1..R15) | Approved 2026-12-28 |
| BP-STYLE | `docs/design/blueprint-style.md` | Owner's blueprint design language learned from biomes 1-3 (symmetry, 3-cell pieces, grow not scatter, breather stages, margins, density); guide for drafting biomes 4-6 | Draft (learned 2026-12-03) |
| BPE | `docs/specs/features/2026-12-02-blueprint-editor-design.md` | Dev-only blueprint editor for S3: stamp palette, stage/level preview, live BP checks, save to `config/terrain.json`, play link (BPE-R1..R9) | Approved |
| LAB-RIGS | `docs/specs/features/2026-12-03-lab-rigs-port-design.md` | Port of the animation-lab pickup (mango/golden/orb), ice, mud and coconut rigs over a generic batched `BoardRigLayer` (RIG-BOARD-R1..R12, ANIM-PICKUP-R1..R6, ANIM-TILE-R1..R7; ANIM-COCO deferred to S4 pending owner Q2); device gate per slice; owner: ripeness arc dropped on rig path, coconut with S4 | Approved |
| MARBLE-MACHINE | `docs/specs/features/2026-12-10-marble-machine-design.md` | Marble machine screen (MEC-010; MM-R1..R30): simplified layout, outcome-first `rollShot`, simulate-then-replay animation, spring + in-arch lane launch, all-DOM screen, slices S1..S4; measurements and layout study in `docs/design/marble-machine/measurements/`, picture masters in `assets/raw/png/marble/` and `assets/raw/marble/` | Draft (owner review) |
| MARBLE-MULTI-SHOT | `docs/specs/features/2026-12-24-marble-multi-shot-design.md` | Up to 10 marbles at once in the marble machine with an answer for every landing, egg hit and total banner (MM-R70..R91) | Implemented; Redmi 12 fps gate passed for MM-R79; the new effects not measured there |
| ART-BG-MARBLE | `docs/design/marble-machine/background-brief.md` | Brief for the owner-supplied arcade background image behind the Marble machine (sizes, safe areas, palette, WebP budget, image prompt) | Draft (owner to supply art) |
| SKIN-VOICES | `docs/specs/features/2026-12-22-skin-voices-design.md`, prompts `docs/sound/sound-effects/skins/README.md` | One signature call per skin (SKV-R1..R15, with the egg tap, BOOM and shake sounds): played on getting the skin and on a menu tap; data-only files, fallback, plan `docs/plans/2026-12-22-skin-voices.md` | Approved |
| AUDIO-V1 | `docs/specs/features/2026-12-13-audio-v1-design.md` | Audio v1: music, sample SFX, mix rules, Music / SFX settings, pause fade, ducking, marble machine and Results sounds (AUD-R1..R20) | Approved |
| I18N-V1 | `docs/specs/features/2026-12-13-i18n-v1-design.md` | i18n v1: 10 languages, device language at first launch, in-run change rule (I18N-R1..R11) | Approved |
| RESULTS-V5 | `docs/specs/features/2026-12-19-results-v05-design.md`, mockups `docs/design/mockups/d4/results-v05.html` (approved, right column) and `results-v04.html` (3 directions) | v0.5 Results "B revised": top-bar Marble star with a dot, visible title banner, LEVEL / MANGOES tiles, checkpoint progress, energy-only toast, Home / Skills row (RES-V5-R1..R10) | Approved |
| RESULTS-MARBLE-FLIGHT | `docs/specs/features/2026-12-24-results-marble-flight-design.md` | Marbles fly from the MANGOES tile to the star on Results, "+N" (RES-MF-R1..R8) | Implemented; owner's phone look open |
| RESULTS-B | `docs/specs/features/2026-12-13-results-minimal-design.md`, mockup `docs/design/mockups/d4/results-minimal.html` (direction B) | Minimal Results screen: reason line, one score card with LEVEL / MARBLES / NEXT chips, PLAY AGAIN, Machine + Home (+ Skills orb), checkpoint / energy as a toast (RES-B-R1..R9) | Superseded by RESULTS-V5 |
| MARBLE-REVEAL-V2 | `docs/specs/features/2026-12-13-marble-reveal-v2-design.md` | Mystery landing beat, no-card skin reveal + mascot celebrate, duplicate -> coin arc, Rare gold egg, layer order (MM-R62..R68) | Approved |
| SKIN-ANIM-TIERS | `docs/specs/features/2026-12-13-skin-anim-tiers-design.md` | Skin animation state machine per rarity: shared 6-clip machine, menu-only fidgets (Rare 1 / Epic 2), no in-run reaction states, themed Rare FX, Epic tail tip / pattern / death burst / SFX, context + priority rules, lazy rig loading, asset contract, acceptance and slices S1..S5 (SKA-R1..R23) | Approved direction; v2 handoff spec for an external team (SKA-R1..R23) |
| SKA-W1 | `docs/specs/features/2026-12-20-ska-port-wave1-design.md` | Skin package format (one `skins.list` entry per skin + `public/skins/<id>/` folder + `skins:import` command) and port wave 1 of the lab skins: 10 Common / Rare rigs + capy `fidget_1`, colour-carrying fx slots and shapes `crumb` / `bubble` / `drop` / `coin`, `patches` marking, fidget minimum rule + `fidget_3`, rig-render static fallback, Characters pager (SKA-W1-R1..R15); amends SKIN-ANIM-TIERS (Part A `refactor/skin-packages` A1..A5, Part B `feat/ska-wave1` B1..B8, GitNexus blast radius) | Approved direction |
| BOTTOM-NAV | `docs/specs/features/2026-12-20-bottom-nav-design.md`, mockups `docs/design/mockups/d4/home-bottom-nav.html` (direction A v1) and `docs/design/mockups/d4/nav-tabs/index.html` (tab screens) | Persistent bottom dock (Shop / Skin / centre PLAY-or-house / Skill / Settings), NAV-R1..R16; supersedes "Home = PLAY only" | Approved direction |
| I18N-CATALOGUES | `docs/i18n/README.md` | Locale review status, glossary summaries and language contribution steps (I18N-R1/R4/R10/R11); back-translation check `docs/i18n/backcheck-2026-12-13.md` (I18N-R11); agy review + lead triage `docs/i18n/review-2026-12-20.md`; layout / font sweep `docs/i18n/layout-2026-12-20.md` | AI provisional |
| TECH-ISSUES | [TECH-ISSUES.md](TECH-ISSUES.md) | Technical issues backlog for fix planning: performance, boot, memory, visual bugs, tooling debt (TI-xx), with device evidence and fix ideas | Current |
| STATUS | `docs/STATUS.md` | Current state, next steps, blockers | — |
| CODEMAP | `docs/CODEMAP.md` | Where code lives, module boundaries, entry points | — |
| DEC | `docs/DECISIONS.md` | Technical/design trade-offs (ADR-lite) | — |
| — | `CHANGELOG.md` | History | — |
| P2C-PLAN | `docs/plans/2026-11-04-p2c-shrink-challenge-tuning.md` | P2c implementation plan (shrinking board, challenge levels, biome tuning, board-size check, P2 exit with 40% metric; 8 tasks) | Draft |
| ARCH | `docs/ARCHITECTURE.md` | Module boundaries, time model, Sim step order | Draft |
| PLAYTEST | `docs/PLAYTEST.md` | Playtest evidence | — |
| P3-UIFIX | `docs/specs/features/2026-11-07-p3-ui-review-fixes-design.md` | P3 UI fixes from the agy review: banner strip, toasts, dark theme, layout, polish (UIFIX-R1..R15) | Approved |
| UI-D3 | `docs/specs/features/2026-11-10-ui-d3-juicy-design.md` | D3 "Juicy" mobile-first visual redesign: tokens, skin kit, viewport and layout, per-screen rules, visual interaction feedback (D3-R1..R28, R7b), phases U0..U7; supersedes the D2 look | Draft |
| UI-D4-P1..P5 | `docs/specs/features/2026-11-23-d4-p1-design-system-and-stylebook.md`, `-p2-characters-art-and-motion.md`, `-p3-characters-and-home.md`, `-p4-menus-and-overlays.md`, `-p5-ingame-harmonization-and-cleanup.md` | Phase specs for D4 rollout: P1 foundation & stylebook, P2 character art & motion, P3 Characters & Home, P4 Loadout/Results/Settings & overlays, P5 in-game Phaser HUD/board harmonization & D3 cleanup | Draft |
| META-BG | `docs/specs/features/2026-11-24-meta-bg-loop-design.md`,  | Rigby2D animated Aqua Marsh background (`MetaBgScene`, `BgLoop`) across all 5 DOM meta screens with a static fallback without WebGL and gameplay sleep (META-BG-R1..R7) | Approved |
| MOTION | `docs/specs/features/2026-11-10-motion-0-foundation-design.md`, `-motion-1-widget-feedback-design.md`, `-motion-2-menu-flow-design.md`, `-motion-3-run-event-feedback-design.md`, `-motion-4-telegraph-hud-feedback-design.md` | MOT-0..MOT-4 visual feedback system: foundation, widget feedback, menu flow, run events, telegraph + HUD feedback | Draft |
| ART-DIRECTION | `docs/design/mango_snake_art_direction_style_tokens.md` | Art direction, visual concept and style tokens | Draft |
| BG-STYLE | `docs/design/background-style-guide.md` | Background / loading-screen style guide extracted from the shipped Aqua Marsh look: composition, six-biome backdrop palette, wordmark, loading bar, motion, production checklist and image prompt (hexes copied from mystic.css / uiTokens.ts, which stay authoritative) | Draft |
| LOADING-V2 | `docs/specs/features/2026-12-19-loading-screen-design.md`, mockup `docs/design/mockups/load/` | Loading screen v2 after the studio intro (owner background, "Mango & Snake" logo image, gold bar led by the mango rig; LOAD-R1..R9) and the desktop portrait column for the intro (FRAME-R1..R4); amends D4-P3-R3 (first frame `#083D42`) | Approved |
| SKINS-RESEARCH | `docs/design/skins-research.md` | Research: benchmark skin collections, 14 skin concepts (palettes, rarity, cost), 3 release batches, first Epics, engineering prerequisites, owner questions | Research (not approved) |
| RUN-LOOK-PLAN | `docs/plans/2026-12-25-run-look.md` | Plan for RUN-LOOK-R1..R11 in 7 tasks: backdrops, floors, HUD recipe and layout, top row, skill row, swipe hint, phone check | Tasks 1-6 built; open: phone check, owner's look |
| ARCH-ECO-PLAN | `docs/plans/2026-12-24-architecture-economy-roadmap.md` | Order of work for CODE-ARCH stages R0..R2, TI-55..TI-57 and ECONOMY E1/E2; which findings were checked against the code; assumed owner answers | Plan (waiting for the owner's go) |
| CODE-ARCH | `docs/design/code-architecture/README.md` | Research: source audit (CA / CB / CC findings, bugs CR), R0 baseline, engine boundary, where OOP fits, draft code conventions, tools, refactor stages R0..R7 | Research, approved by the owner 2026-12-24 |
| ASSET-MANAGEMENT | `docs/specs/features/2026-12-22-asset-management-design.md` | Asset manifest, one asset store, bundles, upload pacing and release rules (ASSET-R1..R16) | Approved by the owner 2026-12-22 |
| RESOURCE-LOADING | `docs/design/resource-loading/README.md` | Research: Redmi 12 boot / Home / PLAY baseline, findings on asset loading, Phaser and React research, direction to design next | Research (not approved) |
| ECONOMY | `docs/design/economy/README.md` | Research: coins, marbles, skins, exchange, shop, rewarded ads; simulations, proposed tuning P1, policy points, EC-01/02 | Research, approved by the owner 2026-12-24 (ads wait for the target age) |
| SHOP-SHARDS | `docs/design/economy/2026-12-26-shop-and-shards.md` | Research: higher skin prices, marble trade, ads, Epic shards; joint proposal of the lead, Codex and agy with simulated times | Research, accepted as the foundation 2026-12-26 (numbers open) |
| ECONOMY-V2 | `docs/specs/features/2026-12-29-economy-v2-design.md` | Egg colours, shards for Rare and Epic, "?" shards, prices, daily gift, save version 7 (ECO-R1..R34) | Approved 2026-12-29 |
| ECONOMY-V2-HANDOFF | `docs/plans/2026-12-29-economy-v2-handoff.md` | Start here to build economy v2: reading order, rules in short, where the code is, tests, risks | Current |
| ECONOMY-V2-REVIEW | `docs/plans/2026-12-30-economy-v2-review.md` | Review before the plan: owner questions, corrected simulation, technical points, asset list, mockups, order | Answered 2026-12-30 |
| ECONOMY-V2-STEP1 | `docs/plans/2026-12-30-economy-v2-step1.md` | Plan of step 1 in 8 tasks: config, save version 7, gift, shards, eggs, session commands, simulation; nothing visible | Built and merged 2026-12-30; delete with step 2 |
| ECONOMY-V2-STEP2 | `docs/plans/2026-12-30-economy-v2-step2.md` | Plan of step 2: switch to the new rules, machine and reveal, Skins, daily gift; who builds what | In work |
| ONBOARDING | `docs/specs/features/2026-12-30-onboarding-design.md`, mockups `docs/design/mockups/d4/onboarding/` | Start of a new player: intro, first egg, first run without skills and pause, guide to Skill and Shop, skip, second run (ONB-R1..R27) | Approved 2026-12-30 |
| ONBOARDING-PLAN | `docs/plans/2026-12-30-onboarding.md` | Plan of the onboarding in 8 tasks | In work |
| DAILY-CHECK-IN | `docs/design/economy/2026-12-29-daily-check-in.md` | Research: daily check-in (stamp card without a reset), evidence, simulation, EU proposal of November 2026, order of work | Research (not approved) |
| RARE-BODY | `docs/design/rare-body/README.md` | Research: body effects of the six Rare skins, rule per tier, technique, order of work | Research, accepted as the foundation 2026-12-26 (mockup next) |
| APP-ICON | `docs/design/app-icon/README.md` | App icon 7A (ICON-R1..R3): source picture, export script, sizes, how it was chosen; earlier drafts and research | Approved by the owner 2026-12-25; phone check open |
| ART-001 | `docs/specs/art/ART-001-character-coordinate-system.md` | Character anchors, look rules, action list, asset folders and production routes (capy reference) | Draft |
| ART-002 | `docs/specs/art/ART-002-capy-master-still.md` | Capy master still brief: spec files, Codex steps, acceptance checklist, motion test | Draft |
| ART-003 | `docs/specs/art/ART-003-skin-production.md` | Skin production guide: steps from the capy template, acceptance checklist, refactor needed before the 2nd skin | Draft (not fully approved) |
| ART-004 | `docs/specs/art/ART-004-pup-animation-brief.md` | Pup skin animation brief (rig poses / actions for the Pup skin) | Draft |
| ART-005 | `docs/specs/art/ART-005-challenge-obstacle-animation.md` | Hazard animation brief (ANIM-HAZ-R1..R11) + §11 Rigby2D rock/fence board rigs (ANIM-HAZ-RIG-R1..R7); concept boards in `docs/design/mystic/challenge/` | Owner-ruled 2026-11-27, amended 2026-11-28 |
| MEC-001 | `docs/specs/mechanics/MEC-001-snake.md` | Snake movement, growth, self-collision, length reset | Approved |
| MEC-002 | `docs/specs/mechanics/MEC-002-mango.md` | Mango placement, golden, rot, rotten rock | Approved |
| MEC-003 | `docs/specs/mechanics/MEC-003-levels-biomes.md` | 30 levels, quotas, speed, transition, run log | Approved |
| MEC-004 | `docs/specs/mechanics/MEC-004-obstacles-director-fairness.md` | Obstacle family framework, director, fairness | Approved |
| MEC-006 | `docs/specs/mechanics/MEC-006-energy-skills.md` | Energy orbs, energy bar, 4 skills | Approved |
| MEC-007 | `docs/specs/mechanics/MEC-007-loadout.md` | Skill loadout | Approved |
| MEC-008 | `docs/specs/mechanics/MEC-008-checkpoints.md` | Checkpoints, energy carry-over, save v2 | Approved |
| MEC-009 | `docs/specs/mechanics/MEC-009-marble-payout.md` | Marble payout per run end, save v6 unlock flag, Home marble entry + badge, Results marbles row + Marble machine button (P4b S5) | Approved |
| MEC-011 | `docs/specs/mechanics/MEC-011-skins.md` | Skins, coins, shop, equip, Characters screen, Rare effects (P4a) | Implemented |
| MEC-012 | `docs/specs/mechanics/MEC-012-ground-tiles.md` | Mud and ice ground tiles | Approved |
| MEC-013 | `docs/specs/mechanics/MEC-013-rolling-coconuts.md` | Rolling coconuts on telegraphed lanes | Approved |
| MEC-014 | `docs/specs/mechanics/MEC-014-gates-spikes.md` | Gates on a rhythm and spike traps on a global beat | Approved |
| MEC-015 | `docs/specs/mechanics/MEC-015-patrol-npcs.md` | Patrol monsters: one-eyed jelly and peeking pot (`cat`, `chicken` in the code) | Approved |
| MEC-016 | `docs/specs/mechanics/MEC-016-mango-thief-bird.md` | Mango-thief bird (modifier) | Approved |
| MEC-017 | `docs/specs/mechanics/MEC-017-timed-bombs.md` | Timed bombs with a plus-shaped blast | Approved |
| MEC-018 | `docs/specs/mechanics/MEC-018-shrinking-board.md` | Shrinking board (outer ring closes), P2c | Approved |
| MEC-019 | `docs/specs/mechanics/MEC-019-terrain.md` | Fixed terrain: 12 hand-drawn maps, level-up change, Shield breach, invulnerability | Implemented |
<!-- Add rows as specs are created, e.g.:
| MEC-001 | `docs/specs/mechanics/MEC-001-jump.md` | Exact jump rules | Approved |
| INT-001 | `docs/integrations/INT-001-analytics.md` | Analytics events, consent | Draft |
-->

> **Reduce Motion is gone (owner 2026-12-30).** Rules about it in older specs, plans and research are void; the list is in DECISIONS, "Reduce Motion removed".

## 2. Routing: what to read per task
Read the "First" column; open "Then" only if the task needs it. Never read every file.
| Task | First | Then (only if needed) |
|---|---|---|
| **Start of any session** | `git fetch --all --prune` + `git status -sb`; pull if behind, **then** STATUS | `git branch -a --no-merged HEAD` for newer documents on a branch |
| New gameplay feature | GDD (relevant § only), STATUS | MEC spec, CODEMAP module row, related tests |
| Gameplay bug | MEC spec (or GDD §) for that behavior | CODEMAP module row → that module's files + tests |
| Balance / tuning | GDD §7, balance config | MEC spec §9 |
| Refactor | CODEMAP, ARCHITECTURE | DECISIONS (grep topic), module tests |
| UI / juice | GDD §6, §10, `docs/design/UI-MOCKUPS.md` (then the mockup it points to) | CODEMAP ui row |
| Analytics / ads / SDK | INT spec | GDD §9, §12; CODEMAP integrations row |
| Playtest follow-up | PLAYTEST (latest entry only) | GDD §12 |
| Performance / tech-debt fix | TECH-ISSUES (the TI row) | PLAYTEST entry it cites, CODEMAP module row |
| Release | STATUS, CHANGELOG [Unreleased] | Test results, INT specs |
| Owner declares the project done | [POST-PROJECT-IMPROVEMENTS.md](POST-PROJECT-IMPROVEMENTS.md), STATUS | Include pending improvements in the completion handoff |
| Git workflow | [CONTRIBUTING.md](../CONTRIBUTING.md), STATUS | CHANGELOG, AGENTS §8 |

## 3. Where new documents go, and removed ones
- Specs of one mechanic: `docs/specs/mechanics/`; feature specs: `docs/specs/features/`; plans of running work: `docs/plans/`, deleted when the work is done (POST-PROJECT rule). Superpowers skills suggest `docs/superpowers/...`: use these folders instead.
- Clean-up of 2026-12-24: finished plans, replaced specs, D2 / D3 mockups and process pictures were removed. A path marked `[removed]`, or one in DECISIONS / PLAYTEST that no longer exists, can be read with `git show 2dd0491:<path>`.

## 4. Requirement IDs
IDs (GDD-§n, MEC-xxx, INT-xxx) appear in specs, in test names and in a one-line comment at the main implementing function, so `grep -r "MEC-001"` finds spec, code and tests without scanning.
