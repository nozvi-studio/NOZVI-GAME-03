# Onboarding: implementation plan

**For the worker:** done inline by the lead (superpowers:executing-plans), test first, one commit per task, all on `feat/onboarding`. Merge into `version/v0.6` only when every task is done: half of it would lock a new player in.

**Goal:** a new player goes intro -> egg -> first run -> Skill -> Shop -> free, as in ONB-R1..R27.
**Spec:** [design](../specs/features/2026-12-30-onboarding-design.md). **Look and texts:** mockups [intro](../design/mockups/d4/onboarding/intro.html) and [guide](../design/mockups/d4/onboarding/guide.html); their drawing functions, times and sizes are the approved numbers.
**Architecture:** the save holds one step; pure rules in `src/meta/onboarding.ts`; the session applies them at run start and run end; the DOM layer reads the step and shows intro, egg or guide.

## Constraints
- Save version stays 7; a missing or unknown step is `done`, a missing `skillCast` is true.
- Layers: `game` -> `session` -> `meta`, `core`. Files at most 300 lines, lines 140 columns, numbers in the config.
- Maps, obstacles and times do not change. No new dependency. Ten languages.
- Per task: only the touched tests and the typecheck; at the end of each task the suite in four shards.

## Blast radius (GitNexus, index of 0af638e4)
`unlockedSkills` 304 direct (mostly tests through `createSim`), CRITICAL: its code does not change, only the number behind it. New players in tests: 87 files build a sim or a session, those with an empty store become new players; they get `playerStore()`.

## Tasks

### 1. Steps and save (R1-R4)
Files: new `src/meta/onboarding.ts`, `src/meta/save.ts`, `src/meta/index.ts`, `src/session/saveRules.ts`; tests `tests/meta/onboarding.test.ts`.
Gives:
- `type OnboardingStep = 'intro' | 'egg' | 'play' | 'free' | 'skill' | 'shop' | 'dot' | 'done'`
- `firstRunOpen(step): boolean` (intro, egg, play, free); `nextStep(step)`: intro > egg > play, skill > shop > done, dot > done, others stay; `skippedStep(step)`: intro, egg, play > free, skill > dot, shop > done; `stepAfterFirstRun(step)`: play > skill, else dot; `validStep(value): OnboardingStep`
- `SaveDataV2.onboarding`, `SaveDataV2.skillCast`; `SaveRules.welcome = { onboarding: 'intro', skillCast: false }`
- [x] Tests: every step through every function; empty store -> intro; damaged, old and foreign values -> done; round trip.

### 2. A run without skills (R9)
Files: `src/core/types.ts` (`SimOptions.skillsOff?`, `SimState.skillsOff`, `SimSnapshot.skillsOff`), `sim.ts`, `energy.ts` (`addEnergy` gives 0, `orbTick` returns), `skillUnlocks.ts`; test `tests/core/skillsOff.test.ts`.
- [x] Tests: 60 s on level 12 without an orb; golden mango gives 0; level 6 and 11 reached without unlock events; same seed twice gives the same snapshot; default is off.

### 3. Session and numbers (R14, R15, R22, R24, R25)
Files: `config/balance.json`, `src/core/economyBalance.ts` (`welcomeEnergy`, at least the cost of the first skill, at most `carryMax`), `src/meta/dailyGift.ts` (`payRun` without gift, used by `settleRun`), `src/session/session.ts`, `models.ts`, `tools/economy/play.ts`; test `tests/session/onboarding.test.ts`.
Gives: `session.onboarding(): { step, firstRun, skillCast }`, `advanceOnboarding()`, `skipOnboarding()`; `RunSummary.firstRun` = this was the first run.
- [x] Tests: what the first run brings; a broken-off one brings nothing and stays the first; second run starts with 40 energy and Slow-mo; no gift, then day 1 in the second run; debug runs do not count; `loadoutModel` empty before, slot empty in step `skill` until EQUIP; first cast saved; 1,000 new players: green Common within 10 shots.

### 4. The first run on screen (R8, R10-R13, R20, R21)
Files: `navModel.ts` (`skillLocked`, `skillDot`), `navDock.ts`, `bridge.ts`, `homeScreen.ts`, `homeGift.ts`, `resultsScreen.ts`, `resultsView.ts` (dead `firstRunTip` goes), `deathCardOverlay.ts`, `HudScene.ts`, `HudTop.ts`, `d3HudLayout.ts`, `skillRowModel.ts`; new `overlays/resumeOverlay.ts`.
- [x] Tests with real clicks: both locks, toast, dot; one button on Game Over and Results; no pause button, keys silent; hidden tab -> "Tap to continue" -> countdown.

Built: the run tells that it is the first one (`isFirstRun(snapshot)`), because the saved step moves on before the Game Over card; `overlays/overlayPort.ts` split off `bridge.ts`; all texts were there already. For task 6: `skill` and `shop` show no lock yet, the guide draws them.

### 5. Intro and egg (R5-R7)
Files: new `src/game/dom/onboarding/` `introTime.ts` (pure: time -> poses), `introDraw.ts`, `introStage.ts`, `firstEgg.ts` (shared reveal, card without EQUIP); assets bundle `onboarding`.
- [x] Tests: poses at the key times of the mockup, tap -> egg, missing picture -> egg, step saved before it shows, dispose leaves no frame loop. Browser frames beside the mockup.

Built: `startScreen.ts` stands in for Home while the step is `intro` or `egg`. The egg is the shared reveal, dressed by `onboarding.css`: it stays as large and where the intro left it, on the marsh (as the mockup; the dark look of the machine was wrong here). 51 moments of the intro compared with the mockup: no pixel differs.

### 6. The guide (R16-R19)
Files: new `onboarding/guide.ts` (light, bubble, hand, skip), `steps.ts`, `doubleTapPages.ts`; mounts in `homeScreen.ts`, `loadoutScreen.ts`, `marbleScreen.ts`; `styles/onboarding.css`.
- [x] Tests: only the target reacts, Escape silent, skip and "Go on", two pages then home, one shot then done, an egg as the first shot, reload at each step.

Built: the step `shop` is saved with "Got it", so a closed app goes on with Shop. A skip on the Skill screen leaves no dot (Skill was opened). Without a marble left the guide ends by itself.

### 7. The second run (R23, R23b)
Files: `BottomGroup.ts` or new `hud/CastHint.ts`, `BarFeed.ts` (its message `doubleTap` went with task 3; the text key is left to reuse), texts.
- [x] Tests: only while moving, only with enough energy, gone after the first cast and after a restart.

### 8. Debug, tools, texts, check (R26, R27)
- [ ] (all done 2026-12-31 but the owner's play on the phone) Button "Start as a new player"; tools seed `done`; ten languages; docs (GDD 3b, MEC-007, ECO-R2, CODEMAP); suite, typecheck, build, `frameCheck.mjs`; browser way at three sizes in German, Japanese, Vietnamese; independent review; then the owner on the phone.
