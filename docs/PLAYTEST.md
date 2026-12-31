# PLAYTEST — evidence log

> Newest entry first. AI: read the latest entry only (AGENTS §2b).

## How to capture
Headless screenshots with `tools/qa/shot.mjs` (an empty browser gets the save of somebody who has played; the step `new:1` leaves it a new player with intro and guide; no dependency; uses the local Chrome, or `CHROME_PATH`). Start `npm run dev`, then run: `node tools/qa/shot.mjs size:360,640 media:light "go:http://localhost:5173/" wait:3500 shot:tmp/qa/home-360.png`. The three standard sizes are 360x640, 390x844 and 412x915. Use `media:dark` for the OS dark-mode check. Keys use DOM names (`ArrowUp`, not `Up`). Steps: `size:W,H[,DPR]`, `media:`, `go:URL`, `wait:MS`, `tap:X,Y`, `swipe:X1,Y1,X2,Y2`, `key:Name`, `shot:FILE`, `eval:JS`; any failed step exits 1. `?debug=1` works on the dev server and in a test build (`npm run build:debug` for the web, `npm run android:sync:debug` for the APK, where no query is needed); `npm run build` holds no debug code.

**Before a new map, obstacle or board drawing goes to the owner** (owner 2026-12-29, after the freeze on L26): start a dev server and run `node tools/qa/frameCheck.mjs --url <server> --levels <levels>`. It plays the levels with the bot, through level-ups and biome changes, and fails when the game works more than 100 ms on one frame, a page error comes up, or a state (hedge crumbles, storm closes, blast ...) was never seen. A still picture does not show a freeze. Nothing heavy next to it; let a hot PC cool down first (compare L1 with the numbers below).

## 2026-12-29 - All 30 levels timed, and the garden as pictures (lead, headless Chrome on the PC)
Bot, snake length 4, canvas 720 x 1560, `frameCheck.mjs`. **Not a phone number.**

- **All 30 levels pass:** no frame with more than 22 ms of work, level-ups and biome changes included; heap after a clean-up 53-57 MB on every level, 102 textures throughout. Final run with the turns of HM-R15, no level needed a second try. The first run of the day could have hidden a freeze behind a retry (found in review); a planted freeze of 1.5 s is now reported. Before the fix of the same day L26 had frames of 5187 ms while the hedge crumbled.
- **Where the time goes, CPU slowed 6 times, ms per frame:**

| | L1 | L10 | L15 | L20 | L25 | L28 | L30 |
|---|---|---|---|---|---|---|---|
| Work of the game, median | 30.4 | 19.3 | 19.0 | 24.8 | 24.1 | 49.3 | 49.9 |
| Hedges, storm, bombs drawn by code | - | - | - | - | - | **24.8** | **24.4** |
| Frame + inner shadow + mask | 6.3 | 4.8 | 4.7 | 4.8 | 4.8 | 4.1 | 4.3 |
| Snake body (render + JS) | 5.7 | 4.3 | 4.2 | 4.2 | 4.0 | 3.8 | 3.6 |
| Mango and orb rigs | 2.8 | 2.5 | 2.5 | 3.4 | 2.7 | 3.7 | 3.8 |
| Snake head rig | 2.4 | 1.9 | 1.9 | 1.8 | 1.9 | 1.6 | 1.9 |
| HUD | 1.0 | 1.4 | 1.4 | 2.2 | 2.0 | 1.4 | 1.4 |

- L1 ran first, on a cold page: read it as an upper value.
- **The garden as pictures (BOARD-ART Task 7), L30, same minute, CPU slowed 2 times on a hot PC:** hedges, storm and bombs 21.2 -> 0.3 ms per frame; work of the game 42.3 -> 17.8 ms (p95 73.3 -> 27.8). In the second run the atlas was blocked (`--code-art`), so the code drawing came back.
- Difficulty, bot that only reacts, 300 runs, share of cleared runs (it does not know ice, so L11-15 are easier for it than for a person): L1-15 100 %; L16-20 78, 63, 52, 25, 17; L21-25 29, 36, 16, 19, 9; L26-30 94, 72, 55, 5, 5.

## 2026-12-28 - Rock and fence as pictures on the Redmi 12 (BOARD-ART-R15, lead, adb + CDP)
Debug app of `feat/board-art-walls`, bot, snake length 4, 32-34 C. Pictures and live rigs switched inside one run, order pictures, rigs, rigs, pictures, 7 s each.

| | live rigs | pictures |
|---|---|---|
| L15 fps | 48.8, 50.5 | **56.7, 58.1** |
| L20 fps | 47.6, 47.8 | **58.9, 58.8** |
| L15 rock and fence, ms per frame (`drawDangers` + drawing) | 8.5, 8.3 | 0.8, 0.9 |
| L20, the same | 9.1, 8.9 | 0.8, 1.1 |
| L15 frames over 33.4 ms | 3 of 342, 6 of 354 | 19 of 397, 34 of 407 |

- **Frame pacing (second L15 run, 5 s each, twice):** 1 / 2 / 3 refreshes of the 90 Hz panel: pictures 55 / 34 / 10 %, rigs 17 / 77 / 4 %. With the pictures hidden it is 55 / 35 / 9 % at 58.8 fps, so they cost next to nothing; the work of a frame is now about 11 ms, right at one refresh (11.1 ms), and falls on either side of it. To get steadier the rest must shrink: snake, frame and mask, mango rig, HUD.
- Making both sheets takes 229-249 ms, once per app start, at the first run. Memory not measured.
- Seen in desktop Chrome: pictures and rigs side by side look the same; warning, crumble, a crash into a rock and the snip wall (staged) are right.

## 2026-12-28 - Board art on the Redmi 12: v0.6 against `feat/board-art` (lead, adb + CDP)
Debug apps: v0.6 = the installed build of `c9f9a7f`, board art = `c166f6c`. Method of the baseline below (bot, snake length 4, one fresh page load per run). Order v0.6, art, art, v0.6; battery 29-31, 32-33, 34, 35 C; thermal status 2 in every run; on the cable.

| | v0.6 | board art |
|---|---|---|
| L15 fps over 8 s | 36.9, 37.7 | **53.7, 55.1** |
| L15 frames over 33 ms | 66 of 296, 59 of 302 | 24 of 430, 16 of 441 |
| L15 p95, ms | 33.5, 33.5 | 33.4, 33.4 |
| L15 ice, ms per frame | 8.5, 8.0 | 0.13, 0.12 |
| L20 fps over 8 s | 46.5, 46.8 | **53.5, 51.8** |
| L20 frames over 33 ms | 23 of 372, 12 of 375 | 7 of 430, 8 of 415 |
| L20 p95, ms | 33.4, 33.3 | 22.4, 22.4 |
| L20 gates, spikes, coconuts, ms per frame | 1.7, 1.6 | 0.32, 0.38 (all board art sprites) |

- **BOARD-ART-R11 holds on L15 and L20.** The owner watched the runs and sees it is much smoother.
- What is left of the map: rock and fence rig batch 4.8-5.1 ms, `drawDangers` 3.2-4.1 ms (rig poses included).
- The "hidden" part of `mapCost.js` does not hide the board art sprites, so it is not compared. CDP screenshots of the app are black; use `adb exec-out screencap`.
- Not measured: PLAY waiting time, biome change, memory, a long snake.
- The phone now holds the board art build; the player's save was put back and compared after a restart: identical.

## 2026-12-28 - Ice as pictures, desktop A/B (lead, headless Chrome, CPU slowed 6 times)
Same build of `feat/board-art`, level 15, canvas 720x1560, `tools/qa/mapCost.js`, one run each; in B the atlas files were blocked, so the code drawing came back (BOARD-ART-R2). **Not a phone number.**

| | A: pictures | B: code drawing |
|---|---|---|
| fps over 8 s | 58.3 | 43.3 |
| Frames over 33 ms | 8 of 467 | 49 of 347 |
| Ice, ms per frame | 0.05 | 7.13 (1370 commands) |
| Rock and fence rig batch, ms | 3.45 | 3.82 |
| JS `drawDangers` (rig poses included), ms | 2.49 | 2.43 |

- What is left of the map is mostly the rock and fence rigs. The slide arrow was seen in the game. Open: the same comparison on the Redmi 12 at one temperature.

## 2026-12-28 — Redmi 12 map baseline before the texture study, `c9f9a7f` (lead, adb + CDP)
Purpose: numbers to compare a "biome map as texture" build with. Debug app, bot that avoids mangoes (snake length 4), battery 45 % on the cable, thermal status 2 in every run, one fresh page load per run, first pass 34-37 C, second in reverse order 37-38 C, third 39 C. 90 Hz panel, canvas 1078x2459 (scale 2). **Do not compare with earlier entries:** other build, other canvas size.

