# Marble machine screen (MEC-010 / MEC-009 link) - design

Status: Draft for owner review (2026-12-10). Owner decisions this session: outcome first, simulate then replay (DECISIONS 2026-12-10); all-DOM screen; launch lane inside the arch; simplified layout (below); odds = GDD §8.2.

## 1. Goal
A tall, simple reward screen: press PUSH, a marble leaves the spring plunger, rides a lane, falls through pegs and bumpers and lands in a prize slot. The result is already decided when the button is pressed; the animation only shows it.

## 2. Screen layout (MM-R1..R8)
- **MM-R1 Simplified (owner 2026-12-10).** Removed vs the D3 mockup: odds percentages on the slots, the `x1` / `x10 - 50` chips, the bottom "N marbles" bar, the skin-pity panel (`SKIN PITY 27/40`, `LAST +5`), the blue marble mascot. The machine may be large and tall; the page scrolls only if the viewport is shorter than the machine (prefer scale-to-fit width).
- **MM-R2 Top row (D4 chrome):** back button, marble count chip, coin chip, info (`i`) button. The marble count lives only here.
- **MM-R3 Machine:** DOM layer stack (bottom to top): backdrop (clipped by the playfield mask) -> pegs and 2 bumpers (mango, coconut) -> lit slot pockets (icons only, no numbers) -> marbles in flight -> launch lane floor -> cabinet frame (frame-top) -> lane marble (while inside the lane) -> plunger spring and knob -> FX (spark, coin burst).
- **MM-R4 PUSH:** the cabinet's star dome button (`push-button.png` / `push-button-pressed.png`) is the control (hit area >= 44 px). States: idle, pressed (while firing), disabled (0 marbles: dimmed, tapping shows a toast "No marbles - play a run"). Single shot per tap; holding fires again after the previous marble lands (auto-fire, GDD §8.2), stops when marbles run out or the finger lifts.
- **MM-R5 Mascot:** the equipped skin's Rigby2D rig replaces the blue marble face, placed large (about 30% of the stage width) at the bottom-right of the band under the cabinet, covering the backdrop sparkle (owner 2026-12-11). The live Rigby2D rig shows (portrait hidden, as on Home; `HeroStage` portrait is the fallback). The rig is drawn on the canvas under the DOM, so the band is as tall as the mascot and the cabinet never covers it; on short screens (540x960) the cabinet shrinks about 10% for this; result and toast pills stay left of the mascot. Reactions use only the existing rig clips (`shotReaction` in `marbleView.ts`): `celebrate` on a Mystery result (new skin or duplicate coins, also on the last marble); `poke` on a coin slot and when marbles are granted; `denied` (head shake) when a coin shot spends the last marble and on a tap with 0 marbles. No grey hurt face (owner).
- **MM-R6 Odds sheet:** nothing about odds is visible until the `i` button is tapped; it opens a sheet with the full table generated from config (tested in sync) plus one line stating the pity rule ("A skin is guaranteed within 40 marbles"). Pity itself has no on-screen counter. (Lead note: kept the one-line rule because published odds and the guarantee are part of the GDD's disclosure promise, §8.2 and §10.)
- **MM-R7 Slots:** five pockets, icon only: coin (small), coin (big), mystery capsule, coin (big), coin (small) per GDD (`10 / 25 / Mystery / 25 / 10` coins, Mystery 5%). WHEEL is out of scope (parking lot until the owner decides).
- **MM-R8 Result:** the winning pocket lights up, coins count up into the coin chip with a burst; Mystery opens the capsule (3-4 frames) and shows the skin card with its rarity border (Common / Rare / Epic) and a "Equip" or "Nice!" action; mascot celebrates.

## 3. Outcome logic (pure, `src/meta/marbleMachine.ts`, MM-R10..R15)
- **MM-R10** `rollShot(state, config, rng) -> { slot, reward, next }`: if `pity >= pityLimit - 1` the slot is the Mystery slot; otherwise a weighted pick over the 5 slots (the two coin slots of equal value each get half the weight). Seeded RNG (existing RNG module).
- **MM-R11** Mystery: roll rarity (Common 70 / Rare 25; MEC-011 has no Epic skins, so the GDD's Epic 5 is dropped and the two weights are used as they are; a future Epic skin only needs a config key), then pick an unowned skin of that rarity. If none is unowned, the win converts to coins (owner 2026-12-10: "full skins -> coins"): `balance.marbleMachine.duplicateCoins` = common 25 / rare 100 (owner 2026-12-10). The reveal shows a coin burst instead of a skin card.
- **MM-R12** Pity: +1 per shot that lands in a coin slot, reset to 0 on any Mystery result (skin or duplicate coins), so a full collection cannot force Mystery forever. Cost: 1 marble per shot; rolling with 0 marbles is rejected (no state change).
- **MM-R13** State is committed and saved BEFORE the animation starts, so leaving mid-animation neither refunds nor loses a reward; on return the screen shows the final state at once.
- **MM-R14** Save version bump with migration: `marbles`, `pity` (default 0); marbles come from MEC-009 (run results), not built here (debug grant only until MEC-009).
- **MM-R15** Config in `config/balance.json` under `marbleMachine` (slot weights, pity limit, rarity weights, caps); no magic numbers in code.

## 4. Animation (MM-R20..R27)
- **MM-R20** `simulateShot(targetSlot, seed)` (spike, `src/game/marble/marbleSim.ts`) searches launch seeds in a headless Matter world until the marble lands in the chosen slot (max 200 tries, 6 s); returns frames and hit events. Measured on the final board (1000 seeds per slot): 5000/5000 land in the chosen slot, p95 6..30 tries, max 62.
- **MM-R21** Replay is a pure time -> frame function (`replayModel`), driven by one `requestAnimationFrame` loop; marbles are DOM elements moved by `transform` only (no layout). Hit events trigger bumper hit sprite, spark and a rate-limited tick sound.
- **MM-R22 Launch (frame `v1/codex/codexv1.png`, cut in `v1/cut2/`):** the lane lies OUTSIDE the playfield, on the right: spring bay (right of the 5th pocket) -> straight up the right side -> curves along the arch -> star gate at the upper-right shoulder. Timeline: press -> button dips and spring compresses (0..120 ms) -> spring snaps, marble leaves the knob (120..200 ms) -> scripted run along `cut2/lane-path.json` (41 points, ease-out, 200..~800 ms) -> the marble passes BEHIND the star gate (star drawn above it) and re-appears at the gate mouth inside the window, then follows the simulated trajectory (initial velocity from the sim seed). The lane marble is drawn above the frame; after the gate it moves below the frame layer.
- **MM-R22b Marble size (owner 2026-12-10):** the lane is 34.5..41 px wide on the 1019 px frame canvas, so the marble is 28 px in diameter (radius 14), about 3 px margin per side; used by both the sprite and the simulation.
- **MM-R23** Simulation geometry = `cut2/window-mask.png` (the full arch window; the lane is outside it) on the 1019 x 1544 frame canvas, marble radius 14, entry at the gate mouth, pockets from `cut2/geometry.json`. Board (owner 2026-12-10, measured from the reference's structure, see `docs/design/marble-machine/v1/layout-study/`): NO central funnel; 25 pegs (radius 12, exact mirror about x = 498, 11 open staggered rows), mango and coconut bumpers (radius 56) at v = 0.406 of the window; marble stays one size (28 px = 4.2% of the board width, the reference's ratio). Launch: entry (725, 355), angle -170..-145 degrees (y down, -180 = due left), speed 14..24, gravity 1.4. The lane's hidden tail under the star ends at -157.5 degrees in `marbleLayout.ts` (the older `cut2/lane-path.json` tail pointed +130.5 degrees and is not used past index 34). The marble is drawn below the frame until it passes the pocket top line (y 1086), then above it so a landed marble stays visible. Tests assert gaps (bumper-peg >= 1.2 marble, peg-peg >= 1.5, wall >= 1).
- **MM-R24** Reduce Motion: skip the replay, show the landing directly with a short slot light-up.
- **MM-R25** Auto-fire never overlaps: next shot launches after the previous marble lands; at most 1 marble in flight (keeps FPS low on the Redmi 12 and the reveal readable).
- **MM-R26** Tab hidden / app backgrounded mid-animation: pause the loop; on resume finish instantly (state already committed).
- **MM-R27** Sounds from GDD §10: peg tick, bumper glow, slot win, skin fanfare (existing synth).

## 5. Code layout (MM-R30)
- `src/meta/marbleMachine.ts` (pure), `src/meta/save.ts` migration, `src/session/` models `marbleMachine` / `shoot`.
- `src/game/marble/` `marbleSim.ts` (spike), `replayModel.ts` (pure), `marbleLayout.ts` (peg/bumper/slot coordinates, one source for sim and DOM).
- `src/game/flow/marbleView.ts` (pure view model: button state, chips, odds sheet rows), `src/game/dom/screens/marbleScreen.ts`, `dom/styles/marble.css`, thin `scenes/MarbleScene.ts` shim (key `Marble`) via `phaserPort`.
- Entry: Results "Marble machine" button and a Home entry after the first run (GDD staged unlock "marble machine after the first run").
- Assets: `public/marble/` from `docs/design/marble-machine/v1/cut/` (frame-top, backdrop, plunger, push button, lane-v2, sprites chosen by the owner: agy sprite sheet except the cabinet frame, which is Codex's).

## 6. Slices (each ends with tests; device gate before merge of S3)
Every slice ends with a **review gate** (owner 2026-12-11): agy visual QA (screenshots at 540x960 and 540x1200; from S3 on also a capture of the motion), fixes, then the owner looks as an end user, then merge.
1. **S1** MM-R10..R15 + save migration (pure, TDD, public odds table tested against config; 100k-roll distribution test).
2. **S2** (built 2026-12-11, polished after the first owner look) static screen: layers, top row, PUSH states, odds sheet, mascot, navigation; shot resolves with a placeholder landing. Debug-only entry and a debug marble grant.
3. **S3** art step first (launch lane, plunger, clearer small/big coin pockets; mushroom pegs accepted), then replay: lane launch, trajectory replay, bumper hits, sounds, re-measured sim. Motion may borrow from the snake rig. Carry-over fix (owner 2026-12-11): the result / toast pills ("No marbles - play a run") are off-centre since the mascot band pushed them left; re-centre them under the cabinet without overlapping the mascot. **Built 2026-12-11** (plan `docs/superpowers/plans/2026-12-11-marble-s3-replay.md`): the shipped 1019 x 1544 frame keeps its painted lane (the taller `v1/lane-try/` frames are not used, owner); plunger knob + spring from `v1/cut/` in the spring bay; big coin pockets show a coin stack; pills centred with equal side padding; z stack frame 2 < pockets 3 < plunger 4 < push 5, board marble 1 / lane and pocket marble 6; replay = `replayModel.replayAt` per rAF frame, reward shown at landing, one marble in flight, hidden tab pauses and finishes on return, sim failure shows the landing at once; 4 synth cues (`marbleLaunch`, `marblePeg` rate-limited, `marbleBumper`, `marbleWin`). Sim re-measured: 1000 seeds per slot all land (p95 tries 18..30, max 62); `simulateShot` on desktop headless Chrome p50 8 ms / p95 32 ms / max 120 ms per shot (synchronous on tap) - the Redmi 12 gate in S4 decides whether it moves to a Worker.
4. **S4** result reveal (capsule, rarity), auto-fire, Reduce Motion, Redmi 12 FPS gate.
5. **S5** MEC-009 payout: marbles = mangoes eaten in the run × `marblesPerMango` (provisional, DECISIONS 2026-12-11), Results count-up and "Marble machine" button, Home entry after the first run (staged unlock); the debug-only entry is removed.

## 7. Tests
- Pure: `rollShot` odds, pity, rarity, no-skin-left (once decided), save migration, odds sheet sync with config.
- Sim: each slot reachable for N >= 1000 seeds with the final geometry, deterministic frames.
- DOM (happy-dom): PUSH click/hold/disabled, odds sheet open/close, back navigation, no scene.start outside the nav helper (existing navGuard).
- Device: Redmi 12 with the replay running (target p95 frame time not worse than the Results screen baseline).

## 8. Open questions (owner)
1. (Decided 2026-12-11) Duplicate coins Common 25 / Rare 100 / Epic 200; Epic rarity deferred until the first Epic skin (DECISIONS 2026-12-11).
2. WHEEL slot: parking lot.
3. (Decided 2026-12-11, option A) Mystery when every skin of the rolled rarity is owned: duplicate coins, no reroll.

Decided by the owner 2026-12-10: hold-to-fire is kept (MM-R4); the mascot sits beside PUSH and is the skin equipped on the Home screen (MM-R5).
