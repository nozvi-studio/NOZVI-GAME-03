# Onboarding of new players: design (ONB-R1..R27)

**Status:** approved by the owner 2026-12-30, with the changes of the same day in R17, R18 and R23. **Branch:** `feat/onboarding`.
**Mockups (playable):** [intro](../../design/mockups/d4/onboarding/intro.html), [guide](../../design/mockups/d4/onboarding/guide.html).
**Goal:** a new player meets one thing at a time: a story, a friend, one run, one skill, one marble. After the second visit to Home nothing is explained any more.

## 1. Decisions of the owner (2026-12-30)
- Shop and Skill are locked before the first run is over. The first run has no skills and no pause button.
- The first run always leads over Results to Home; there Skill and then Shop are introduced, each with one try.
- Finishing the first run gives Slow-mo, whatever level was reached.
- 10 marbles, and a green skin for sure.
- The start: loading, intro, a green egg with the snake, Home, the light on PLAY. The intro has the egg as its hero (approved after the demo).
- Skip asks once, only when it is pressed. After a skip: Shop and Skill stay grey until one run is played, a tap reminds; no guide afterwards, a red dot only; the same gifts.
- No daily gift before the first run is over.

## 2. Who sees it
- **ONB-R1** The save gets `onboarding`, one step of: `intro`, `egg`, `play`, `skill`, `shop`, `done`, and for a skip `free` (first run still to play) and `dot` (Skill not opened yet). The step is saved when it is reached.
- **ONB-R2** A player without any save starts at `intro`. Every existing save, a damaged one too, is `done`: a missing or unknown value means `done`. The save version stays 7.
- **ONB-R3** A closed app comes back at the saved step. `intro` starts again; `egg` shows the egg; the later steps start on Home.
- **ONB-R4** "First run open" means step `intro`, `egg`, `play` or `free`. All rules of section 4 follow this one question, not the best score.

## 3. The start
- **ONB-R5 Intro.** Plays after the loading picture instead of Home, about 8 s, without words: a mango falls, the egg lifts its lid and looks, runs after it, jumps over a fence block and a puff, eats it and comes to the middle. A tap anywhere goes to the egg. It is one pure function of time, drawn on a canvas, from pictures the game already ships. If a picture does not load, the egg follows at once. **Sound (owner 2026-12-31):** effects only, no music under intro and egg; the menu music begins with Home. Every hop, landing and bite has its sound. The app plays them without a touch; a browser may not, so there the egg waits for one tap ("Tap anywhere to continue") before the story starts.
- **ONB-R6 Egg.** Three taps with the cracks and sounds of the marble machine, then the shared reveal with the snake: name, "Your first friend!", "Tap to continue"; no EQUIP. The snake is owned and worn already; nothing is written but the step.
- **ONB-R7** Home shows neither hero, logo nor dock behind intro and egg: the snake is not given away.
- **ONB-R8 Home, step `play`.** Shop and Skill are grey with a lock. In the guide only PLAY reacts; after a skip Skin and Settings do too. Marbles show 0. No icon of the daily gift. After 0.6 s the light narrows to PLAY with a bubble and the hand.

## 4. The first run
- **ONB-R9** No skill, no orb, no energy, no skill row and no message about them, also when level 3 or 6 is reached. Golden mangoes give no energy.
- **ONB-R10** No pause button; the level bar moves to its place. P, Space and Escape do nothing while the run plays.
- **ONB-R11** A call, a hidden tab or a lost focus still pauses. Coming back shows only "Tap to continue" (under the board, so that it hides neither snake nor obstacles; owner 2026-12-31), then the countdown; no menu, no way to Home.
- **ONB-R12** Game Over has one button, "Result", from the start; no "Play again", no countdown.
- **ONB-R13** Results has one button, "Continue", to Home; no top row, no Skills, no gift line. Escape does the same; the back key of Android has no handler anywhere in the game yet.
- **ONB-R14** The first run is over when it ends by death or full clear. A run that is broken off (app killed) is played again as the first one.
- **ONB-R15 What it brings,** in one write of the save: its own marbles (ECO-R1), 10 welcome marbles with the guarantee count at 30 of 40, 40 energy for the next run, the step `skill` (from `play`) or `dot` (from `free`), `marbleUnlocked`. It brings no daily gift; the second run of the same day does.