| Level | fps per run (8 s) | Ice layer, ms per frame | Obstacle rig batch, ms | Map drawings hidden, fps | Obstacle rigs hidden too, fps |
|---|---|---|---|---|---|
| L1 | 60.2, 58.5 | - | 1.1-1.2 | 65-66 | - |
| L10 | 55.6, 45.0, 50.5 | - | 5.1-5.5 | 50-54 | 59-60 |
| L13 (10 ice cells) | 38.8, 38.6 | 9.4-10.3 | 2.5-2.8 | 57-61 | 58-61 |
| L15 (10 ice cells) | 37.6, 33.2, 34.1 | 8.0-9.3 | 4.4-5.2 | 51-60 | 57-61 |
| L20 | 46.8, 42.4, 40.8 | - (gates, spikes: 1.8-2.0) | 5.3-5.8 | 38-54 | 59-60 |
| L26 | 59.0, 60.3 | - | 1.5-1.7 | 65-66 | - |

- **Ice is the most expensive drawing of the map** (TI-03, TI-56): 10 cells, 1370 `Graphics` commands, 8-10 ms per frame. Without the map drawings L13 and L15 gain about 18-23 fps.
- **Obstacles come next:** rig batch about 5 ms on L10, L15 and L20, plus 3.4-4.7 ms of JS in `drawDangers` (rig poses included).
- Frame + shadow + mask: together about 1.6-2.1 ms on every level. The snake body: 0.7-0.9 ms to render, at length 4 only.
- The checker floor and the backdrop are cached pictures already: 0.06 ms for the floor (trial run). New art for them does not change the frame rate.
- **Sharpness does not cost frame rate** on L15: scale 1: 39.2, 34.4 fps; 1.5: 34.6, 34.7; 2: 33.5, 34.2. The CPU is the limit.
- **Sharpness costs memory:** "Graphics" in `dumpsys meminfo` after the run: 289-312 MB at scale 1, 513-534 MB at 1.5, 850-892 MB at 2. The cause is not looked at; a bigger map texture adds to it.
- Heat: L15 fell from 37.6 to 33.2 fps between 34 and 38 C on the same build. Compare builds in mirrored order at the same temperature.
- The hidden numbers are a ceiling, not a forecast. L10 and L20 swing by up to 14 fps inside one run. Not measured: mud (no authored map has any), biome change, a long snake, Xiaomi 11T Pro.
- How to: `npm run android:sync:debug`, build and install the APK, `adb forward tcp:9333 localabstract:webview_devtools_remote_<pid>`, then `GAME_HOST=localhost node tools/qa/device.mjs "go:https://localhost/?debug=1&level=15" wait:16000 click:PLAY wait:3500 evalfile:tools/qa/deviceBot.js evalfile:tools/qa/mapCost.js`.
- The player's save was put back and compared after a restart: identical.

## 2026-12-25 — Marble feedback in desktop Chrome, `feat/marble-feedback` (lead, headless 360x780@2; Redmi 12 PENDING)
- Ten marbles with two eggs: running bar under the machine, egg hit and "x2", eggs 1/2 and 2/2, banner +175 / x10 / x2, coins to the counter, dock back, 0 marbles left on the board.

