# Docs map (read this instead of scanning docs/)
Updated: 2026-12-19

## 1. Document index
Only files listed here exist. Status: Draft / Approved / Deprecated.
| ID | File | Owns (source of truth for) | Status |
|---|---|---|---|
| CONTRIBUTING | [CONTRIBUTING.md](../CONTRIBUTING.md) | Git workflow: `version/vX.Y` ← task branches, commits, local `--no-ff` merges, push approval (same rule as AGENTS §6) | Approved |
| POST-PROJECT | [POST-PROJECT-IMPROVEMENTS.md](POST-PROJECT-IMPROVEMENTS.md) | Deferred improvements to surface when the owner declares the project done | Draft |
| GDD | `docs/GDD.md` | Product intent, scope, milestones, mechanics index | Draft |
| AUDIO | [Audio library](sound/README.md), [sound effects](sound/sound-effects/README.md) | Approved music files and the pending sound effects list | Current |
| UI-MOCKUPS | `docs/design/UI-MOCKUPS.md` | D4 mockups index (section 6: bottom navigation directions, tab screens, Results, safe area, HUD; status of each) and D3 boards (`docs/design/mockups/d3/`: `boards.html`, `d3.css`, `png/`), rules for agents, board-to-code map; D2 mockups kept as history | Draft |
| HUD-BRIEF | `docs/design/hud-redesign-brief.md` | In-run HUD inventory (outside the board), input model, clutter and swipe/skill problems, owner goals and research questions for a HUD redesign | Research brief (not approved) |
| HUD-TOP | `docs/superpowers/specs/2026-11-30-hud-topbar-merge-design.md`, mockup `docs/design/mockups/d4/hud-energy-steer.html#dir-a` (Direction A, current look; earlier `hud-topbar-merge.html`) | Merged in-run top bar (level + mango progress + bar messages), banner band and status chip removed, skill NEW tag / countdown ring, 340 px board (HUD-TOP-R1..R13); skill row above the board with centre-out energy + double-tap halves (HUD-SKILL-R1..R8, mockup `hud-skillrow-top.html`); superseded bottom proposals `hud-bottom-proposal-a.html` / `-b.html` | Approved |
| HUD-TOP-PLAN | `docs/superpowers/plans/2026-11-30-hud-topbar-skillrow.md` | HUD-TOP + HUD-SKILL implementation plan: 10 tasks (layout, bar state machine, bar texts, skill row model, double-tap input, HudTop, SkillRow, HudScene wiring + deletions, docs, visual QA) | Draft |
| BLUEPRINTS | `docs/superpowers/specs/2026-12-01-biome-blueprints-design.md` | Grid per biome (11..17, GRID-R1..R8) and authored biome blueprints that build up L1-L5 and clear per biome, random director off by config (BP-R1..R14); sub-projects S1..S6 | Approved/Implemented |
| S1-PLAN | `docs/superpowers/plans/2026-12-01-s1-grid-per-biome.md` | S1 grid-per-biome implementation plan: 8 tasks (config, state grid + call sites, terrain crop, biome-change shift, fuzz harness, game layer cell px, zoom-out, real verification + docs) | Draft |
| S2-PLAN | `docs/superpowers/plans/2026-12-01-s2-biome-blueprints.md` | S2 biome blueprints plan: 5 tasks (director switch, blueprint format + checks, blueprints drive terrain + biome clear + placeholder content, ice/mud cells, verification + docs) | Draft |
| BP-STYLE | `docs/design/blueprint-style.md` | Owner's blueprint design language learned from biomes 1-3 (symmetry, 3-cell pieces, grow not scatter, breather stages, margins, density); guide for drafting biomes 4-6 | Draft (learned 2026-12-03) |
| BPE | `docs/superpowers/specs/2026-12-02-blueprint-editor-design.md` | Dev-only blueprint editor for S3: stamp palette, stage/level preview, live BP checks, save to `config/terrain.json`, play link (BPE-R1..R9); plan `docs/superpowers/plans/2026-12-02-blueprint-editor.md` | Approved |
| LAB-RIGS | `docs/superpowers/specs/2026-12-03-lab-rigs-port-design.md` | Port of the animation-lab pickup (mango/golden/orb), ice, mud and coconut rigs over a generic batched `BoardRigLayer` (RIG-BOARD-R1..R12, ANIM-PICKUP-R1..R6, ANIM-TILE-R1..R7; ANIM-COCO deferred to S4 pending owner Q2); device gate per slice; owner: ripeness arc dropped on rig path, coconut with S4 | Approved |
| LAB-RIGS-S1-PLAN | `docs/superpowers/plans/2026-12-03-lab-rigs-slice1-pickups.md` | Slice 1 plan: Redmi tile probe (throwaway), batch passes/skip, balance keys, board rig + pickup pose models, BoardRigLayer, renderer skips, scene wiring, verification gate (9 tasks) | Draft |
| MARBLE-MACHINE | `docs/superpowers/specs/2026-12-10-marble-machine-design.md` | Marble machine screen (MEC-010; MM-R1..R30): simplified layout, outcome-first `rollShot`, simulate-then-replay animation, spring + in-arch lane launch, all-DOM screen, slices S1..S4; art in `docs/design/marble-machine/v1/` (layout study `v1/layout-study/study.md`); slice plans in `docs/superpowers/plans/`: `2026-12-11-marble-s2-static-screen.md`, `2026-12-11-marble-s3-replay.md`, `2026-12-11-marble-s4-reveal.md`, `2026-12-12-marble-s4b-polish.md`, `2026-12-12-marble-s4c-debug-egg.md`, `2026-12-13-marble-s4d-egg-wow.md` | Draft (owner review) |
| ART-BG-MARBLE | `docs/design/marble-machine/background-brief.md` | Brief for the owner-supplied arcade background image behind the Marble machine (sizes, safe areas, palette, WebP budget, image prompt) | Draft (owner to supply art) |
| SKIN-VOICES | `docs/superpowers/specs/2026-12-22-skin-voices-design.md`, prompts `docs/sound/sound-effects/skins/README.md` | One signature call per skin (SKV-R1..R15, with the egg tap, BOOM and shake sounds): played on getting the skin and on a menu tap; data-only files, fallback, plan `docs/superpowers/plans/2026-12-22-skin-voices.md` | Approved |
| AUDIO-V1 | `docs/superpowers/specs/2026-12-13-audio-v1-design.md` | Audio v1: music, sample SFX, mix rules, Music / SFX settings, pause fade, ducking (AUD-R1..R14) | Approved |
| I18N-V1 | `docs/superpowers/specs/2026-12-13-i18n-v1-design.md` | i18n v1: 10 languages, device language at first launch, in-run change rule (I18N-R1..R11) | Approved |
| RESULTS-V5 | `docs/superpowers/specs/2026-12-19-results-v05-design.md`, plan `docs/superpowers/plans/2026-12-19-results-v05.md`, mockups `docs/design/mockups/d4/results-v05.html` (approved, right column) and `results-v04.html` (3 directions) | v0.5 Results "B revised": top-bar Marble star with a dot, visible title banner, LEVEL / MANGOES tiles, checkpoint progress, energy-only toast, Home / Skills row (RES-V5-R1..R10) | Approved |
| RESULTS-B | `docs/superpowers/specs/2026-12-13-results-minimal-design.md`, mockup `docs/design/mockups/d4/results-minimal.html` (direction B) | Minimal Results screen: reason line, one score card with LEVEL / MARBLES / NEXT chips, PLAY AGAIN, Machine + Home (+ Skills orb), checkpoint / energy as a toast (RES-B-R1..R9) | Superseded by RESULTS-V5 |
| MARBLE-REVEAL-V2 | `docs/superpowers/specs/2026-12-13-marble-reveal-v2-design.md`, prototype `docs/design/marble-machine/v2/reveal-proto.html` | Mystery landing beat, no-card skin reveal + mascot celebrate, duplicate -> coin arc, Rare gold egg, layer order, Reduce Motion (MM-R62..R68) | Approved |
| SKIN-ANIM-TIERS | `docs/superpowers/specs/2026-12-13-skin-anim-tiers-design.md` | Skin animation state machine per rarity: shared 6-clip machine, menu-only fidgets (Rare 1 / Epic 2), no in-run reaction states, themed Rare FX, Epic tail tip / pattern / death burst / SFX, context + priority rules, Reduce Motion, lazy rig loading, asset contract, acceptance and slices S1..S5 (SKA-R1..R23) | Approved direction; v2 handoff spec for an external team (SKA-R1..R23) |
| SKIN-ANIM-S1-PLAN | `docs/superpowers/plans/2026-12-13-ska-s1-skin-data.md` | SKA S1 implementation plan: `skins.list` parser, tier rules, economy keys, marble Epic guard, data-driven art / rig lookups (SKA-R15..R18) | Approved; implemented on `feat/ska-s1-skin-data` |
| SKA-W1 | `docs/superpowers/specs/2026-12-20-ska-port-wave1-design.md` | Skin package format (one `skins.list` entry per skin + `public/skins/<id>/` folder + `skins:import` command) and port wave 1 of the lab skins: 10 Common / Rare rigs + capy `fidget_1`, colour-carrying fx slots and shapes `crumb` / `bubble` / `drop` / `coin`, `patches` marking, fidget minimum rule + `fidget_3`, rig-render static fallback, Characters pager (SKA-W1-R1..R15); amends SKIN-ANIM-TIERS; plan `docs/superpowers/plans/2026-12-20-ska-port-wave1.md` (Part A `refactor/skin-packages` A1..A5, Part B `feat/ska-wave1` B1..B8, GitNexus blast radius) | Approved direction |
| BOTTOM-NAV | `docs/superpowers/specs/2026-12-20-bottom-nav-design.md`, plan `docs/superpowers/plans/2026-12-20-bottom-nav.md`, mockups `docs/design/mockups/d4/home-bottom-nav.html` (direction A v1) and `docs/design/mockups/d4/nav-tabs/index.html` (tab screens) | Persistent bottom dock (Shop / Skin / centre PLAY-or-house / Skill / Settings), NAV-R1..R16; supersedes "Home = PLAY only" | Approved direction |
| SKIN-ANIM-S2-PLAN | `docs/superpowers/plans/2026-12-14-ska-s2-rig-state.md` | SKA S2 implementation plan: `balance.skinAnim`, fidget clips + shared rig machine (priority, sticky dead, contexts, menu fidgets), Reduce Motion x WebGL fallback matrix, on-demand LRU rig loader shared by MetaBgScene and GameScene, Characters debounce, Marble commit load (SKA-R1..R14) | Approved; implemented on `feat/ska-s2-rig-state` |
| MARBLE-S1-PLAN | `docs/superpowers/plans/2026-12-10-marble-s1-roll-logic.md` | Marble machine S1 plan: `marbleMachine` balance block, pure `rollShot` (odds, pity, Mystery skin / duplicate coins), save v5 (marbles, pity), session `marbleModel`/`shoot`/`debugAddMarbles` (5 tasks) | Draft |
| I18N-CATALOGUES | `docs/i18n/README.md` | Locale review status, glossary summaries and language contribution steps (I18N-R1/R4/R10/R11); back-translation check `docs/i18n/backcheck-2026-12-13.md` (I18N-R11); agy review + lead triage `docs/i18n/review-2026-12-20.md`; layout / font sweep `docs/i18n/layout-2026-12-20.md` | AI provisional |
| TECH-ISSUES | [TECH-ISSUES.md](TECH-ISSUES.md) | Technical issues backlog for fix planning: performance, boot, memory, visual bugs, tooling debt (TI-xx), with device evidence and fix ideas | Current |
| STATUS | `docs/STATUS.md` | Current state, next steps, blockers | — |
| CODEMAP | `docs/CODEMAP.md` | Where code lives, module boundaries, entry points | — |
| DEC | `docs/DECISIONS.md` | Technical/design trade-offs (ADR-lite) | — |
| — | `CHANGELOG.md` | History | — |
| P0-DESIGN | `docs/superpowers/specs/2026-11-03-p0-foundation-design.md` | P0 architecture, port behavior of MEC-001…004 (prototype rules), test strategy, pinned versions | Approved |
| P0-PLAN | `docs/superpowers/plans/2026-11-03-p0-foundation.md` | P0 task-by-task implementation plan (9 PRs) | Approved |
| P1-DESIGN | `docs/superpowers/specs/2026-11-03-p1-core-loop-design.md` | P1 new core loop design, delivery order, playtest protocol; step order moved to ARCH | Approved |
| P1-LEVELUP-B | `docs/superpowers/specs/2026-11-04-levelup-flow-b-design.md` | P1 rework: level up without freeze or crumble, slowdown tiers; supersedes MEC-003 R7-R11 | Approved |
| P1-LEVELUP-B-PLAN | `docs/superpowers/plans/2026-11-04-levelup-flow-b.md` | Implementation plan for level-up flow B (8 tasks: slowdown tiers, no freeze, no crumble, director, banner, specs, QA) | Approved |
| P1-PLAN | `docs/superpowers/plans/2026-11-03-p1-core-loop.md` | P1 implementation plan (10 PRs) | Approved |
| P2-DESIGN | `docs/superpowers/specs/2026-11-03-p2-content-design.md` | P2 umbrella design (P2a/P2b/P2c), changes to P1 specs | Approved |
| P2A-PLAN | `docs/superpowers/plans/2026-11-03-p2a-framework-ground-tiles.md` | P2a implementation plan (family framework, mud, ice) | Approved |
| P2B-PLAN | `docs/superpowers/plans/2026-11-04-p2b-movers-cycles-blasts.md` | P2b implementation plan (mover, cycle and area-blast blocks; coconut, gate, spike, npc, bird, bomb; 11 tasks) | Draft |
| P2C-PLAN | `docs/superpowers/plans/2026-11-04-p2c-shrink-challenge-tuning.md` | P2c implementation plan (shrinking board, challenge levels, biome tuning, board-size check, P2 exit with 40% metric; 8 tasks) | Draft |
| ARCH | `docs/ARCHITECTURE.md` | Module boundaries, time model, Sim step order | Draft |
| PLAYTEST | `docs/PLAYTEST.md` | Playtest evidence | — |
| P3-UIFIX | `docs/superpowers/specs/2026-11-07-p3-ui-review-fixes-design.md` | P3 UI fixes from the agy review: banner strip, toasts, dark theme, layout, polish (UIFIX-R1..R15) | Approved |
| UI-D3 | `docs/superpowers/specs/2026-11-10-ui-d3-juicy-design.md` | D3 "Juicy" mobile-first visual redesign: tokens, skin kit, viewport and layout, per-screen rules, visual interaction feedback (D3-R1..R28, R7b), phases U0..U7; supersedes the D2 look; direction study in `docs/design/mockups/d3/directions.html` (section A is the reference); D3 marble machine and wheel mockups in `docs/design/mockups/d3/marble.html` | Draft |
| UI-D4 | `docs/superpowers/specs/2026-11-23-ui-d4-duolingo-design.md` | D4 "Duolingo Modern" umbrella design: Hybrid Phaser + HTML/CSS overlay, 60-30-10 tokens, upgraded Duolingo Vector SVG rig, 3-tier animation system, 5-phase rollout index | Draft |
| UI-D4-P1..P5 | `docs/superpowers/specs/2026-11-23-d4-p1-design-system-and-stylebook.md`, `-p2-characters-art-and-motion.md`, `-p3-characters-and-home.md`, `-p4-menus-and-overlays.md`, `-p5-ingame-harmonization-and-cleanup.md` | Phase specs for D4 rollout: P1 foundation & stylebook, P2 character art & motion, P3 Characters & Home, P4 Loadout/Results/Settings & overlays, P5 in-game Phaser HUD/board harmonization & D3 cleanup | Draft |
| UI-D4-P1-PLAN | `docs/superpowers/plans/2026-11-23-d4-p1-design-system-and-stylebook.md` | D4-P1 implementation plan: 10 TDD tasks (happy-dom harness, tokens.css, components.css, icon kit, singleton audio, stage sync + band lock, UI host/bridge, index/main wiring, visual stylebook, close-out) | Draft |
| UI-D4-P2-PLAN | `docs/superpowers/plans/2026-11-23-d4-p2-characters-art-and-motion.md` | D4-P2 implementation plan: 12 TDD tasks (zero-id art guard, flat cel-shaded rig + CAPY_HASH re-baseline, tapered ribbon geometry, heroSvg, motion tokens + injectable clock, motion.css, HeroStage blink/lookAt/reactions, stagger/countUp/shake, confetti + CelebrationFx seam, live stylebook heroes, close-out) | Draft |
| UI-D4-P3-PLAN | `docs/superpowers/plans/2026-11-23-d4-p3-characters-and-home.md` | D4-P3 implementation plan: 10 TDD tasks (UiBridge token mounts + close ordering, owner-ruled PLAY-only Home model + GDD/MEC-008/DECISIONS, shared screen parts + screens.css, Characters DOM screen, simplified Home DOM screen, thin Home/Characters shims + Phaser port, skin texture preload before GameScene, #FAF9F5 boot handoff, Chrome QA 360x640/360x780, close-out) | Draft |
| UI-D4-P4-PLAN | `docs/superpowers/plans/2026-11-23-d4-p4-menus-and-overlays.md` | D4-P4 implementation plan: kickoff decisions (Loadout entry, passive countdown) + 10 TDD tasks (overlay port + overlays.css, Results DOM screen with HeroStage/odometer/confetti/firstRunTip/carriedEnergy, Settings full + overlay, Loadout skill picker, frosted Pause with single checkpoint chip (U5), Countdown + DeathCard, keyboard.ts/HudScene isModalOpen guard, thin Results/Settings/Loadout shims, Chrome QA 360x640/360x780, close-out) | Draft |
| UI-D4-P5-PLAN | `docs/superpowers/plans/2026-11-23-d4-p5-ingame-harmonization-and-cleanup.md` | D4-P5 implementation plan: kickoff inventory + 10 TDD tasks (calm biome backgrounds without sunburst, softened checkerboard with 6 biomes x 5 skins x 11 hazards >= 3:1 matrix incl. Storm, rounded board frame, flat HudTop without pink ribbon, flat SkillButtons with cyan/muted cost badges, flat energy bar + swipe-hint overlap fix, Storm HUD legibility guards, dead D3 menu/skin/token pruning with strict tokenGuard, 6-biome Chrome QA 360x640/360x780, close-out + merge to version/v0.3) | Draft |
| META-BG | `docs/superpowers/specs/2026-11-24-meta-bg-loop-design.md`, `docs/superpowers/plans/2026-11-24-meta-bg-loop.md` | Rigby2D animated Aqua Marsh background (`MetaBgScene`, `BgLoop`) across all 5 DOM meta screens with Reduce Motion / non-WebGL static fallback and gameplay sleep (META-BG-R1..R7) | Approved |
| UI-D3-PLANS | `docs/superpowers/plans/2026-11-10-ui-d3-roadmap.md`, `-u0-boards-tokens.md`, `-u1-skin-kit.md` | D3 roadmap U0..U7 (task lists, shared interfaces) and phase plans: `-u0-boards-tokens.md`, `-u1-skin-kit.md`, `-u2-viewport.md`, `2026-11-11-ui-d3-u3-boot-home.md`, `2026-11-11-ui-d3-u4a-hud-layout.md`, `2026-11-12-ui-d3-u4b-board-art.md`, `2026-11-12-ui-d3-u4c-steer-hint-values.md`, `2026-11-12-ui-d3-u5-overlays-results.md`, `2026-11-16-ui-d3-u6-loadout-settings.md` | Draft |
| TERRAIN-DESIGN | `docs/superpowers/specs/2026-11-11-fixed-terrain-design.md` | Fixed terrain design (TER-R1..R14, now MEC-019-R<n>): segments, variants, level-up change, Shield breach, invulnerability, fairness | Approved |
| P4A-SKINS | `docs/superpowers/specs/2026-11-16-p4a-skins-design.md` | P4a skins design (MEC-011-R1..R25): 5 skins, ownership, coins, equip, save v4, Characters screen direction A (`docs/design/mockups/d3/skins.html`), Rare presentation | Approved |
| P4A-SKINS-PLAN | `docs/superpowers/plans/2026-11-16-p4a-skins.md` | P4a skins (MEC-011) implementation plan: 8 tasks (rules, save v4 + session, 3 new skins, run colours, Characters view/layout, scene + Home entry, Rare effects, docs) | Approved |
| TERRAIN-PLAN | `docs/superpowers/plans/2026-11-16-fixed-terrain.md` | Fixed terrain (MEC-019) implementation plan: 7 tasks, lead rulings FT-1..FT-8 (family key `fixedTerrain`, cause `terrain`) | Approved |
| P3-UIFIX-PLANS | `docs/superpowers/plans/2026-11-07-p3-uifix-wave1.md`, `-wave2.md`, `-wave3.md` | UI fix plans: wave 1 occlusion + color, wave 2 layout, wave 3 polish + agy re-review | Draft |
| P3-JUICE | `docs/superpowers/specs/2026-11-07-p3-juice-screens-design.md`; plans `docs/superpowers/plans/2026-11-07-p3-0-ui-foundation.md`, `-p3a-juice.md`, `-p3b-1-board-art.md`, `-p3b-2-hud.md`, `-p3b-3-menus.md` | P3 juice & screens outline (M2) and its UI foundation, juice, board art, HUD and menu plans | Approved outline (history) |
| P3C-CAPY | `docs/superpowers/specs/2026-11-06-capy-character-design.md`, plan `docs/superpowers/plans/2026-11-06-capy-character.md` | P3c layered SVG capy character (depends on ART-001) | Approved (history) |
| MOTION | `docs/superpowers/specs/2026-11-10-motion-0-foundation-design.md`, `-motion-1-widget-feedback-design.md`, `-motion-2-menu-flow-design.md`, `-motion-3-run-event-feedback-design.md`, `-motion-4-telegraph-hud-feedback-design.md`; matching plans `docs/superpowers/plans/2026-11-10-motion-0-foundation.md` .. `-motion-4-telegraph-hud-feedback.md` | MOT-0..MOT-4 visual feedback system: foundation, widget feedback, menu flow, run events, telegraph + HUD feedback | Draft |
| ART-DIRECTION | `docs/design/mango_snake_art_direction_style_tokens.md` | Art direction, visual concept and style tokens | Draft |
| BG-STYLE | `docs/design/background-style-guide.md` | Background / loading-screen style guide extracted from the shipped Aqua Marsh look: composition, six-biome backdrop palette, wordmark, loading bar, motion, production checklist and image prompt (hexes copied from mystic.css / uiTokens.ts, which stay authoritative) | Draft |
| LOADING-V2 | `docs/superpowers/specs/2026-12-19-loading-screen-design.md`, plan `docs/superpowers/plans/2026-12-19-loading-screen.md`, mockup `docs/design/mockups/load/` | Loading screen v2 after the studio intro (owner background, "Mango & Snake" logo image, gold bar led by the mango rig; LOAD-R1..R9) and the desktop portrait column for the intro (FRAME-R1..R4); amends D4-P3-R3 (first frame `#083D42`) | Approved |
| SKINS-RESEARCH | `docs/design/skins-research.md` | Research: benchmark skin collections, 14 skin concepts (palettes, rarity, cost), 3 release batches, first Epics, engineering prerequisites, owner questions | Research (not approved) |
| CODE-ARCH | `docs/design/code-architecture/README.md` | Research: source audit (CA / CB / CC findings), engine boundary, where OOP fits, draft code conventions, refactor stages R0..R6 | Research (not approved) |
| ASSET-MANAGEMENT | `docs/superpowers/specs/2026-12-22-asset-management-design.md` | Asset manifest, one asset store, bundles, upload pacing and release rules (ASSET-R1..R16) | Approved by the owner 2026-12-22 |
| RESOURCE-LOADING | `docs/design/resource-loading/README.md` | Research: Redmi 12 boot / Home / PLAY baseline, findings on asset loading, Phaser and React research, direction to design next | Research (not approved) |
| ECONOMY | `docs/design/economy/README.md` | Research: coins, marbles, skins, exchange, shop, rewarded ads; simulations, proposed tuning P1, policy points, EC-01/02 | Research (not approved) |
| APP-ICON | `docs/design/app-icon/README.md` | App icon drafts A-D (SVG masters, `sheet.png`), skill / tool research, required sizes | Draft (owner to choose) |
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
| MEC-015 | `docs/specs/mechanics/MEC-015-patrol-npcs.md` | Patrolling cat and chicken | Approved |
| MEC-016 | `docs/specs/mechanics/MEC-016-mango-thief-bird.md` | Mango-thief bird (modifier) | Approved |
| MEC-017 | `docs/specs/mechanics/MEC-017-timed-bombs.md` | Timed bombs with a plus-shaped blast | Approved |
| MEC-018 | `docs/specs/mechanics/MEC-018-shrinking-board.md` | Shrinking board (outer ring closes), P2c | Approved |
| MEC-019 | `docs/specs/mechanics/MEC-019-terrain.md` | Fixed terrain: 12 hand-drawn maps, level-up change, Shield breach, invulnerability | Implemented |
<!-- Add rows as specs are created, e.g.:
| MEC-001 | `docs/specs/mechanics/MEC-001-jump.md` | Exact jump rules | Approved |
| INT-001 | `docs/integrations/INT-001-analytics.md` | Analytics events, consent | Draft |
-->

## 2. Routing: what to read per task
Read the "First" column; open "Then" only if the task needs it. Never read every file.
| Task | First | Then (only if needed) |
|---|---|---|
| New gameplay feature | GDD (relevant § only), STATUS | MEC spec, CODEMAP module row, related tests |
| Gameplay bug | MEC spec (or GDD §) for that behavior | CODEMAP module row → that module's files + tests |
| Balance / tuning | GDD §7, balance config | MEC spec §9 |
| Refactor | CODEMAP, ARCHITECTURE | DECISIONS (grep topic), module tests |
| UI / juice | GDD §6, §10, `docs/design/UI-MOCKUPS.md` (then the board PNG + `.dc.html` it points to) | CODEMAP ui row |
| Analytics / ads / SDK | INT spec | GDD §9, §12; CODEMAP integrations row |
| Playtest follow-up | PLAYTEST (latest entry only) | GDD §12 |
| Performance / tech-debt fix | TECH-ISSUES (the TI row) | PLAYTEST entry it cites, CODEMAP module row |
| Release | STATUS, CHANGELOG [Unreleased] | Test results, INT specs |
| Owner declares the project done | [POST-PROJECT-IMPROVEMENTS.md](POST-PROJECT-IMPROVEMENTS.md), STATUS | Include pending improvements in the completion handoff |
| Git workflow | [CONTRIBUTING.md](../CONTRIBUTING.md), STATUS | CHANGELOG, AGENTS §8 |

## 3. Requirement IDs
IDs (GDD-§n, MEC-xxx, INT-xxx) appear in specs, in test names and in a one-line comment at the main implementing function, so `grep -r "MEC-001"` finds spec, code and tests without scanning.