## 5. The guide
- **ONB-R16 One guide for all steps:** the screen dims, a hole of light shows the target, a bubble says one short sentence, the hand taps. Only the target and "Skip" react; Escape does nothing. The target is measured on the real element, so it fits every screen size and language.
- **ONB-R17 Skill.** On Home the lock of Skill springs open, then the light goes there. On the Skill screen the slot is still empty and EQUIP of Slow-mo is the target. Once it is equipped, two pages stand in the middle of the screen (owner), each with a small moving picture of a phone: (1) "You have 1 skill": double-tap the left half; (2) "You have 2 skills": double-tap the left or the right half for the skill of that side. "Next", then "Got it"; then the light goes to the house. The empty slot exists only in this step: in a run a free slot is still filled (MEC-007-R4).
- **ONB-R18 Shop.** The same with Shop and "10 marbles for you!". At the machine PUSH is the target; one marble is shot. When it has landed (an egg is opened first, if it was one), the guide is over: step `done`. No text about the guarantee (owner).
- **ONB-R19 Skip** stands at the top right in every step of the guide on Home, Skill and the machine. It asks once: "Skip the guide?" with what the player keeps or still has to do. "Go on" is the big button.
- **ONB-R20 After a skip** at `play`: step `free`; a tap on Shop or Skill shakes it and says "Play 1 run to unlock". After the first run: step `dot`, a red dot on Skill until it is opened, the number of marbles on Shop as always. A skip at `skill` leads to `dot`, at `shop` to `done`.
- **ONB-R21** The icon of the daily gift appears with `done` or `dot`.

## 6. The second run
- **ONB-R22** Every player whose first run is over owns Slow-mo: `skills.slowmo.unlockLevel` 3 becomes 1. Tail Snip and the second slot stay at 6, Shield 11, Mango Rain 16.
- **ONB-R23** While a skill can be paid for and none was ever cast, the left half under the board lights up, a hand double-taps there and says "Double-tap the left half!" (owner). It shows only while the snake moves, never beside the swipe hint, not with the D-pad on (its keys cover that half), not with Show Hints off and not without a touch screen, and is gone for good after the first cast (saved as `skillCast`; existing saves count as cast). It replaces the one-time message "Double-tap = skill" (HUD-SKILL-R7). The rule itself does not change: with one skill the right half works too (HUD-SKILL-R5).

- **ONB-R23b** The description of Slow-mo loses the part about the timers: "The snake slows down for {s} s, so you can still turn".

## 7. Numbers
| Key | Now | New |
|---|---|---|
| `economy.welcomeMarbles` | 15 | 10 |
| `economy.welcomePity` | 25 | 30 |
| `skills.slowmo.unlockLevel` | 3 | 1 |
| `economy.welcomeEnergy` | - | 40 (one Slow-mo) |

- **ONB-R24** Guarantee: with count 30 of 40 the 10th shot is an egg at the latest; with only the snake owned an egg is always green (ECO-R3), and a green egg is then always a new Common. The check of ECO-R34 (30 + 10 reaches 40) holds. Changes ECO-R2: 10 instead of 15, given at the end of the first run instead of at the start.

## 8. Structure
- **ONB-R25** `src/meta/onboarding.ts` (pure): steps, order, skip, repair. `src/session`: `onboarding()` tells the step and whether the first run is open; `advance`, `skip`; run start and run end follow R9 and R15. The sim gets one new option, `skillsOff`.
- **ONB-R26** `src/game/dom/onboarding/`: `intro.ts` (time -> picture), `introStage.ts` (canvas, sounds, tap), `guide.ts` (light, bubble, hand, skip), `steps.ts` (target and text per step). Loaded only when the step is not `done`. Without this folder the game must still start and play.
- **ONB-R27** Debug: a button "Start as a new player", and debug runs (`?debug=1&level=N`) skip the onboarding. Tools with an empty store (`shot.mjs`, `frameCheck.mjs`, `localeSweep.sh`) seed a save with `done`.

Affected: `save.ts`, `saveRules.ts`, `session.ts`, `models.ts`, `dailyGift.ts` (a run without gift), `sim.ts`, `energy.ts`, `skillUnlocks.ts`, `navModel.ts`, `navDock.ts`, `bridge.ts`, `homeScreen.ts`, `resultsScreen.ts`, `deathCardOverlay.ts`, `loadoutScreen.ts`, `marbleScreen.ts`, `HudScene.ts`, `HudTop.ts`, `d3HudLayout.ts`, `BarFeed.ts`, `BottomGroup.ts`, `homeGift.ts`, `BootScene.ts`; ten languages.

## 9. Tests
- Pure: every path through the steps (guided, skipped at each step, closed at each step), repair, old saves; 1,000 new players get a green Common within 10 shots.
- Sim: a first run up to level 11 has no orb, energy or skill event and stays the same for the same seed.
- DOM with real clicks: only the target reacts; skip and "Go on"; Results and Game Over of the first run; hidden tab in the first run.
- Browser: the whole way at 360 x 640, 390 x 844 and 412 x 915 in German, Japanese and Vietnamese. Redmi 12: the intro at 60 fps.

## 10. Not in this work
Explaining each new obstacle, a new song for the intro, a "watch again" button, statistics of where players leave.