## 2026-12-25 — Render scale and orb pull in desktop Chrome, `feat/run-look` (lead, headless; Redmi 12 PENDING)
- 360x780 at 3 device px per CSS px: canvas 1080x2340. Home, run, orb pull (three moments), skill flash and ring, swipe up, tap on Pause, Game Over card: sharp, in place, taps and swipes land; no console errors in the Home, orb and skill runs.
- **Not measured:** fps on the Redmi 12. Compare `?debug=1&level=15&res=1`, `&res=1.5` and `&res=2` (readout in the board's corner), then levels 1 and 26.

## 2026-12-25 — RUN-LOOK in desktop Chrome, `feat/run-look` (lead, headless; phone check and owner's look PENDING)
- 360x640 and 360x780, levels 1, 7, 11, 16, 21, 26 (all six biomes), skills ready / asleep / running, slow-mo cast by a tap, Reduce Motion on and off: no console errors; loops stop with Reduce Motion. One warning with Reduce Motion, `Cannot pause non-running Scene MetaBg`, from `BootScene` (not touched here).
- Independent visual review of the frames: no overlaps or clipping. Left as they are: padlock for an open but empty slot (as before), swipe trail weak on the mint of biome 3, asleep mango rain dark.
- **Not measured:** fps, frame time of a biome change and GPU memory on the Redmi 12 (no `adb` on this machine).

## 2026-12-24 — Redmi 12 start with the studio picture, `feat/static-splash-env` (lead, screen recording)
One cold start, debug app, phone in dark mode, times from the recording: tap to the first window about 0.2 s, plain start colour about 2.1 s, picture 1.6 s, then the loading screen.
- First build: the picture stayed 2.8 s, because the game only started to load after the hold; it now loads behind the picture.
- First build: a dark brown window for 1.3 s before the picture. `forceDarkAllowed=false` alone did not help; an explicit `windowBackground` did.
- Not checked: other phones, Android below 12, tapping the picture on the phone (tested in code only).

## 2026-12-24 — Redmi 12 full screen check, `fix/android-fullscreen` (lead, adb + CDP)
Before: with auto-rotate on, the game sat in a small frame in the middle of the portrait screen, as tall as the landscape screen; the status bar lay over it. Likely cause, not proven: the canvas kept its landscape size after the phone turned back.
- Pass: opened while the display was set to landscape, set back to portrait, back from the Settings app: always portrait, bars hidden, canvas 392x895 in a 392x894 window (540x1232).
- Pass: Home, Shop, Skins, Skills, Settings, L1, Pause, Results fill the screen; nothing under the cutout. Not checked: Game Over card, egg reveal, D-pad, a phone with navigation buttons, other phones.
- Rotation was set through adb, not by turning the phone. The phone's rotation setting was put back; the player's save was written back.

## 2026-12-24 — Redmi 12 pass 4: ten marbles (MM-R79), `ce83041` (lead, adb + CDP)
Debug app, 16 % battery on the cable, 39-40 C, thermal status 2, two app starts. A script pressed PUSH every 160 ms for 8 s while fewer than 10 marbles ran.
**Gate passed (30 fps): `maxInFlight` stays 10.**

| Run | fps with 10 marbles | p95 frame | Worst frame with 10 | fps of the whole run |
|---|---|---|---|---|
| start 1, run 1 | 51.0 | 33.3 ms | 83.3 ms | 50.1 |
| start 1, run 2 | 51.0 | 33.3 ms | 66.6 ms | 50.5 |
| start 2, run 1 | 51.1 | 33.3 ms | 83.2 ms | 49.0 |

- The open machine at rest: 60 fps. Not counted: one more run per start, stopped by a Mystery egg; its worst frame was 333 and 283 ms (cause not looked at).
- One press (path calculation, roll, save and drawing together): median 7-10 ms, p95 13-30 ms, slowest 88-90 ms per start. The path alone was not measured.
- Not checked: look and sound (owner), heat over a long session, a cool phone.
- The player's save was put back and compared after a restart: identical.

## 2026-12-24 — Redmi 12 pass 3, `refactor/remove-dead-code` (lead, adb + CDP)
Inside the app, bot, 62 % battery, 36-39 C, thermal status 2 in every run. Do not compare with the L1 / L15 numbers of 2026-12-19 (Chrome, other build).
**Did the refactors cost speed? No.** `d14bb2d` (before) against `b5a51ba` (scenes split), installed in the order before, after, after; 8 s per run:

| Level | Before | After |
|---|---|---|
| L15 | 23.5, 22.8 fps | 23.4, 22.5, 23.8, 22.9 fps |
| L1 | 53.8 fps | 52.3, 54.1 fps |

L15 stays far below 60 fps (TI-02, TI-03, TI-04, TI-56). L26: 36.5 fps, one run.
**Function check** of the test build of `eeb83d8` (debug isolation merged): Home, Skins, Shop, Settings, L1, Pause, Game Over, Results, egg reveal of a new skin: right on screen. Tab errors 0. Not tried: L26 on that build, buying a skin, Loadout. The status bar text is dark on the dark page (known, open).
The player's save was put back and compared after a restart: identical.

## 2026-12-24 — Xiaomi 11T Pro function check, `refactor/remove-dead-code` (lead, adb + CDP)
Debug app built from `2cf96d4` (19.2 MB APK), Android 14, L1 and L15. **No frame rates taken:** the phone was at 50 °C with 15 % battery, and the Redmi 12 stays the reference.
- Pass: Home, Skins, Shop, a run at L1 and L15 (rocks, fences, ice), Game Over with the live head, quick restart, Pause, Settings over Pause, Quit, Results. Skills and Settings tabs opened, not looked at. The WebP pictures show everywhere (T29).
- TI-41: Escape on Pause resumes and stays resumed; on Settings it goes back to Pause. TI-57: a thrown test error is still in the log after death, Quit and a restart of the app.
- The player's save and log were put back and compared: identical. Wait some seconds after writing to `localStorage` before stopping the app, else the write is lost.
- How to: DevTools screenshots of the app show neither the canvas nor the right layout, use `adb exec-out screencap -p`. MIUI refuses `adb shell input`; touches go through `tools/qa/device.mjs` (`GAME_HOST=localhost`).
- Still owed on the Redmi 12: T23, T27, T28, loading time with WebP (T29).

## 2026-12-20 — Redmi 12 bottom-nav fps check, `feat/bottom-nav` (lead, adb + CDP)
- Method: production build (`vite build`), `vite preview` on 5181, `adb reverse`, new Chrome tab via `tools/qa/device.mjs`; save seeded (marbleUnlocked, 46 marbles, 1250 coins, reducedMotion false, audio 0); rAF frame deltas, 10 s idle windows; no `?debug=1`.
- **Caveat:** the phone's refresh rate was set to 60 Hz this session (`peak_refresh_rate` 60; panel supports 60/120), so every idle window is vsync-capped at 60.8 fps. The earlier 84-90 fps baselines used a higher mode. The >= 84 fps threshold cannot be shown on this setting; what is shown is a flat 16.5 ms p50 with no frame over 33 ms (headroom to the cap). Re-run with the 90/120 Hz mode on for a strict verdict.
- Idle (fps / p95 / max ms): Home 60.8 / 16.6 / 16.7; Skin 60.7 / 16.6 / 16.7; Shop 60.8 / 16.6 / 16.7; Skill 60.8 / 16.6 / 16.7; Settings 60.8 / 16.6 / 16.7. Zero frames over 33 ms in all five.
- Tab switches (longest frame within 1 s of the tap, 3 rounds each): Skin 16.6 / 16.7 / 16.6; Skill 16.6 / 16.6 / 16.6; Settings 16.7 / 16.6 / 16.6; back to Home (centre) always 16.6-16.7; **Shop 65.9 / 214.2 / 32.9**. Baseline screen-switch frames 100-180 ms. Shop round 2 (214 ms) is slightly above the baseline range; the other tabs add no long frame.
- Shop PUSH (6 s window incl. the shot): 59.3 fps, p95 16.6, max 49.6 ms, 3 frames over 33 ms. No console errors seen.
- NAV-R16: tab-switch part **PASS** except one Shop frame of 214 ms (watch item); idle >= 84 fps **inconclusive** (device at 60 Hz, no drops).

## 2026-12-19 — Redmi 12 device pass 2, `version/v0.5` (lead, adb + CDP)
- Same setup as pass 1. All findings and fix ideas are collected in [TECH-ISSUES.md](TECH-ISSUES.md).
- **MM-R47 on the device** (dev server on 5182, `simulateShot` timed in the page): table path warm p50 5.3 / p95 9.1 / p99 13.9 / max 23.4 ms (n = 200); cold first call 111.8 ms; no-table search p95 80.3 / max 141.6 ms (n = 40). **Pass** (warm p95 ≤ 50, max ≤ 100); the cold call is just over 100 ms.
- **First-launch language:** storage cleared, `Accept-Language: de-DE,de` → save `language: "de"`, loading label "Lädt…". **Pass.** Save restored afterwards.
- **Quit pays 0 (MEC-009-R2):** bot ate 12 mangoes (L3 → L5), Pause > Quit run → Results, marbles 47 → 47. **Pass.**
- **Pause overlay:** 23-24 fps (p50 44.5 ms) while paused: the board keeps rendering under the blur. Music fade not measured (ear check).
- **SKA S2 memory (Characters, 15 skin switches):** renderer PSS 409 → 423 MB; Chrome GPU process GL 1274 → 1339 MB, 1332 MB after 8 s. The GPU process already held 1.27 GB and grew to 1.41 GB after one more reload, while the tab's own Phaser textures sum to ~41 MB (renderer GPU usage in traces 98-179 MB): needs a clean measurement with Chrome restarted. JS heap ~149 MB (coarse).
- **Cold PUSH trace:** two 145 ms frames, no 0.65-0.9 s freeze this time; GPU main thread busy ~60 % of the window (DOM raster + WebGL).
- **Download:** 8.5 MB decoded before Home (96 requests); production build 18.7 MB without source maps.

## 2026-12-19 — Redmi 12 device pass, `version/v0.5` (lead, adb + CDP)
- Method: production build (`npx vite build --sourcemap`) served by `vite preview` over `adb reverse`; Chrome 159 on the Redmi 12 (Android, 90 Hz panel, Mali-G52 MC2, canvas 540x1102, battery 35 °C, battery saver off); drivers committed as `tools/qa/device.mjs` (frames from `requestAnimationFrame`, CPU profiles, traces), `tools/qa/deviceBot.js` (in-page flood-fill bot that avoids food), `tools/qa/profileMap.mjs` (profile -> source files via source maps). One bot run per level, 10-20 s windows.
- **Boot:** intro to Home 14.2 s from a cold reload (8 s intro + import + loading). Importing the 2 MB game chunk blocks the main thread 669 + 181 ms (intro is frozen on purpose, OK). **Loading screen v2: the first ~1.1 s runs at ~9 fps (frames 89-122 ms) while stage 2 decodes, then smooth**; ~4 s on screen. Home entry: frames of 100-178 ms as MetaBg starts. Home idle 90 fps (p95 11.2 ms).
- **In run (frame p50 / p95, fps):** L1 22.3 / 33.4 ms, 41.6 fps (3 rigs); L15 biome 3 55.7 / 66.8 ms, 17.6-18.7 fps (24 rigs; same as the 2026-12-03 baseline 18.4 fps); L26 biome 6 33.4 / 44.6 ms, 26.8 fps (6 rigs). Death card overlay keeps the board rendering (40 fps).
- **CPU (L15 and L1 profiles):** Phaser Graphics tessellation is the top cost: `earcut` + `isEarHashed` 17-20 % of all samples, `batchFillRect` / `batchLine` / `batchFillPath` another ~8-10 %; Rigby2D 10-13 % plus `drawRigBatch` 4-8 %; `(program)` (native / GPU driver) 28-31 %. Per frame the snake layer rebuilds **2956 Graphics commands for a 4-bead snake** and the ground layer 1370 (L15 ice); `introducedAt` / `familyRow` (`src/core/level.ts`) cost ~2 % per frame at L1. The perf task should start with the jelly snake body, then static ground tiles, then rigs.
- **Results v0.5:** entrance one 178 ms frame (screen switch), then 90 fps; gold rays + bar fill hold p95 11.2 ms. **Pass.**
- **Marble machine:** idle 87-90 fps. PUSH with a forced new skin: twice a single 654-880 ms frame right after the tap (mostly native time, not JS); a third forced push had max 89 ms, so it looks like a cold first load (skin art / reveal layers) - needs a follow-up trace. Rare egg idle 72 fps (p95 22 ms). Egg BOOM + reveal entrance: 22 fps for ~3 s (frames 45-245 ms) under the backdrop blur; final reveal idle 57 fps (p95 33 ms). The blur fallback in STATUS (opaque dim while the rig is live) is worth doing.
- **Visual bug:** on Home, Results and the Marble machine the page band below the canvas column is cream (`#FAF9F5`), while the loading screen and the run use dark teal; LOADING-V2 amended D4-P3-R3 to `#083D42`.
- Not covered this pass: Pause fade 600 ms, first-launch language + in-run hint, quit pays 0 marbles, SKA S2 memory gate, MM-R47 sim timing on the device.

## 2026-12-12 — Marble S4b parts B + C: board v2 bench, egg reveal layout (lead)
- Bench `--table` on board v2 (43 pegs + 2 rails), dev build, low free RAM, two runs: 1x p95 1.9-3.5 / max 4-8 ms; 6x p50 5-6.4 / p95 19.4-36.1 / p99 43-54 / max 80-81.5 ms. MM-R47 rule **passes**, but the margin shrank (6x max was 32 ms on the S4 board): watch item for the Redmi 12 gate.
- Egg reveal: card and egg positions sampled every 100 ms through the sequence at 360x640 and 540x960: the card top stays fixed (343 / 578 px) from the first frame, the egg moves only by its wobble, the skin appears in the egg's slot; no scrollbars at 360x640..540x1200; final layout captured (`tmp/qa/s4b/egg3-NEW-360x640.png`, `egg2-DUP-540x960.png`).

## 2026-12-12 — Marble S4b part A: star gate exit (MM-R50, lead)
- Visual: headless Chrome at 540x960, staggered captures 450..850 ms after PUSH: the marble rides the lane on the star's right side and appears in the board left of the star (no reappearance under the star). Full motion check is part of the S4b agy QA.
- Sim: mouth (680, 322), launch 130..165 deg; 1000 seeds per slot all land (max 68 tries), 0 wall contacts in frames 1-3; launch-seed table regenerated. Bench `--table` (dev build, low free RAM): 1x p95 1.2 / max 4.2 ms; 6x p50 4.8 / p95 13.7 / p99 20.2 / max 32.1 ms, cold 71 ms. MM-R47 rule **passes**.

## 2026-12-12 — Marble S4 visual QA (agy black-box + lead re-capture)
- Method: agy (Neon medium) drove the dev build on `feat/marble-s4` with `tools/qa/shot.mjs` at 540x960 / 540x1200 (save edited to force Mystery: `pity` 39; duplicate: every skin owned); motion frames ~100 ms. Lead re-captured the reveal at 360x640, 390x844, 540x960, 540x1200 after the fix and measured it in the page.
- agy result: coin shot (no star sliver, 4-frame sparks, burst, chip count-up, no idle sparks) PASS; new-skin reveal (full-screen frost, wobble with no card, pop, card, PUSH blocked, Equip swaps mascot) PASS; hold auto-fire (one marble at a time, release stops) PASS; Reduce Motion (no flight, card at once) PASS; steep launches clear the arch PASS; 0 console errors. FAIL: duplicate card clipped top and bottom at 540x960.
- Fix + re-check: reveal sizes scale with height; duplicate card (tallest) now has capsule top / card bottom at 90 / 550 (360x640), 124 / 720 (390x844), 33 / 927 (540x960), 113 / 1087 (540x1200); no vertical or horizontal scrollbar. **Pass.** Minor (agy): resizing the window without a reload leaves dark bands (fresh load is fine). Redmi 12 gate pending (no phone).

## 2026-12-11 — Marble S4 sim timing with the launch-seed table (MM-R47, lead, desktop headless)
- Method: same bench with `--table` (`simulateShot(slot, launchSeed(slot, seed))`: one trial per tap), Vite dev build (unbundled modules), headless Chrome 159, 100 seeds x 5 slots per rate, two runs.
- Results (ms, warm, n = 500): 1x p50 0.3 / p95 0.6 / max 1.9-2.7. 4x p50 1.1-1.9 / p95 2.6-5.9 / max 5.9-11.2. 6x p50 2.0-2.3 / p95 4.1-5.8 / p99 5.4-9.0 / max 10-24; cold 13-32.
- Verdict: **rule passes** (6x p95 <= 50, max <= 100) with a wide margin; the synchronous solver stays (no Worker). Redmi 12 gate pending (no phone).

## 2026-12-11 — Marble S4 sim timing under CPU throttling (MM-R47, lead, desktop headless)
- Method: `tools/qa/marble-sim-bench.mjs` against `npx vite` on branch `feat/marble-s4` (launch angle -170..-150), headless Chrome 159, `Emulation.setCPUThrottlingRate`, 100 seeds x 5 slots per rate, one `simulateShot` call timed each; cold = first call of a fresh module instance.
- Results (ms, warm, n = 500): 1x p50 1.0 / p95 4.9 / p99 7.1 / max 16.2, cold 11. 4x p50 5.7 / p95 29.8 / p99 47.8 / max 89.1, cold 18. 6x (three runs) p95 42 / 120 / 43.5, p99 70 / 197 / 65, max 236 / 443 / 191, cold 32 / 452 / 101. Per-slot p95 at 6x (run 1): 14.7 / 44.8 / 48.8 / 49.1 / 26.7. Run-to-run spread at 6x is large (host load).
- Verdict: **rule fails** (6x max > 100 ms in every run): the synchronous search can stall a tap by 0.2-0.4 s on a slow device. The fix is chosen in the entry above (launch-seed table). Redmi 12 gate pending (no phone).

## 2026-12-03 — Lab rigs slice 1 (pickup rigs) Redmi 12 device gate (lead, adb + CDP)
- Method: production builds served over `adb reverse`, Chrome 158 on the Redmi 12 (USB powered, battery saver off, CPU 54.7 °C, no throttling), in-page bot (flood-fill, avoids food so the level stays), frame deltas from `requestAnimationFrame`; Mango Rain: save on the test origin set to Mango Rain + 50 carried energy, bot eats 2 orbs, casts, frames counted while ≥ 4 rain mangoes are on the board.
- **L15 biome 3 full blueprint (24 rock/fence rigs), 60 s:** baseline `version/v0.4` p50 55.6 / p95 55.8 ms, 18.4 fps; slice 1 p50 55.6 / p95 55.8 ms, 19.0 fps, 2 pickup rigs, 0 fallback, no console errors. **Pass.**
- **L16 Mango Rain:** baseline p50 44.4 / p95 44.6 ms, 24.7 fps (max 10 rain mangoes); slice 1 p50 44.5 / p95 44.7 ms, 22.8 fps, avg 7.8 pickup rigs, 0 fallback (max 7 rain mangoes). p95 +0.2 % ≤ 10 %: **pass**; mean fps −8 % noted (p99 55.7 vs 100.2 ms; different bot runs).
- **Task 0 tile probe (throwaway, not merged), L15:** + 15 ice + 20 mud skeletons applied every frame p95 78.0 ms (+40 %), 13.9 fps; same with the pose applied once p95 66.9 ms (+20 %), 15.1 fps → ~0.3 ms/skeleton apply + ~0.3 ms/skeleton draw. Slice 2 (ice + mud) needs a redesign before it can pass; L15 itself runs at ~18 fps today.

## 2026-12-02 — S2 biome blueprints (BP-R1..R14) headless QA record (agy Neon, lead-verified)
- Branch `feat/biome-blueprints`. `tools/qa/shot.mjs` at 360x780 (DPR 2), `?debug=1&level=N`, into `tmp/qa/s2/` (not committed): `L1`..`L6`, `L11`, `L12`, `L13`, transition L5 -> L6 via `debugSkipTo(6)` at +100 / +600 / +2500 ms; full notes in `tmp/qa/s2/report.md`.
- Seen: biome 1 (11x11) only adds cells L1 -> L5 (4 -> 4 -> 9 -> 9 -> 9 rocks); L6 (13x13) starts clean with 9 fence rigs; biome 3 mud (L12) and ice (L13) draw as flat ground tiles and do not count as rigs; no HUD overlap or off-board cells; 50-58 fps headless.
- **Found and fixed:** on the live L5 -> L6 transition, 5 new fences drew as rock rigs on cells that held a biome-1 rock the frame before (`HazardRigLayer.slotFor` reused a pooled rig by cell key, ignoring kind). After the fix, all 9 cells show fence warn art and fence rigs at +100 / +600 / +2500 ms (`fix-L5-to-L6-*.png`, lead looked at +2500 ms).
- Terrain fuzz (`fixedTerrainFuzz`, director-on, per-biome grids) 14/14 in 220 s; escape tests 20/20. Owner device check pending.

## 2026-12-01 — S1 grid per biome (GRID-R1..R8) headless QA record
- Branch `feat/grid-per-biome`. Captured with `tools/qa/shot.mjs` (360x640, DPR 2) into `tmp/qa/s1/` (not committed): `L1.png`, `L6.png`, `L11.png`, `L16.png`, `L21.png`, `L26.png`, transition L5 to L6 `V0.png` (just after), `V100.png`, `V250.png`, `V600.png`, `V3000.png`.
- Seen: grids are 11, 13, 13, 15, 15, 17 cells square and fill the board frame in every shot; snake head is centred on the board; rigs (spikes, cubes, mangoes) scale to the cell size; nothing is drawn outside the frame. L6 mango on the top row sits under the FPS readout only.
- Transition: `V0` was caught mid-zoom (cells between 11 and 13 per row, inside the frame, continuous); by `V100` it is already the 13 grid. The tween is shorter than the screenshot latency, so finer frames were not possible. The HUD "+1" button did not change the level at L5 in headless taps (level stayed 5, cause not investigated), so `debugSkipTo(6)` via the session handle was used.
- FPS readout headless: 57-59 fps with 5-19 rigs. **Device (Redmi 12): owner played the merged build (new HUD + grid per biome) on 2026-12-01 and approved; no FPS numbers recorded** (`?debug=1&level=1` and `&level=26`).
- Open issues: in-flight coconut roll at the L25 to L26 grow starts or stops one cell inside the edge (cosmetic; director goes off in S2); effects alive during a resize change size mid-life; a second grid change in the middle of the tween would jump (theoretical).
## 2026-12-01 — Device FPS profile, Redmi 12 (Helio G88) before/after RigBatch (lead + owner)
- Method: owner plays `?debug=1&level=6` over Wi-Fi; lead records a CDP CPU profile + trace over `adb forward tcp:9333 localabstract:chrome_devtools_remote` (WebGL 1, canvas 540x1102, DPR 2.75). JS heap flat at 61-65 MB (no leak); GPU ~20% busy; the main thread is the bottleneck.
- Before (`feat/hud-topbar-skillrow` 7e56ef7): FPS 79 -> 18 as rigs grew; ~15 rigs gave 20-25 fps. CPU: rig cost ~35% (Phaser `setAttribPointers` 18.9%, 88% from the per-Extern pipeline rebind; Rigby2D pose ~13%), `Graphics` re-tessellation ~25% (snake layer 2956 commands/frame, mango 441, HUD tiles 100-300 each), GC 3%, game logic ~1%.
- After (`perf/rig-batch`, PERF-RIG-R1..R4): 16 rigs 45 fps; 22-25 rigs 32-40 fps. `setAttribPointers` left the top 25. Now `Graphics`/earcut is ~37% and the next target.

## 2026-11-30 — HUD-TOP / HUD-SKILL headless QA record (lead; owner device check pending)
- Branch `feat/hud-topbar-skillrow`. Captured with `tools/qa/shot.mjs` into `tmp/qa/hud-top/` at 360x640 and 360x780 (DPR 2), `?debug=1&level=10|11`, Enter to start, debug `+1` for a level-up.
- Seen and OK: top row Pause | `LV n` cap + mango progress (`0/7` on a dark scrim) | fixed Score; challenge level gold cap with star; level-up "full" frame then `↑ Level 11!` gold message in the bar; skill row above the board with locked sockets, NEW tag + gold rim on a new slot, hollow cost chip at 0 energy, centre `⚡ 0` chip; board 340 px at both sizes, group shifted down 70 px at 780; empty bottom area with the steer hint only.
- Open issues (minor, for owner eye-check): the first-input finger glyph swings into the "Swipe to steer!" text (pre-existing `hintPlacement` gap vs swing); the score digit is left-aligned in the fixed 84 px pill; the cost chip hangs below the tile and touches the board frame; an unaffordable skill icon on the 48 px tile is small and dim; at 780 the top bar sits 70 px lower (HUD-SKILL-R8 choice).
- Not captured / not verified headless: double-tap firing a skill (needs a save with skills + energy; unit-tested in tests/game/doubleTap.test.ts and hud.test.ts), taps on D-pad keys / Pause not counting as double-taps, biome-change and checkpoint bar messages, L30 MAX, D-pad ON layout, browser console errors (shot.mjs has no console hook). The snake dies within ~1 s in these runs, so later bar messages were not reached.

## 2026-11-22 — P4a skins (MEC-011) headless QA record (owner eye-check pending)
- Branch `feat/p4a-skins`. Full suite: 1897 passed (20 skipped, 12 todo), typecheck clean.
- Captured with `tools/qa/shot.mjs` into `tmp/qa/p4a/`:
  - Art previews (`?debug=1&artPreview=1&skin=<id>`): `art-ginger.png`, `art-pup.png`, `art-tuxedo.png`.
  - Home & run with equipped Capy: `home-360.png`, `home-capy.png`, `home-capy-360.png`, `run-capy-360.png` (Home Characters button left of Settings, Capy hero tube + head, brown body + outline on board).
  - Characters screen (`360x640`, `360x780`, `540`): `chars-360-1-entry.png` through `chars-360-5-ginger-buy.png`, `chars-360x780-entry.png`, `chars-540-entry.png`, `chars-540-capy.png`. Matches `docs/design/mockups/d3/png/CharactersA.png`: no cut-off, no overlap, action button in lower 45%, token states + selection ring + debug `+500` flow verified.
  - Rare skin effects (`?debug=1&level=3`, 360x640): `fx-capy-1.png`..`fx-capy-3.png` show fading green leaf trail behind the moving Capy tail; `fx-snake-1.png` shows 0 particles (`live: 0`); debug run log checked with 0 `error` records.
- Not captured headless: eat sparkle burst mid-frame (unit-tested in `tests/game/skinFxModel.test.ts` and wired on `'ate'` in `GameScene.ts`), buy celebration animation frames, reduced-motion fade, storm biome (L28) with all 5 skins, device 60 fps feel.
- **Owner eye-check: PENDING** — three new heads (`ginger`, `pup`, `tuxedo`) at board size on a 5" phone (`?debug=1&artPreview=1`), stage idle bob and buy celebration feel, Rare effect amounts (eat sparkle + leaf trail), body/outline colours on every biome, provisional strings (`characters.*`, `skin.*`, `rarity.*`, `home.characters`).

## 2026-11-18 - MEC-019 terrain A/B bot report (20 seeds, cloud)
- Base `version/v0.3` at 7961cd9. Cloud host (4 cores, 15 GB). Two 20-seed runs of `npm run bot:report`, split by level range (`VITE_BOT_FROM` / `VITE_BOT_TO`, 4 parallel runs each, about 45 min): with terrain (default) and without terrain (`VITE_BOT_NO_TERRAIN=1`, new harness-only switch in `tools/bot/report.test.ts`: the bot uses `loadBalance()` instead of `loadGameBalance()`, so `withTerrain` is skipped; `src/` and `config/balance.json` unchanged).
- **MEC-019-R14: pass.** Terrain deaths 0 of 146 deaths in all 12 templates (the bot treats terrain as walls; the owner playtest stays the real check).
- **Terrain is not the cause of the low late-game clears.** Clears L21-30: 84 / 200 with terrain, 90 / 200 without. Per level (with / without): L20 8/8, L21 11/10, L22 13/10, L23 10/11, L24 10/13, L25 5/8, L26 9/8, L27 11/6, L28 4/11, L29 7/6, L30 4/7. No level has 0 clears in either run. The 20-seed spread per level is about +-3 clears, so only L28 (4 vs 11) stands out; recheck L28 if the owner playtest also finds it hard.
- Both runs are below the P2c record (L21-25 50%, L26-30 36%): with terrain L21-25 49%, L26-30 35%; without 52% / 38%. So the 2026-11-16 5-seed drop was noise.
- Death causes (with terrain): biome 4 coconut 22 of 27 (81%; 100% without terrain), biome 5 chicken 33%, coconut 22%, bomb 20%; biome 6 coconut 28%, fence 25%, cat 20%. WARN lines (both runs): biome 3 fence 100%, biome 4 coconut > 40%; biome 2 fence 50% (terrain run only). The coconut line is the open P2 tuning item (STATUS owner batch); it does not come from terrain.
- Board size: not measured (each split run covers fewer than both L25 and L30).
- Full fuzz matrix (`npm run test:fuzz`): NOT finished. Only `rock` per-family fuzz completed (pass, 1437 s); the run was lost in a container restart. Still open.

## 2026-11-16 - MEC-019 terrain bot report (5 seeds; 20-seed run pending)
- Branch `feat/fixed-terrain`. Fuzz mode (`vitest run --mode fuzz tests/core/fixedTerrainFuzz.test.ts`): 14 tests pass in 6m28s (13 levels x 3 seeds: no mango, orb, rock, fence or maze cell ever shares a cell with a solid terrain cell).
- Picture board: `node tools/terrain/board.mjs` writes `docs/design/terrain/board.html`; headless capture to `tmp/qa/terrain/board.png` checked, grids render (12 templates x 4 variants in the file; the first 9 seen in the 1200x2400 capture).
- The 20-seed `npm run bot:report` did not finish on this host (low memory, then stopped by the lead while it competed with a second run). Reduced run by the lead: `VITE_BOT_SEEDS=5 npx vitest run --mode bot tools/bot/report.test.ts --reporter=verbose --configLoader native --pool threads --maxWorkers 1`, L1-30, 150 runs, 1281 s; raw output `tmp/qa/terrain/bot-report-5seeds.txt`.
- **MEC-019-R14 (terrain): pass on 5 seeds.** Terrain deaths per template: 0 of 0 / 0 / 0 / 1 / 0 / 0 / 0 / 5 / 5 / 10 / 9 / 11 deaths for b1s1..b6s2, so `terrain` is 0% of deaths in every biome. The bot never dies on fixed terrain (it treats terrain as walls); real players will, so the owner playtest is the real check.
- Deaths per biome: biome 2 self 1; biome 4 coconut 5 of 5 (100%); biome 5 chicken 5, coconut 4, cat 3, fence 1, bomb 1, wall 1; biome 6 coconut 8 (40%), fence 4, bomb 2, cat 2, chicken 2, self 2. Timeouts: L5 1, L7 2.
- WARN lines: `WARN L25 cleared by 0 seeds`, `WARN L27 cleared by 0 seeds`, `WARN L30 cleared by 0 seeds`, `WARN biome 4: coconut 100% of deaths (> 40%)` (the coconut line existed before MEC-019). Board size: L25 median reachable 259 (90%), L30 239 (83%); clear rate L21-25 0.40, L26-30 0.20, escalate=false.
- **Open:** the late-game clear rates are lower than the P2c 20-seed record (L21-25 50%, L26-30 36%, no zero-clear challenge level). With 5 seeds this may be noise, or fixed terrain makes biomes 5-6 harder for the bot (less free space next to coconuts and NPCs). Needs the 20-seed run on a free machine and a run without terrain to compare before any tuning.
- Branch `feat/u6-loadout-settings`. Captured with `tools/qa/shot.mjs` into `tmp/qa/u6/` at 360x640 and 360x780: Home, Loadout (slot 1 ring, slot 2 ring after a tap, locked card, chips at 780), Settings full screen (640, 780, one toggle), Pause, Settings overlay from Pause, HUD with skill icons, Results. Loadout route: seed `localStorage['mango-snake.save']` with `{version:3,data:{bestLevel:12,...}}`, reload, tap "Pick 2 skills" on Home (Loadout shows only once a skill is unlocked).
- Matches `Loadout-360` / `Settings-360`: panels, skill-skin slots, ring, cost and pick chips, bar toggles, caption under the panel. HUD icons not clipped at stroke 2.6. Not captured: mid-slide toggle frame, one-slot / no-skill Loadout, all-picked, 540-wide sizes, console errors, d3 texture key count (no game handle; run `Object.keys(game.textures.list).filter(k => k.startsWith('d3/')).length` in the owner device pass).
- Findings: Pause shows the checkpoint chip twice (in the card and behind it, from U5, open).
- **Owner eye-check: PENDING** toggle knob slide feel; ring look and 2 px lift; locked card (alpha 0.85, no cost chip); overlay background (opaque rays hide the paused board); icon stroke 2.6 consistency.

## 2026-11-12 — U5 overlays + Results screenshot record (lead, headless)
- Branch `feat/u5-overlays-results`. Captured with `tools/qa/shot.mjs` into `tmp/qa/u5/` (`t4-*` Results, `t5-*` Pause with/without chip and in-run, `t6-*` Countdown L1/checkpoint, `t7-*` banners, level-up, biome, checkpoint, next, `t8-*` Death with motion on/off, `t9-*` Results at 360x640 and 540x1170 from `?debug=1&level=8/9`). Results at 540x1170 keeps the panel top-aligned, buttons in the lower 45%.
- Not captured: Results with checkpoint + energy rows and Results won (the debug "+1"/"Key" taps did not reach L10 in the headless run, so only the next-checkpoint row was seen), incoming warning card, two skill pills, mint checkpoint card, two-line death, reduced-motion death, most states at 540x1170. Console errors were not read (no console hook in `shot.mjs`).
- Owner eye-check: pause glyph size (asked bigger); incoming warning card in the top strip (asked); Results button press feel and layout vs the board; Death ribbon readability; countdown digit position (about 14 board px lower than the board); chipless pause (unit-tested only); the uncaptured states above.

## 2026-11-12 — D3 U5 Task 1 Results button check (lead, headless)
- U5 Task 1: first-run Results buttons visible (headless Chrome 360x640, empty storage, ~13 s after the wall death) and tappable (Play again started run 2, Home returned to Home), the 2026-11-11 Motion lazy-alpha fix holds. Same with an existing save (second death). Screenshots in `tmp/qa/u5/`. No `window` game handle exists, so alpha/visible were judged from pixels and taps. Real-browser 60 fps pass left to the owner.

## 2026-11-12 — D3 U4b board art screenshot record (lead, headless)
- Branch `feat/ui-d3-u4b-board-art`. Full suite 1737 pass (7 skipped, 12 todo), typecheck clean.
- Captured with `tools/qa/shot.mjs` into `tmp/qa/u4b/`: `?debug=1&level=3/8/13/18/23/28` (one per biome) at 360x640. Seen: frame colour, drop and inner top shadow, two-tone checker without grid, D3 snake (outline dark in biomes 1-5, light in 6), mango 1 cell wide with halo after the fix wave, HUD mango icon full fruit. Matches `Biomes.png` / `Game-360.png`.
- Not captured: hazard families (levels open in the "Warming up" ramp, hazards not yet on the board in the first seconds), rocks and warn tiles in play, head over a hazard (B4 decided by geometry: head reaches 0.3 cell into the next cell). D3-R2 contrast of every outline is unit-tested across biomes.
- Owner eye-check: hazards in each biome (fences, hedges now dark-outlined, mud, ice, coconuts, NPCs, gates, spikes, bombs, shrink ring), mango size and arc, snake stripe on tight turns. Hazard fills keep their D2 colours (moved into tokens); a D3 fill palette would be a follow-up. Debug-only: Home "Export log" overlaps the checkpoint chip.

## 2026-11-12 — D3 U4a in-run HUD layout screenshot record (lead, headless)
- Branch `feat/ui-d3-u4a-hud-layout`. Full suite 1734 pass (7 skipped, 12 todo), typecheck clean.
- Captured with `tools/qa/shot.mjs` into `tmp/qa/u4a/`: in-run at 360x640, 390x844, 412x915 (D-pad off, locked slots, steer hint); `?debug=1&level=3` (checkpoint chip "Warming up 5", debug buttons in the bottom corners after the review fix); Pause, Settings from Pause, D-pad toggled on mid-run (R4: bottom group re-placed at once, nothing cut off at 640). Layout matches `Game-360`, `Game-390`, `GameLocked-360`; spare height on tall screens splits around the bottom group.
- Not captured: unlocked skill buttons (purple/orange faces, rim gauge, cost badge; skills unlock by progression, not `?level`), short `L10` chip in D-pad mode (hidden during the wait prompt), cast burst. Covered by unit tests. Board art is still D2 (U4b). Mango icon in the quota row looks smaller and paler than the board (check in U4b).
- Owner eye-check: skill button press feel, locked-slot shake + nope, D-pad toggle mid-run, low energy now shown by the bolt pulse only (bar no longer turns red).

## 2026-11-11 — D3 U3 Boot + Home screenshot record (lead, headless)
- Branch `feat/ui-d3-u3-boot-home`. Full suite 1727 pass (7 skipped, 12 todo), typecheck clean.
- Captured with `tools/qa/shot.mjs` into `tmp/qa/u3/`: Home fresh save at 360x640 and 390x844, Home during the PLAY sweep (sweep-c: band masked to the face), Home mid-entrance. Matches `Home-360`/`Home-390` boards (logo, hero, PLAY, hint chip with flag); no overlap or cut-off.
- Not captured: Boot (loads in < 700 ms headless; first frame now the D3 blue), Home with checkpoint/best/loadout (covered by homeRects unit tests at 640..800). Owner eye-check: PLAY sweep feel, Home with a checkpoint save, Boot on a slow load.

## 2026-11-10 — D3 U2 viewport browser pass (agy, headless; lead reviewed)
- Branch `feat/ui-d3-u2-viewport`. agy captured Home, in-run, Pause, Settings (from Pause), Results (after Quit run) at 360x640, 390x844, 412x915 DPR 1 into `tmp/qa/u2/` (report `tmp/qa/u2/REPORT.md`).
- Canvas buffer measured: 540x960, 540x1169, 540x1199; canvas fills the full window height at 390x844 and 412x915 (no bands). 15/15 PASS for no cut-off and no overlap; 0 console errors.
- Lead spot-checked run-390x844 and home-412x915: agree. Old layouts leave empty space below the board on tall screens (expected, rebuilt in U3..U6). Results first-run buttons missing in headless (known, U5).
- agy needed 2 sessions (first hit the 15 min print timeout after 11 images).

## 2026-11-10 — D3 U1 skin kit screenshot record (lead, headless)
- Branch `feat/ui-d3-u1-skin-kit`. Tests: full suite 1694 pass (7 skipped, 12 todo), typecheck clean (`--maxWorkers 1`).
- Captured with `tools/qa/shot.mjs` (DPR 1) into `tmp/qa/u1/`: Home, in-run (countdown), Pause, Settings (from Pause), Results (after Quit run) at 360x640, 390x844 and 412x915.
- Seen: widget faces are D3 skins (Play pill, Pause card, Resume/Settings/Quit pills, stat chips, toggles); layout is the old one as expected. Results first-run shows no buttons in headless (known, check in U5); canvas FIT letterbox visible on tall sizes (D3-R7, known). Console errors and touch pressed face/ring not checked in a real browser yet: owner eye-check.

## 2026-11-05 — P2 exit check (lead; owner playtest pending)
- Tests: full suite 1158 pass (~25 s), typecheck clean. Fairness per family + full-table L30 fuzz test pass.
- Fuzz: reduced matrix (10 seeds x 60 s, every family solo + full) 22/22 pass after fix 5d96b3e (shrink no longer starts on a ring cell reserved by another family; found by fuzz I5 in full mode). Shrink rate at L30 after fix ~1.3/min (was 1.45). Full default matrix (200 x 120 s) NOT run: stopped for host RAM (owner choice); run overnight.
- Bot report L1-30: reused the P2c tuning entry below (balance.json unchanged since). Every level cleared by >= 6/20 seeds; board size no escalation.
- agy browser QA (phone 390x844 + desktop 1280x800, `?debug=1&level=N`, attempt 3 after two low-RAM kills): 9/10 PASS (L27 shrink lifecycle, mango displacement, shrink start exclusion, shield vs closed edge, level up with closed ring, L30 2 min big-event exclusivity, reduced motion, viewports, 0 console errors/warnings, L7 mud, L13 ice, L16-23 families). FAIL item 1: challenge banner missing on run start (Hud listener attached after `newRun`) -> fixed in 2f955a0; star marker PASS. Re-check of the banner folded into the owner playtest.
- Open for owner playtest (40% gate via `deathCauseReport`, debug runs excluded): biome 4 coconut is 100% of bot deaths; biome 5 chicken 39.6%.

## 2026-11-05 — P2c tuning (bot report L1-30, 20 seeds, 180 s per run)
- Method: `npm run bot:report` equivalent, split into 6 parallel biome bands (`VITE_BOT_FROM/TO`, 1 worker each, Windows Vitest flags) because one serial run takes about 82 min; per-biome tables are identical to a serial run (bot is seed-deterministic). A first serial run (L1-30 x 20 seeds, 82 min) printed nothing: Vitest hides console output of passing tests, so `bot:report` now passes `--reporter=verbose`. No deviation in seeds or levels.
- **Baseline (round 0):** clears per level L1-30 all >= 6/20 (no level cleared by 0 seeds). Warnings: biome 3 fence 67% (2 of 3 deaths), biome 4 coconut 94% (29 of 31 deaths). Biome 5 chicken 40% (19/48 = 39.6%, not above 40%). First-level clears per biome: 19, 19, 16, 14, 10, 8 (non-increasing).
- **Round 1 (config only):** `fence` 2 -> 1 in rows L11, L12, L13-14; `coconut` 2 -> 1 in rows L16, L17, L18-19. Challenge rows and biomes 5-6 untouched (their results are bit-identical to round 0).
- **Result after round 1** (clear/death/timeout out of 20):

| Biome | Levels | Clears per level | Deaths by cause |
|---|---|---|---|
| 1 | L1-5 | 19, 20, 20, 19, 20 | none |
| 2 | L6-10 | 19, 18, 18, 17, 17 | none |
| 3 | L11-15 | 17, 20, 20, 19, 20 | fence 1 of 1 death (noise) |
| 4 | L16-20 | 18, 18, 18, 16, 8 | coconut 22 of 22 |
| 5 | L21-25 | 10, 10, 11, 13, 8 | chicken 40%, coconut 21%, cat 21%, fence 8%, bomb 8%, wall 2% |
| 6 | L26-30 | 8, 6, 8, 6, 8 | coconut 27%, cat 22%, chicken 20%, fence 14%, bomb 9%, maze 3%, rock 2%, wall 3% |

- **WARNs left (2):** (a) biome 3: fence 100% of 1 death (statistical noise: 1 death in 100 runs; weight is already 1 in every non-challenge row of L11-14). (b) biome 4: coconut 100% of 22 deaths. Coconut is the only family that kills the bot in biome 4, so lowering other weights cannot move the share; coconut is at the weight-1 floor in L16-19, and 12 of the 22 deaths are on the L20 challenge level (coconut weight 4, MEC-003 section 12 weights kept: L20 is cleared 8/20, not 0). Experiment, not shipped: L20 coconut 4 -> 2 raised L20 clears 8 -> 15 of 20 but coconut still caused 100% of its deaths. Owner options: lower the L20 coconut weight and/or tune coconut family parameters (`coconut.maxActive`, `warnMs`, `cellMs`).
- Monotonic difficulty check: first-level clears per biome 19, 19, 17, 18, 10, 8. Biome 4 (18) is above biome 3 (17) by one seed after the coconut tuning (within noise at 20 seeds); not corrected.
- Timeouts (no clear, no death in 180 s) are 0-3 per level in L1-11 (bot is cautious on early levels, not a content issue).
- **Board size (P2 design section 17, MEC-004-R20):** L25 median reachable free cells 274 of 289 (95%), L30 255.5 of 289 (88%), both far above 40%. Clear rate L21-25 = 50/100 = 50%, L26-30 = 36/100 = 36% (>= half of 50%). Verdict: **no escalation**, board stays 17 x 17 (P2-D8).
- Tests after tuning: full suite 1149 pass, typecheck clean (golden pins in `tests/core/balance.test.ts`, `director.test.ts`, `hazards/coconut.test.ts` updated for the changed rows).


## 2026-11-05 — P2b exit check
- `npm test`: 1112 pass / 6 skip / 12 todo (1 worker); `npm run typecheck`: clean.
- Fuzz (reduced, 20 seeds x 60 s, 1 worker): PASS, 1108 tests, about 39 min.
- `npm run bot:report` L16-25 (5 seeds, `VITE_BOT_FROM=16 VITE_BOT_TO=25`): every level cleared by at least 1 seed (L25 1/5, L22 2/5). Deaths: biome 4: coconut 2 (67%), fence 1. Biome 5: coconut 5 (45%), chicken 3, cat 2, bomb 1. WARN coconut > 40% in biomes 4 and 5. Triage: the samples are small and the greedy bot does not dodge telegraphed lanes well. Retune coconut (interval/weight/cellMs) in P2c Task 6, using the tuning loop and a larger bot sample, before the owner playtest.
- Browser QA: not run (host RAM). Carried to the P2c/P2 exit QA together with P2a L7/L13.

## 2026-11-05 - P2a exit check (pending lead runs)
- Build: branch `feat/p2a-ground-tiles` (mud from L7, ice from L13; MEC-004 framework).
- `npm test`: 938 pass / 6 skip / 12 todo (~76 s, 1 worker) · `npm run typecheck`: clean · fuzz mode (reduced, `VITE_FUZZ_SEEDS=30 VITE_FUZZ_MS=60000`, 1 worker): all family fuzz pass; legacy MEC-004 fuzz 12/12 pass (its 60 s timeout lifted in fuzz mode). Full 200 x 120 s family matrix not run (host RAM); run it overnight when the host allows.
- `npm run bot:report` (L1-15, 5 seeds): every level cleared by >= 1 seed: yes. 0 bot deaths; timeouts are greedy-bot slowness (L8 1/5 clears, L4-5 and L10-11 3/5), not unfair deaths.
- WARN lines: none.
- Browser QA (desktop and phone), L7 and L13: NOT RUN. The agy run was killed by host low RAM; the owner chose to merge without it (2026-11-05). Carried to the P2b QA pass.
- Death context spot check: covered by unit tests only (MEC-003-R19); browser check carried to the P2b QA pass.

## 2026-11-04 — P1 exit gate verdict: PASS (lead)
- Basis (owner decision 2026-11-04: gate = 2 testers, and "agy QA pass => gate pass"):
  - Owner desktop log: 13 runs, max L9, deaths wall 11 / self 2. The 4 wall deaths at exactly 1260 ms were no-input runs (9 steps x 140 ms from spawn), not a bug; the owner kept the start rule. `run_end.turns` is now logged to tell idle from lost input.
  - Owner phone log: 3 runs, max L2, deaths wall 1 / rock 1; 1 run quit without `run_end`.
  - Owner feedback fixed: WASD lag (native keydown), level-up flow B (no freeze, obstacles stay, slowdown tiers MEC-003-R22).
  - agy black-box browser QA of flow B, desktop 1280x800 + phone 390x844: 11/11 PASS. Item 5 (L16) was checked through the debug state because checkpoints stop at L12. Report kept outside git (.superpowers/qa/qa-levelup-b.md).
- Not met / carried to P2: the original 5-tester protocol and replay >= 3 metric were waived by the owner; session-length targets (GDD §4) are still open. Re-check with the P2 exit playtest (P2c Task 8).
- Verdict: P1 gate PASS. version/v0.1 merged into dev; P2 starts on version/v0.2.

## 2026-11-04 — P1 playtest protocol (pending owner)
- Build: branch `chore/p1-playtest` (P1 Task 10). `npm run build` + `npx vite preview --host` on LAN (or a static host); testers open the game with `?debug=1`.
- Session: 5 testers, fresh save each (clear site data first), up to 15 min of unprompted play; the observer only notes comments, never prompts.
- Data: on Home tap **Export log** (copies the run log JSON; if the clipboard fails a selectable text box shows it). Paste each JSON into a collapsed block below. In the browser console (page opened with `?debug=1`) run `__summarize('<json>')` and fill the table.
- Gate (P1 design §1 item 3): ≥ 3 of 5 testers replay ≥ 3 times unprompted, measured as first-session `runsPerSession[0] ≥ 4` (session gap = `log.sessionGapMs`); runs with ≥ 1 `skill_used` ≥ 50 % over all testers. Also record checkpoint-start fairness comments (GDD §6.4) and every cause > 40 % (P2 input). Verdict: pass / iterate P1.
- Manual items of P1 design §10.7 still open from the Task 9 entry below (scene walk, phone run, no console errors) are checked in the same sessions.

| Tester | Runs | From Results / Home | Levels reached | Causes (share) | Skill-run share | Checkpoint starts | runsPerSession | Replay ≥ 3 (first session ≥ 4 runs) |
|---|---|---|---|---|---|---|---|---|
| T1 | | | | | | | | |
| T2 | | | | | | | | |
| T3 | | | | | | | | |
| T4 | | | | | | | | |
| T5 | | | | | | | | |

- Totals: testers passing replay: _ / 5 · skill-run share over all testers: _ % · causes > 40 %: _
- Checkpoint fairness comments: _
- Observer comments: _
- Verdict: _ (pass / iterate P1)

<details><summary>Exported logs (T1–T5)</summary>

_pending_

</details>

## 2026-11-04 — P1 scenes manual check (pending)
- Build: branch `feat/p1-scenes` (P1 Task 9). Automated tests, typecheck and build pass; the browser walk below is **pending** (independent tester, then owner phone).

| Check (P1 design §10.7, MEC §8) | Desktop | Phone | Notes |
|---|---|---|---|
| Fresh save → Home "Play" → no Loadout → L1 run (countdown 1.5 s) | pass | | MEC-007-R1, MEC-008-R4; opens Home, Play skips Loadout and starts L1 countdown (1.5 s) |
| Reach L3 → `tip.skillUnlocked.slot` + `unlock` jingle; slot button appears | pass | | MEC-007 §8; reveals slot button and displays "Slow-mo unlocked! Tap left to use it" tip |
| Die → Results (cause, level, cleared, score, best/New best!, carry) → Play again starts at once, same level | pass | | MEC-007-R2; summary shows cause, level, cleared, score, best; Play again restarts run at once at same level |
| Home → Loadout opens, confirm in one tap (Go!, Enter, Space); Back/Esc does not save | pass | | MEC-007-R9; Loadout opens from Home; Back/Esc discards edits; Go! saves selection and begins run |
| Pause → Quit → Results cause "Quit" | pass | | MEC-003-R20; Pause overlay Quit ends run with cause "Quit" and navigates to Results |
| `J`/`Q` and `K`/`E` cast; ignored during countdown and pause; auto-repeat ignored | pass | | MEC-007-R14/R15; J/Q and K/E cast skills; auto-repeat suppressed; input blocked in countdown/pause |
| Reject feedback: shake + `nope` + reason text; empty slot silent | pass | | MEC-006 §8; shake + nope + "Need 40 energy" tip on cost failure; empty slot reject is silent |
| Orbs blink at ≤ 2 s; rain mangoes droplet; snip wall stripe; rubble; shield ring; slow-mo tint; biome tint | pass | | MEC-006 / MEC-003 §8; biome tints, slow-mo overlay, shield ring, rubble, snip wall, orb blink verified |
| Level-up banner (level, fresh start, biome, new family); checkpoint banner + first tip; ramp hint; next-checkpoint hint | pass | | MEC-003 / MEC-008 §8; level-up banner, checkpoint banner ("Next run starts at L4!"), first-unlock tip, ramp/checkpoint hints |
| No console errors | pass | | Phaser banner and seed console.info only; 0 console errors |

## 2026-11-05 — P0 parity: Phaser build vs prototype
- Build: commit `23dd42e`, Phaser 3.90.0, TypeScript 7.0.2. Automated: `npm test` 369 tests in 10.3 s (target < 10 s, slightly over); `npm run test:fuzz` PASS (27.4 s); typecheck and build exit 0.
- Devices: desktop headless Chrome 156 / Windows 11, 1280×800 (independent tester agy, light, dark, reduced motion); phone: owner run 2026-11-04 — **pass** (owner: plays OK, UI matches the original prototype HTML; reported as a whole, not per row).
- Saves: old prototype saves (best score `mango-snake-hard2-best`, sound `mango-snake-sound`) are **not** carried over (design §8). New key `mango-snake.save`.

| Check (design §7.4) | Desktop | Phone | Notes |
|---|---|---|---|
| Start / pause / resume / countdown flow | pass | | Space/P/Esc pause; resume runs countdown |
| Turning feel, buffered double turns, no reverse | pass | | |
| Eating, growth, golden mango | pass | | golden rule also covered by core tests |
| Rot ring and rotten rock | pass | | |
| Level bar and banners at levels 3, 5, 7 | not reached | | no level skip in build; covered by core + QA tests |
| Rocks: appear, warn, land, avoid snake, crumble | pass | | |
| Fences: same | not reached | | unlock L3; covered by core + QA + fuzz |
| Hedge mazes: same | not reached | | unlock L7; covered by core + QA + fuzz |
| Rising ground: same, waits for the snake | not reached | | unlock L5; covered by core + QA + fuzz |
| Death causes and texts (all 7 + board full if reached) | pass | | edge death seen live; all 7 strings match prototype (QA-T8) |
| Best score kept after reload | pass | | |
| Sound toggle kept after reload | pass | | |
| Reduced motion; dark scheme | pass | | |
| No console errors | pass | | Phaser banner + seed `console.info` only |

- Differences found: HUD/overlays drawn as Phaser objects (intentional, design D3/§7.1); 1 ms fixed-step timing (accepted, design §4); new save envelope (intentional, design §8). Bugs: none.
- Verdict: P0 exit criteria (design §1) **met** (desktop + owner phone run); open: a visual check of levels 3–7 hazards (no level-skip hook; consider a dev-only start-level option in P1, which adds `startLevel` anyway).

## 2026-11-07 P3b-3 visual QA (Playwright, cloud)

- Screens checked at 540x960 and 360x640: Boot (fonts held, logo pending), Home (first-run, normal, 2 checkpoints), Loadout (1 slot, 2 slots, locked cards), Settings (all on / Light, all off / Dark), Results (normal, newBest, checkpoint, firstRun, won). Screenshots: `sdd/p3b-3/qa/` in the session scratchpad (not committed).
- Flow walked with real input: Boot, Home, Settings, Home, Loadout, Go, death, Results, Play again, Home. No console errors.
- Acceptable differences from the mockups: P4 marbles row and machine hidden; extra Home stepper; energy-saved card in the marbles slot; middle block shrink never below 0.85.
- Open visual follow-ups: Settings knob shadow, theme tile selection ring, EATEN stat icon, Results title 34 vs mockup 40, Boot logo position.

## 2026-11-07 - P3 UI review (agy, Playwright, independent)
- 2026-11-10: UIFIX wave 1 (R1..R5) and wave 2 (R6..R11) done; pending agy re-run after wave 3. Browser checks of waves 1-2 not run yet.
- Setup: agy with a strict brief (no docs read, evidence per finding, severity S1-S4, anchored 1-10 scores), dev server on version/v0.3 (7bdb66a), 360x640 + 540x960. Full report and screenshots kept outside the repo (lead scratchpad).
- Scores: layout 6.5, color 5.0, feedback 6.5, gameplay 6.5, UI consistency 7.0; overall 6.3. Findings: 2 S1, 13 S2, 10 S3, 4 S4. No console errors.
- Lead-verified by screenshot: COL-01 dark-theme HUD title unreadable; JUI-01 reject toast over the board; LAY-04 limited to the debug widget row.
- LAY-03 (Next checkpoint at L10): not reproducible. A normal run reaching L10 unlocks checkpoint 4 and the hint moves to L15 (tests/session/nextCheckpoint.test.ts, tests/game/hud.test.ts, UIFIX-R15). Likely seen in a ?debug=1 run, which writes no progress (MEC-003-R21). Re-check with a normal run in the agy re-review.
- Lead disputes: GAM-01 (new-hazard banners exist), GAM-03 (3 buffered turns is a GDD rule), LAY-03 likely a debug-run artifact (to re-check).
- Owner 2026-11-07: phases 1, 2, 3, 5 accepted as mostly right; fixes in docs/specs/features/2026-11-07-p3-ui-review-fixes-design.md. Phase 4 waits for the owner playtest log.


## 2026-11-10 - MOT-2 menu flow eye-check (PENDING, browser not run by the implementing agent)
Run `npm run dev`, light mode, console open. Record pass/fail per item; failures go to a follow-up.
- Slide directions: Home to Loadout and Settings from the right, back from the left, run end (Results) from below; Boot to Home and run start fade only. Scene change feels <= 360 ms, no wrong-colour flash, no empty board during the quit fade.
- Home: entrance order (gear, logo, hero, stepper, Play, chips, hint) with a visible 50 ms stagger; stepper tap pops only the start-at chip; capy breath calm; Play pulse starts ~1.2 s after the entrance, stops on tap, resumes after ~4 s.
- Loadout with a long list (later cards share the cap), pick and resize re-render instantly; Settings entrance, toggles and theme rebuild with no re-entrance, knob slide still correct; Settings overlay from Pause shows only the veil fade, Escape and double tap close once.
- Results (normal, new best, checkpoint unlocked, first run): sequence <= ~1.5 s, score ends on the exact number, best star pulses twice and is visible, tap anywhere skips to rest, Home and Play again work from frame 0.
- Reduced motion: single fade, no idle, count-up jumps. `?debug=1&level=N`, `?debug=1&artPreview=1`, `?debug=1&motion=off` (all at rest at once). 60 fps on a phone.

## 2026-11-12 - U4c steer feedback / finger hint / value changes (headless, owner eye-check PENDING)
Screenshots `tmp/qa/u4c/` (headless Chrome, 360x640 and 412x915, touch emulation). Suite 1763 pass, typecheck clean.
- Finger hint: loops left of "Swipe to steer!" on the waiting screen, no overlap with skill buttons or energy bar (wait-360-*). 412x915: layout fine, finger caught in the loop gap.
- Trail: visible mid-drag on all biomes viewed (mid-L*.png); faint on the pale L11/L16 grounds. One capture shows a straight diagonal line for a vertical swipe: likely the synthetic touch jumping in one move (two points), to confirm on a device.
- Not captured headless: chevron (160 ms life), D-pad mode (finger hidden), level-up flash, skill-ready gloss sweep, reduced motion.
- Owner eye-check list: trail feel and contrast on biomes 3/4, chevron size and readability, finger loop speed (`motion.d3.hintLoopMs`), skill-ready sweep, mango bar flash at level-up, bar leading edge, reduced motion (no trail/sweep, static finger).
