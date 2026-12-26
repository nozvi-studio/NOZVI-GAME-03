# Experiment log: resource loading on the Redmi 12 and the Xiaomi 11T Pro

One entry per trial, including failed ones. Only measured facts; anything not proven is marked **not proven**.
Setup: Redmi 12, Chrome 159, production build, files over USB unless "4G" (9 Mbps, 85 ms emulated), HTTP cache off, new player (marble art blocked) unless "marble", intro tapped 1.5 s after it appears. Runs are interleaved so heat affects every variant alike. Values: median (min-max) ms.
"live" = the animated Home layer is really shown (`d4-live-bg` on `#ui-root` and the hero rig ready). "frozen" = sum of the part of each frame gap above 50 ms.
Switches: `?x=a,b`, code on the local branch `spike/resource-loading` (never merge).

| Switch | Idea from | What it does |
|---|---|---|
| early | agy + lead | `modulepreload` of the game chunk when the intro starts |
| home | lead | Boot also loads Home's live background, logo rig and hero rig |
| one | agy | finish (cache + GPU upload) one image per frame |
| budget | lead | finish images for up to 6 ms per frame |
| decode | agy | `img.decode()` before the upload |
| bitmap | agy | `createImageBitmap` (premultiplied) instead of an image element; SVG falls back to decode |
| once | lead | Rigby2D reuses the texture Phaser uploaded instead of uploading the page again |
| trim | lead | skip 17 SVG textures that only the debug ArtPreview scene uses |
| lean | lead | in-run assets load after Home is live, not in the loading screen |
| marble | lead | marble art waits until 2 s after Home is live |
| gate | lead (principle from the React research) | PLAY and the HUD wait for the run load already in flight instead of loading again; texture work then runs at full speed |

## T0 - Where the time goes (2026-12-22, trace + upload recorder, no change)
Tools: `bootTrace.mjs` (1 run per window), `uploads.mjs` (2 runs, same picture).
- Real load window (1369 ms while tracing): main thread busy 1292 ms. Largest named cost: Phaser `_processTexture` (GPU upload) 368 ms; image decode 129 ms. `(program)`, browser work without a function name: 364 ms.
- Uploads: 80 / 81 during the real load, 327 / 325 ms in total. 59 are SVG icons and heads (118 / 115 ms). 18 more when Home opens (296 / 320 ms).
- Every rig page is uploaded twice: by Phaser and by Rigby2D's own `createTexture` (seen in the code and in the call stacks: mango, snake, logo).
- 17 SVG textures (15 large heads, 2 bodies; 52.8 of 117.5 ms) are read only by `ArtPreviewScene`.
- Tap to loading screen (3148 ms while tracing): 495 ms waiting on the GPU process (`WaitForGetOffset`), 135 ms module evaluation; 1495 ms is `(program)` and is **not explained** yet.

## T1 - First matrix, discarded (invalid)
The `home` variants reported Home ready, but the screenshot showed the static fallback. Cause: with every asset already loaded, `MetaBgScene` becomes ready inside `scene.start()`, so its ready event fires before the Home screen is active; `setMetaBg` then returns false and nothing asks again. Fixed in the spike (check `metaBgReady` after `start`) and the "live" mark now reads the DOM class. **The final implementation must handle this, with a test.**

## T2 - Does measuring slow the page down? (2 runs each, values shown as the two runs)
Real load fps with DevTools network on:  6.7 (6.2-6.7) , off:  7.1 (6.7-7.1) . No meaningful difference, so the slow frames are the game's, not the tool's.

## T3 - Loading and upload variants (3 runs each)
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 3 | 2752 (2657-2760) | 2772 (1900-2893) | 6.5 (6-6.8) | 1202 (1168.8-1346.6) | 5119 (4048-5382) | 21 (12-22) | 1466 (1254-1537) | 245.2 (244.8-267) | 9416 (8054-9505) | 4261 (3490-4382) |
| early+home+budget+once | 3 | 2571 (2551-2699) | 3577 (2927-3796) | 10.7 (9.6-12) | 617 (553.1-742.1) | 5469 (4716-5563) | 18 (13-21) | 546 (524-547) | 211.4 (211.4-222.6) | 8564 (7813-8809) | 3829 (3281-4035) |
| home+budget+bitmap+once | 3 | 2727 (2626-3032) | 3741 (3251-4099) | 8.5 (8.3-8.6) | 731 (618.4-748.8) | 5667 (5221-5980) | 22 (21-26) | 547 (509-554) | 222.7 (211.6-222.8) | 8847 (8495-9521) | 3992 (3798-4382) |
| home+budget+once | 3 | 2718 (2664-2806) | 3698 (3580-3949) | 10.3 (9.8-10.7) | 611.1 (583.8-697.5) | 5470 (5430-5734) | 19 (18-21) | 542 (537-543) | 211.5 (211.5-222.6) | 8813 (8636-8995) | 3942 (3724-4005) |
| home+budget | 3 | 2585 (2547-2980) | 3249 (3203-3528) | 11.1 (10.8-11.3) | 609.9 (597.6-631.5) | 5102 (4989-5388) | 16 (13-17) | 627 (601-640) | 243.1 (209.6-243.2) | 8536 (8314-8609) | 3666 (3492-3808) |
| home+one+decode | 3 | 2842 (2836-2853) | 4698 (4119-4881) | 16 (15.7-18.2) | 759.5 (620.8-792.9) | 5829 (5285-6029) | 19 (17-22) | 612 (599-633) | 209.4 (208.9-211.4) | 9270 (8754-9494) | 3759 (3675-4227) |
| home+one | 3 | 2856 (2845-2866) | 3607 (3596-4136) | 20.7 (18.4-20.8) | 608.9 (573.7-646.8) | 4839 (4812-5326) | 13 (12-19) | 627 (626-632) | 208.7 (186.1-209.8) | 8316 (8304-8809) | 3492 (3423-3750) |
| home | 3 | 2705 (2472-2843) | 2977 (2963-3719) | 7.5 (7-7.6) | 1146 (1135.3-1168.6) | 4971 (4968-5769) | 18 (18-24) | 635 (615-649) | 209 (187.5-220.8) | 8446 (8058-9123) | 3860 (3574-4283) |
runs with errors: 0 

Reading:
- `home`: loading exit to live Home falls from 1466 to about 540-635 ms in every variant that has it (ranges do not overlap).
- `one` (agy) gives the best frame rate during the real load, 20.7 against 6.5 fps; `budget` (lead) gives 11.1. Worst freeze in loading: 1202 -> about 610 ms with either.
- `one` + `decode` and `budget` + `bitmap` (agy) are **not** better than the same variant without them: 16.0 against 20.7 fps, and 8.5 against 10.3 fps.
- `once`: exit to live falls from 627 (601-640) to 542 (537-543) between `home+budget` and `home+budget+once`; confirmed in T4. No clear effect on the loading screen itself.
- `early` shows no clear gain over USB when the intro is skipped at 1.5 s (2571 against 2718 ms, ranges overlap). 4G is in the next trial.
- Total time is not clearly better in any variant: `tap->live` ranges overlap with the base (8054-9505).

## T4 - Combinations (3 runs each)
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 3 | 2840 (2640-2845) | 2282 (2082-2446) | 6.3 (6.1-6.5) | 1105.9 (1090.8-1235.6) | 4472 (4267-4611) | 16 (14-17) | 1322 (1309-1384) | 256 (255.9-256) | 8496 (8434-8760) | 3748 (3715-3981) |
| early+home+one+once+trim+lean+marble | 3 | 1744 (1715-1956) | 1303 (1195-1520) | 20.8 (18.3-22.9) | 188.2 (176.9-198.8) | 3325 (3211-3512) | 3 (2-3) | 433 (430-436) | 122.6 (122.4-133.5) | 5502 (5362-5898) | 1579 (1467-1873) |
| home+one+trim+lean+once | 3 | 2222 (1985-2251) | 1375 (1269-1558) | 19.9 (17.9-22.3) | 186.6 (164-188.1) | 3389 (3274-3567) | 4 (3-7) | 526 (508-533) | 200.2 (133.4-211.5) | 6033 (5900-6322) | 1846 (1707-2036) |
| home+one+trim+lean | 3 | 2026 (1989-2057) | 1362 (1357-1793) | 20 (16.5-20.7) | 233.8 (221.2-264.7) | 3378 (3368-3772) | 4 (3-7) | 634 (629-638) | 209.5 (208.5-222.5) | 6063 (6001-6427) | 1867 (1795-2125) |
| home+one+trim+once | 3 | 2307 (2222-2573) | 3188 (2891-3741) | 18.9 (16.6-20.7) | 413.5 (401.1-454.1) | 4644 (4352-5220) | 12 (9-15) | 539 (533-545) | 221 (178-233.7) | 7496 (7113-8326) | 2730 (2431-3340) |
| home+one+trim | 3 | 2584 (2358-3058) | 2946 (2913-4036) | 19.1 (15.5-20.7) | 515.1 (457.3-658.6) | 4436 (4384-5443) | 10 (9-19) | 625 (625-631) | 198.7 (198.6-209.7) | 7651 (7367-9126) | 2922 (2612-3945) |
| home+one | 3 | 2664 (2643-2675) | 4027 (3807-4110) | 18.8 (18.3-19.7) | 638.2 (607-680.6) | 5199 (5003-5303) | 14 (12-16) | 625 (620-642) | 220.9 (219.9-265.1) | 8494 (8292-8588) | 3450 (3385-3639) |

Reading (pairs that differ by one switch):
- `lean` is the largest step: `home+one+trim` to `home+one+trim+lean`, tap to live 7651 (7367-9126) -> 6063 (6001-6427).
- `trim`: 8494 (8292-8588) -> 7651 (7367-9126); the ranges overlap, so the size of the gain is **not proven** (one slow run). The upload work saved is measured in T0.
- `once`: exit to live 634 (629-638) -> 526 (508-533), and 625 (625-631) -> 539 (533-545). About 0.1 s, ranges do not overlap.
- `early` (last pair also has `marble`, which does nothing here because the art is blocked): tap to loading 2222 (1985-2251) -> 1744 (1715-1956).
- All together against the base: tap to live 8496 -> 5502, worst loading freeze 1106 -> 188 ms. The 2.5 s minimum was active in every run.
- The real load still runs at about 20 fps; its length falls from about 2.3 s to 1.3 s.

## T5 - 4G with the marble machine unlocked (3 runs each)
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| all4g | 3 | 2390 (2218-2413) | 2608 (2479-2999) | 11.7 (9.8-12.2) | 199.3 (196.5-222.3) | 4555 (4429-5062) | 12 (12-19) | 443 (434-444) | 155.7 (155.7-167) | 7389 (7276-7723) | 2855 (2758-3112) |
| base4g | 3 | 3716 (3634-4451) | 3293 (3168-3403) | 6.3 (6.3-6.7) | 1046.4 (1021.1-1269.2) | 5347 (5329-5660) | 26 (25-29) | 10526 (10387-11981) | 556.6 (556.6-600.9) | 20637 (19368-21026) | 12044 (11185-12722) |

Tap to live 20637 -> 7389. Home opens to live 10526 -> 443.

## T6 - PLAY about 9 s after Home is live (3 runs each)
| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | Home idle fps |
|---|---|---|---|---|
| base | 1392 (1216-1524) | 21.7 (19.2-23.5) | 400.6 (400.6-523.1) | 84.1 (77.1-84.5) |
| all | 1221 (1181-1268) | 24 (22.9-24.2) | 378.3 (367.2-400.9) | 81.9 (80.1-88.3) |

No regression; the ranges overlap, so no gain is claimed. Starting a run is still slow in both.

## T7 - PLAY tapped as soon as Home is live (3 runs each)
| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | console errors per run |
|---|---|---|---|---|---|
| base | 1294 (1253-1413) | 22.7 (19.5-23.3) | 400.6 (400.6-422.9) | 9682 (9121-9801) | 0 |
| all (no gate) | **5059 (4639-5705)** | 7.8 (7.5-11.4) | 489.6 (422.9-601) | 11309 (10199-11548) | 36 |
| all + gate | 1552 (1550-1561) | 18.3 (13.5-18.8) | 500.7 (489.8-500.8) | 8336 (8222-8691) | 0 |

- Background loading without sharing the in-flight load is **worse than today**: every run asset is loaded twice ("Texture key already in use").
- `gate` fixes that. PLAY itself is still about 0.26 s slower than the base, but the player reaches the run 1.3 s earlier overall.
- Cost of `gate` as built: the run load starts the moment Home is live, and Home suffers: exit to live 806 (610-836) against 438 (432-446), worst Home gap 401 against 134 ms. The final design should start it a little later, or at once when PLAY is tapped. **Not tested yet.**
- First `gate` build was wrong: HUD icons were missing (HudScene is created in parallel and did not wait). Seen in the screenshot, fixed, then measured.

## T8 - WebP instead of PNG, 4G, marble unlocked, all switches (3 runs each)
Every PNG re-encoded as WebP q90 (alpha 100) under the same file name: 14.85 -> 3.06 MB in total, 3.04 -> 1.67 MB until Home.
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| png4g | 3 | 2416 (2298-2963) | 2578 (2342-3366) | 11.1 (9.1-12.5) | 208.9 (186.7-286.8) | 4557 (4315-5323) | 15 (12-23) | 446 (437-469) | 144.7 (144.6-178) | 7989 (7177-8058) | 3359 (2646-3553) |
| webp4g | 3 | 2041 (1997-2739) | 1761 (1700-1898) | 15.8 (15.2-16.8) | 200.3 (199.2-218.5) | 3759 (3672-3891) | 7 (5-9) | 448 (431-473) | 166.9 (166.7-167.1) | 6363 (6117-6971) | 2124 (1921-2774) |

Real load 2578 (2342-3366) -> 1761 (1700-1898). Tap to live 7989 (7177-8058) -> 6363 (6117-6971). No difference seen in one side-by-side Home screenshot; **art quality has not been reviewed** (other skins, marble, board).

## T9 - Texture uploads until Home is live (1 run each)
| variant | uploads | main-thread ms | RGBA MB uploaded | of which Rigby2D second copies |
|---|---|---|---|---|
| base | 202 | 864 | 62.1 | 7 uploads, 12.7 MB |
| all | 142 | 406 | 28.3 | 0 |

Part of the drop is work moved to after Home (`lean`), not removed. 81-87 of the uploads are the "Loading N%" text redrawn while the bar moves (31-38 ms). GPU memory of the process was not measured.

## T10 - A fast phone: Xiaomi 11T Pro (3 runs each)
Snapdragon 888 (SM8350), 11.5 GB RAM, Android 14, Chrome 159, display set to 60 Hz, files over USB, new player. Its battery is worn (owner) and reports a fixed 15 % / 50.0 C, so those values are ignored. Board sensor 38.3 C before the runs; the per-run temperature check failed (Git Bash rewrote the `/sys` path), so heat during the runs is **unknown**.

PLAY about 9 s after Home is live:
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| all+gate | 3 | 571 (549-626) | 577 (560-619) | 50.6 (45.5-53.7) | 65.8 (49.5-65.9) | 2568 (2565-2620) | 0 (0-0) | 503 (439-511) | 131.8 (82.4-131.9) | 3620 (3575-3757) | 246 (244-310) |
| base | 3 | 659 (658-802) | 502 (288-615) | 20.2 (20.2-27.2) | 230.7 (181.6-280.2) | 2776 (2588-2870) | 2 (1-2) | 664 (587-674) | 99 (82.5-115.4) | 4203 (3833-4242) | 507 (377-540) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| base | 455 (445-464) | 59.3 (58.9-59.5) | 82.5 (82.4-82.6) | 13553 (12970-13591) | 60.7 (60.7-60.7) |
| all+gate | 450 (437-476) | 58.9 (57.5-59.5) | 98.8 (82.5-99) | 12852 (12838-12921) | 60.7 (60.7-60.7) |

PLAY as soon as Home is live:
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| all+gate | 3 | 602 (581-733) | 579 (530-598) | 52 (44.4-53.7) | 66 (49.5-98.9) | 2565 (2535-2598) | 0 (0-0) | 436 (423-442) | 82.4 (82.4-99) | 3609 (3552-3754) | 261 (196-392) |
| base | 3 | 797 (765-851) | 490 (452-523) | 21.1 (18.9-21.6) | 280.3 (280.2-329.6) | 2732 (2731-2764) | 1 (1-2) | 668 (646-713) | 115.3 (98.9-115.4) | 4228 (4165-4274) | 557 (525-607) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| base | 466 (433-553) | 59.2 (57.8-59.3) | 98.9 (82.4-148.4) | 4814 (4766-4859) | - |
| all+gate | 491 (485-493) | 58.4 (58.1-58.4) | 98.9 (98.6-115.4) | 4401 (4302-4528) | - |

- The changes do not slow a fast phone down: tap to live 4203 (3833-4242) -> 3620 (3575-3757) and 4228 -> 3609; worst loading freeze 231 -> 66 ms.
- Finishing one image per frame does not lengthen the load here in a way the player can see: real load 502 -> 577 ms, inside the 2.5 s minimum.
- Without the 2.5 s minimum the loading screen would be up for about half a second on this phone. The owner's minimum is what makes it visible.
- PLAY is the same within the ranges (455 / 450 ms; 466 / 491 ms).
- The in-run frame rate problem is specific to the slow phone: 59 fps here against 22 fps on the Redmi 12.

## T11 - Inside the Android app (Capacitor WebView), Xiaomi 11T Pro (3 runs each)
Debug APK, 31.8 MB, files inside the app, no network. Board sensor 40.4-43.1 C before each run. "marble" = the marble art is loaded.

| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| all+gate | 3 | 668 (480-1073) | 579 (544-635) | 48.2 (47.9-55.2) | 65.9 (49.5-66) | 2578 (2536-2617) | 0 (0-0) | 431 (430-437) | 49.5 (49.4-49.5) | 3676 (3447-4127) | 278 (114-607) |
| base | 3 | 815 (723-832) | 390 (379-702) | 19.2 (15.7-21.2) | 296.4 (247.2-313.1) | 2678 (2673-2975) | 1 (1-2) | 616 (606-906) | 131.8 (98.9-164.8) | 4126 (4002-4696) | 509 (492-768) |
| marble-all+gate | 3 | 588 (559-635) | 601 (521-603) | 50.8 (50.8-53.5) | 66 (66-66.1) | 2595 (2522-2612) | 0 (0-0) | 453 (429-597) | 66 (49.5-181.2) | 3683 (3510-3797) | 228 (163-506) |
| marble-base | 3 | 905 (721-1731) | 423 (388-573) | 17.9 (10.9-20.8) | 346 (280.1-576.7) | 2718 (2690-2966) | 1 (1-1) | 676 (649-717) | 115.3 (82.5-115.3) | 4299 (4060-5414) | 688 (442-1443) |

PLAY about 9 s after Home is live:
| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| base | 407 (402-552) | 59.3 (39.8-59.5) | 98.7 (82.5-197.6) | 13025 (12853-13521) | 60.7 (60.3-60.7) |
| all+gate | 373 (368-382) | 59.8 (59.5-59.8) | 66 (65.7-82.4) | 12408 (12103-12850) | 60.7 (60.7-60.7) |

PLAY as soon as Home is live:
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| all+gate | 3 | 591 (525-600) | 539 (521-540) | 52 (50.6-53.5) | 65.9 (65.8-66) | 2540 (2524-2548) | 0 (0-0) | 450 (426-454) | 65.9 (65.9-82.4) | 3574 (3503-3581) | 196 (195-229) |
| base | 3 | 902 (572-1705) | 446 (430-465) | 18.3 (14-22.1) | 345.8 (164.9-428.4) | 2756 (2725-2867) | 1 (1-2) | 682 (569-1042) | 131.9 (98.9-164.8) | 4700 (3866-5254) | 802 (376-1330) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| base | 663 (399-716) | 47.2 (42.9-59.5) | 247.2 (82.4-263.7) | 5602 (4350-6100) | - |
| all+gate | 465 (444-509) | 57.5 (57-57.8) | 131.8 (131.7-164.9) | 4202 (4195-4286) | - |

- The app is not faster than Chrome on the same phone (base, tap to live: 4126 (4002-4696) in the app, 4203 (3833-4242) in Chrome): the work is on the CPU and GPU, not in the download.
- All switches: tap to live 4126 -> 3676 (ranges overlap) and 4700 (3866-5254) -> 3574 (3503-3581); worst loading freeze 296 -> 66 ms and 346 -> 66 ms.
- Home and a run looked right in real screenshots. DevTools screenshots of a run are blank in the WebView; use `adb exec-out screencap`.
- Seen: the Android status and navigation bars are dark grey next to the green game. To fix with the APK work.
- Installing over USB is refused on this phone without a SIM ("Install via USB" cannot be turned on); a download page on the phone works.

## T12 - Repeated work and memory while changing screens (app, 11T Pro, 1 run each)
`soak.mjs`: each round is Home, Skins, Skills, Settings, Home, PLAY, pause, quit, Results, Home. Requests = XHR (the Phaser loader); audio (`fetch`) and DOM images are not counted. Default skin; changing skins and opening the marble machine are **not covered**.

Base, 15 rounds:
| after round | JS heap MB | DOM nodes | listeners | textures | textures MB | requests | uploads | upload ms | of which images | images MB | app PSS MB | graphics MB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| start | 15.9 | 1162 | 285 | 91 | 47 | 44 | 284 | 305 | 96 | 59.6 | 247 | 129 |
| 1 | 17.8 | 1276 | 290 | 98 | 48.1 | 0 | 75 | 19 | 1 | 4.0 | 264 | 146 |
| 2 | 17.9 | 1275 | 290 | 98 | 48.1 | 0 | 59 | 1 | 0 | 0.0 | 263 | 150 |
| 3 | 18.4 | 1276 | 290 | 98 | 48.1 | 0 | 60 | 2 | 0 | 0.0 | 266 | 154 |
| 4 | 18.3 | 1276 | 290 | 98 | 48.1 | 0 | 60 | 2 | 0 | 0.0 | 270 | 157 |
| 5 | 18.7 | 1276 | 290 | 98 | 48.1 | 0 | 59 | 2 | 0 | 0.0 | 276 | 162 |
| 6 | 18.7 | 1276 | 290 | 98 | 48.1 | 0 | 59 | 3 | 0 | 0.0 | 281 | 167 |
| 7 | 18.5 | 1275 | 290 | 98 | 48.1 | 0 | 60 | 2 | 0 | 0.0 | 271 | 157 |
| 8 | 18.9 | 1275 | 290 | 98 | 48.1 | 0 | 59 | 2 | 0 | 0.0 | 272 | 158 |
| 9 | 19.1 | 1277 | 290 | 98 | 48.1 | 0 | 59 | 2 | 0 | 0.0 | 277 | 163 |
| 10 | 19.4 | 1276 | 290 | 98 | 48.1 | 0 | 59 | 2 | 0 | 0.0 | 281 | 167 |
| 11 | 19.4 | 1275 | 290 | 98 | 48.1 | 0 | 59 | 2 | 0 | 0.0 | 272 | 159 |
| 12 | 19.8 | 1276 | 290 | 98 | 48.1 | 0 | 60 | 1 | 0 | 0.0 | 272 | 158 |
| 13 | 19.5 | 1275 | 290 | 98 | 48.1 | 0 | 59 | 3 | 0 | 0.0 | 277 | 164 |
| 14 | 19.6 | 1275 | 290 | 98 | 48.1 | 0 | 60 | 1 | 0 | 0.0 | 270 | 156 |
| 15 | 19.6 | 1275 | 290 | 98 | 48.1 | 0 | 59 | 3 | 0 | 0.0 | 268 | 158 |

Base, 5 rounds:
| after round | JS heap MB | DOM nodes | listeners | textures | textures MB | requests | uploads | upload ms | of which images | images MB | app PSS MB | graphics MB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| start | 15.8 | 2067 | 285 | 91 | 47 | 44 | 284 | 308 | 96 | 59.6 | 257 | 129 |
| 1 | 17.2 | 1275 | 290 | 98 | 48.1 | 0 | 74 | 18 | 1 | 4.0 | 266 | 147 |
| 2 | 17.8 | 1275 | 290 | 98 | 48.1 | 0 | 59 | 2 | 0 | 0.0 | 264 | 151 |
| 3 | 18.1 | 1275 | 290 | 98 | 48.1 | 0 | 59 | 2 | 0 | 0.0 | 271 | 157 |
| 4 | 18.6 | 1276 | 290 | 98 | 48.1 | 0 | 59 | 2 | 0 | 0.0 | 279 | 164 |
| 5 | 18.5 | 1275 | 290 | 98 | 48.1 | 0 | 59 | 2 | 0 | 0.0 | 282 | 167 |

All switches + gate, 5 rounds:
| after round | JS heap MB | DOM nodes | listeners | textures | textures MB | requests | uploads | upload ms | of which images | images MB | app PSS MB | graphics MB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| start | 15.5 | 717 | 252 | 74 | 42.5 | 44 | 260 | 246 | 72 | 42.4 | 214 | 106 |
| 1 | 17.4 | 831 | 257 | 81 | 43.6 | 0 | 72 | 5 | 0 | 0.0 | 231 | 117 |
| 2 | 17.8 | 831 | 257 | 81 | 43.6 | 0 | 59 | 2 | 0 | 0.0 | 233 | 124 |
| 3 | 17.9 | 831 | 257 | 81 | 43.6 | 0 | 59 | 2 | 0 | 0.0 | 238 | 129 |
| 4 | 18 | 833 | 257 | 81 | 43.6 | 0 | 59 | 2 | 0 | 0.0 | 240 | 130 |
| 5 | 18.7 | 832 | 257 | 81 | 43.6 | 0 | 60 | 1 | 0 | 0.0 | 240 | 132 |

- No game file is requested again after start-up and, from round 2, no image is uploaded again. What repeats is 59-60 small text uploads per round, 1-3 ms.
- Graphics memory moves between 156 and 167 MB from round 5 to 15 and falls back by itself: no leak seen on this route.
- JS heap goes from 17.9 (round 2) to 19.6 MB (round 15). Small; whether it keeps growing is **not proven**.
- With all switches: 42.4 instead of 59.6 MB of images uploaded at start-up; after 5 rounds graphics 132 instead of 167 MB, app PSS 240 instead of 282 MB.

## T13 - Inside the Android app, Redmi 12 (3 runs each)
Same APK as T11, files inside the app. Battery 37-38 C, thermal status 2 before every run. One warm-up run was discarded.

PLAY about 9 s after Home is live:
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| all+gate | 3 | 1434 (1417-1489) | 862 (820-907) | 31.7 (30.3-32.9) | 132.7 (121.6-133.5) | 2914 (2884-2925) | 1 (1-2) | 722 (697-763) | 300.5 (278.3-356.1) | 5100 (5023-5122) | 1463 (1348-1508) |
| base | 3 | 2059 (2022-2090) | 1086 (969-1131) | 7.6 (7.5-8.1) | 835.6 (788.8-856.9) | 3393 (3291-3422) | 6 (6-6) | 1032 (1012-1033) | 189.1 (166.9-200.6) | 6476 (6383-6495) | 2101 (2026-2133) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| base | 838 (789-980) | 38.1 (35.5-38.5) | 278.2 (267.1-389.6) | 15973 (15901-16009) | 88.7 (88-89.1) |
| all+gate | 743 (727-1137) | 38.8 (31.5-39.6) | 244.7 (222.7-300.5) | 14568 (14261-14944) | 87.9 (87.7-89.3) |

PLAY as soon as Home is live:
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| all+gate | 3 | 1459 (1439-1464) | 809 (741-814) | 34 (33.3-36.4) | 133.5 (132.6-133.7) | 2861 (2797-2878) | 1 (1-1) | 818 (814-864) | 400.7 (400.7-456.6) | 5135 (5070-5189) | 1458 (1442-1460) |
| base | 3 | 2081 (2037-2168) | 1051 (1005-1059) | 7.8 (7.2-7.9) | 879.1 (844-932.1) | 3338 (3334-3350) | 6 (5-6) | 1015 (1009-1045) | 189.2 (155.8-200.2) | 6446 (6384-6547) | 2169 (2155-2263) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| base | 818 (800-838) | 37.8 (36.5-38.5) | 267.2 (244.8-278.2) | 7547 (7455-7620) | - |
| all+gate | 939 (938-960) | 34.1 (33.7-34.3) | 322.7 (311.8-333.9) | 6426 (6363-6464) | - |

- Better: tap to live 6476 (6383-6495) -> 5100 (5023-5122); longest freeze in the loading screen 836 -> 133 ms; frame rate while loading 7.6 -> 31.7 fps.
- **Worse:** the longest freeze when Home opens, 189 (167-201) -> 301 (278-356) ms, and 401 ms when PLAY is tapped at once. PLAY at once: 818 (800-838) -> 939 (938-960) ms. Both come with `gate`, which starts the run load the moment Home is live (as in T7). ASSET-R9 has to solve this.
- On this phone the app is faster than Chrome was (base: 6476 against 8496 ms in T4, PLAY 838 against 1392 ms in T6). The runs were made at different times and the cause was **not investigated**; on the 11T Pro there was no such difference (T11).

## T14 - Real code, step 2 (Boot + Home), Xiaomi 11T Pro, 2026-12-23 (3 runs each)
Commit d265560, not the trial switches. `run` still loads inside the loading screen (it moves out in step 3). Board sensor 33.9-35.5 C before each run.

Chrome, old and new build interleaved, intro tapped after 3 s:
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 3 | 846 (789-1130) | 448 (340-501) | 26 (21.8-26.8) | 181.3 (181.2-263.6) | 2698 (2612-2789) | 1 (1-1) | 626 (625-643) | 98.9 (98.9-115.2) | 4221 (4169-4368) | 525 (507-756) |
| step2 | 3 | 638 (614-856) | 1116 (1084-1125) | 49.3 (49.1-49.6) | 82.3 (66-82.4) | 2716 (2706-2716) | 0 (0-0) | 452 (450-457) | 66 (65.8-82.3) | 3796 (3780-4029) | 327 (310-623) |

Inside the app, PLAY about 9 s after Home is live:
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| step2 | 3 | 487 (475-638) | 1079 (1075-1111) | 49.7 (49.1-51.5) | 82.3 (82.3-98.9) | 2689 (2659-2715) | 0 (0-0) | 442 (440-445) | 65.9 (65.9-66) | 3644 (3604-3742) | 244 (196-328) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| step2 | 452 (437-523) | 59 (57.8-59) | 99 (99-164.8) | 12537 (12522-12659) | 60.7 (60.7-60.7) |

Inside the app, PLAY as soon as Home is live:
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| step2 | 3 | 475 (455-495) | 1087 (1058-1095) | 50.7 (50.6-51.3) | 82.3 (65.9-82.4) | 2675 (2656-2686) | 0 (0-0) | 444 (441-451) | 99 (66.2-99.1) | 3582 (3571-3625) | 244 (196-245) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| step2 | 446 (426-446) | 59.3 (59.3-59.6) | 99 (82.3-99.1) | 4080 (4078-4151) | - |

- Chrome, interleaved: exit to live 626 (625-643) -> 452 (450-457) ms; longest freeze in the loading screen 181 (181-264) -> 82 (66-82) ms; frame rate during the real load 26.0 -> 49.3 fps. Tap to live 4221 (4169-4368) -> 3796 (3780-4029).
- The real load takes longer, 448 -> 1116 ms, because Home is now part of it and one image is finished per frame. It stays inside the 2.5 s minimum, so the screen is not up longer (2698 / 2716 ms).
- PLAY in the app: 452 (437-523) and 446 (426-446) ms, the same as before step 2 (T11: 407 (402-552) and 663 (399-716), measured the evening before).
- The intro keeps 60 fps in both builds.
- **Not measured yet:** Redmi 12.

## T15 - Real code, step 2 (Boot + Home), Redmi 12, 2026-12-23 (3 runs each)
Same build as T14. Battery 32-34 C, thermal status 2 (as in every earlier run on this phone).

Chrome, old and new build interleaved, intro tapped after 3 s:
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 3 | 2833 (2727-3775) | 1502 (1178-2121) | 6.7 (5.7-7.6) | 1121.2 (1046.3-1190.7) | 3735 (3434-4307) | 10 (4-15) | 1213 (1103-1215) | 311.7 (289.3-333.8) | 8249 (7671-8422) | 3632 (3326-3986) |
| step2 | 3 | 1900 (1695-2565) | 2755 (2410-3644) | 21.4 (16.1-24.4) | 255.2 (233.6-265.9) | 4378 (4041-5183) | 8 (6-13) | 626 (618-632) | 220.9 (209.8-222.7) | 7232 (6896-7510) | 2880 (2622-3081) |

Inside the app, PLAY about 9 s after Home is live:
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| step2 | 3 | 1202 (1088-1240) | 1606 (1446-1729) | 35.6 (33.2-38.7) | 244.9 (167.1-267.1) | 3335 (3165-3443) | 3 (3-5) | 489 (473-493) | 111.3 (100-111.4) | 5026 (4726-5176) | 1230 (930-1319) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| step2 | 701 (700-819) | 42.5 (42.2-45.5) | 211.7 (211.5-311.5) | 14312 (14026-14481) | 89.7 (87.1-89.7) |

Inside the app, PLAY as soon as Home is live:
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|
| step2 | 3 | 1200 (1160-1233) | 1675 (1614-1688) | 33.1 (33.1-35.1) | 267.2 (256-289.3) | 3387 (3314-3402) | 3 (3-4) | 491 (486-493) | 111.3 (111.2-111.3) | 5038 (5033-5095) | 1220 (1219-1258) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| step2 | 685 (682-767) | 43.8 (41.8-44.9) | 222.6 (222.5-233.9) | 6027 (5936-6118) | - |

- Chrome, interleaved: tap to live 8249 (7671-8422) -> 7232 (6896-7510); longest freeze in the loading screen 1121 -> 255 ms; exit to live 1213 -> 626 ms; frame rate during the real load 6.7 -> 21.4 fps. The loading screen itself is up longer, 3735 (3434-4307) -> 4378 (4041-5183) ms, because it still carries the run assets.
- App, against T13 (not interleaved, the evening before, battery 37-38 C then): tap to live 6476 -> 5026 ms; longest freeze when Home opens 189 -> 111 ms; PLAY 838 -> 701 and 818 -> 685 ms. A cooler phone may explain a part.
- The intro keeps 89-90 fps.

## T16 - Step 3, first build: PLAY became much slower (Redmi 12, Chrome, 3 runs each)
The run bundle started 1.5 s after Home. **Labelling error:** two servers of an earlier run were still listening, so the variants meant as "0 ms" and "600 ms" were really the old build and the step 2 build. The tables below carry the right names. `measure.mjs` now records the build that answered, and `summary.mjs` prints it.
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | worst live+3s | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 3 | 2634 (2555-2855) | 2006 (1072-2209) | 6.9 (5.9-7.6) | 1035.3 (890.2-1122.7) | 4162 (3349-4427) | 14 (6-15) | 1272 (927-1360) | 244.9 (200.4-267) | 222.6 (189.1-267) | 8077 (7131-8333) | 3399 (3057-3710) |
| step2 | 3 | 1707 (1469-2046) | 3154 (2638-3851) | 18.7 (15-21.8) | 244.8 (233.8-376.3) | 4728 (4294-5411) | 10 (8-13) | 632 (628-633) | 220.9 (198.5-244.8) | 220.9 (198.5-244.8) | 6972 (6830-7746) | 2705 (2407-3120) |
| step3-1500 | 3 | 1661 (1580-2218) | 980 (878-1104) | 18.2 (15.6-20.2) | 122.8 (111.4-211.4) | 3187 (3063-3378) | 1 (1-2) | 635 (608-640) | 209.8 (200.5-221) | 345.1 (334-411.8) | 5566 (5483-5921) | 1619 (1603-2080) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| base | 1496 (1160-2150) | 12.1 (8.4-20.1) | 478.6 (467.4-489.6) | 9987 (8193-11035) | - |
| step2 | 1301 (1169-1667) | 21 (11.7-25.7) | 400.6 (356.1-411.9) | 8907 (8304-9212) | - |
| step3-1500 | 3785 (3495-4080) | 8.6 (8.1-8.9) | 378.5 (378.3-423) | 9655 (8888-10010) | - |

- PLAY at once: 1496 -> 3785 ms. Phaser starts at most 6 files per frame on Android, and while loading a frame takes about 120 ms here, so about 50 small files waited for one frame after another (each needs about 40 ms).
- Home stuttered at 27-37 fps while the bundle loaded behind it.

## T17 - How many files at a time (Redmi 12, Chrome, 3 runs each)
Run bundle 600 ms after Home; every file at once under the PLAY veil. Variants: 1, 2, 6 files at a time while the player watches.
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | worst live+3s | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| par1 | 3 | 1603 (1576-2209) | 1441 (1186-1471) | 53.2 (50.7-63) | 100.2 (89-100.3) | 2889 (2754-2935) | 1 (0-1) | 605 (582-623) | 198.6 (197.9-200.3) | 333.9 (244.8-378.4) | 5143 (5088-5545) | 1234 (1226-1815) |
| par2 | 3 | 1580 (1529-2323) | 1313 (974-1448) | 27.9 (24.1-37.8) | 100.2 (89-189.3) | 3220 (2904-3367) | 1 (0-2) | 587 (570-619) | 200.2 (155.9-242.9) | 333.8 (278.4-333.9) | 5566 (5319-5814) | 1513 (1258-2081) |
| par6 | 3 | 1563 (1529-2196) | 887 (856-1186) | 19.6 (15.8-20.2) | 100.2 (100.2-154.1) | 3275 (3057-3362) | 1 (1-4) | 619 (592-646) | 198.8 (197.3-211.6) | 345 (311.7-400.9) | 5430 (5205-6204) | 1507 (1419-2384) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| par1 | 3301 (2554-3702) | 7.7 (7.4-11) | 422.8 (367.4-500.8) | 9086 (7442-9146) | - |
| par2 | 3661 (2724-4014) | 8.1 (7.8-14) | 400.6 (389.4-400.7) | 9118 (7735-9492) | - |
| par6 | 3642 (3566-4014) | 7.4 (7.2-8.2) | 400.6 (378.3-556.4) | 9406 (9073-9529) | - |

- One file at a time is the smoothest loading screen measured on this phone: 53.2 fps against 19.6 fps with 6, and not longer.
- PLAY at once stayed at 3.3-3.7 s in all three: the bundle is about 2 s of work and only started with the tap.

## T18 - Run bundle in the unused part of the 2.5 s (Redmi 12, Chrome, 3 runs each)
The bundle starts as soon as Home's files are in; Boot does not wait for it. new1 / new2 = 1 / 2 files at a time.
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | worst live+3s | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 3 | 2964 (2552-3253) | 1916 (1048-2141) | 6.4 (6.3-7.1) | 1033.4 (1033-1091) | 4130 (3362-4364) | 12 (5-16) | 1228 (1030-1339) | 278.1 (233.7-278.2) | 278.1 (233.7-278.2) | 8021 (7645-8556) | 3434 (3423-3860) |
| new1 | 3 | 1925 (1648-2628) | 2068 (1950-2141) | 42.8 (40.5-48.1) | 387.9 (331.3-432.3) | 4095 (3987-4243) | 6 (5-6) | 626 (622-639) | 211.3 (209.8-211.6) | 209.8 (143.7-211.3) | 6534 (6530-7349) | 2196 (2149-3180) |
| new2 | 3 | 1610 (1601-2361) | 1665 (1661-2036) | 24.7 (19-26.4) | 354.8 (320.3-355) | 4815 (4641-4833) | 9 (7-9) | 633 (612-658) | 198.4 (197.7-211.7) | 198.4 (197.7-208.7) | 7046 (6884-7834) | 2399 (2303-3204) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| base | 1337 (1200-1371) | 16.4 (16-20.2) | 489.7 (478.6-500.7) | 9602 (8427-9903) | - |
| new1 | 1272 (1271-1344) | 22.5 (20.7-23) | 400.5 (389.6-500.8) | 8113 (7593-8319) | - |
| new2 | 1432 (1227-1641) | 20.1 (13.4-23.1) | 411.7 (389.7-501) | 8619 (8489-8749) | - |

- PLAY at once is back at the old level and Home no longer stutters (longest frame 33 ms in the first 3 s).
- Two problems found: the loading screen stayed 4.1 s instead of 2.5 s, because Phaser's `delta` is smoothed and counts slow frames short (the old build has the same fault); and a freeze of about 0.4 s when the bundle starts, because Phaser turns every inline SVG into a picture the moment it is queued, whatever the download limit.

## T19 - Step 3 as committed (Redmi 12, Chrome, interleaved, 3 runs each)
Minimum show time in real time; one inline drawing per frame; 1 file at a time.
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | worst live+3s | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 3 | 2937 (2616-3175) | 2011 (1054-2106) | 6.6 (6.3-7.1) | 1013.2 (1012.8-1094.4) | 4190 (3343-4640) | 14 (6-16) | 1171 (1049-1348) | 278.2 (267.1-322.9) | 267.1 (233.9-322.9) | 8427 (7567-8475) | 3696 (3451-3850) |
| step3 | 3 | 1701 (1582-2703) | 1534 (1398-1546) | 49.5 (45.2-59.7) | 122.4 (100.2-155.9) | 2681 (2569-2719) | 2 (1-2) | 705 (629-927) | 233.8 (222.7-277.7) | 233.6 (219.9-277.1) | 5087 (5078-6051) | 1737 (1660-2798) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| base | 1554 (1256-1634) | 15.5 (10.3-18.4) | 489.8 (489.7-523.2) | 10205 (8634-10248) | - |
| step3 | 2057 (1913-2412) | 12.8 (11.4-15.5) | 489.8 (423-678.6) | 7979 (7763-8133) | - |

- Tap to live 8427 (7567-8475) -> 5087 (5078-6051) ms. Longest freeze in the loading screen 1013 -> 122 ms. Loading screen 4190 -> 2681 ms. Frame rate during the real load 6.6 -> 49.5 fps.
- Longest freeze as Home opens 278 (267-323) -> 234 (223-278) ms.
- **Target missed:** PLAY as soon as Home is live 1554 (1256-1634) -> 2057 (1913-2412) ms. The shorter loading screen leaves part of the bundle for PLAY. From the intro tap the player still reaches the run 2.2 s earlier (10205 -> 7979 ms). The first tap also downloads 36 sounds and two music tracks; that is step 5 and may give the time back (**not proven**).
- Desktop cases without console errors: rock page image missing (drawn rocks, no invisible ones), PLAY at once, stills missing, duck, capy, art preview. The wait limit of PLAY is covered by a unit test only.

## T20 - Step 3 after the review (Redmi 12, Chrome, interleaved, 3 runs each)
Own loader scene for the store, board heads in their own bundle, error paths.
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | worst live+3s | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| base | 3 | 2568 (2517-2750) | 2120 (913-2196) | 6.5 (6.4-8.7) | 1068.3 (910.3-1203.3) | 4267 (3183-4417) | 14 (3-14) | 1169 (928-1360) | 222.7 (222.6-244.7) | 222.6 (222.5-222.7) | 7953 (6861-8345) | 3359 (2745-3583) |
| step3 | 3 | 1918 (1523-2070) | 1486 (1109-1574) | 51.6 (43.7-71.7) | 100.2 (100.2-100.2) | 2654 (2575-2667) | 1 (1-1) | 580 (520-705) | 222.5 (200.3-222.7) | 188 (99.3-222.5) | 5165 (4770-5277) | 1769 (1592-1930) |

| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| base | 1316 (1084-1670) | 17.7 (12.5-24.3) | 456.3 (434-656.7) | 9865 (7628-10204) | - |
| step3 | 1565 (1375-2007) | 19.7 (15.4-23.7) | 389.5 (378.4-433.9) | 7405 (6732-7549) | - |

- Tap to live 7953 (6861-8345) -> 5165 (4770-5277) ms; longest freeze in the loading screen 1068 -> 100 ms.
- PLAY at once: 1316 (1084-1670) -> 1565 (1375-2007) ms, target 1550. The ranges overlap; it was 2057 ms in T19. Which of the changes helped was not measured.
- The skin preview uses its own loader again, as in v0.5; its speed was not measured.

## T21 - Step 3 inside the app (Redmi 12, two installed apps, interleaved, 3 runs each)
old = the build of v0.5, new = commit 3a0751f. Files inside the app.
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | worst live+3s | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| new | 3 | 1842 (1800-1966) | 948 (919-1017) | 68.2 (63.5-69) | 100.1 (88.9-100.3) | 2508 (2507-2511) | 1 (0-1) | 522 (511-533) | 334.1 (334-378.5) | 334.1 (334-378.5) | 4872 (4818-5010) | 1720 (1704-1948) |
| old | 3 | 2405 (2384-3353) | 731 (725-732) | 9.7 (9.3-10.1) | 666 (658.5-678.9) | 3038 (3011-3049) | 3 (2-4) | 1361 (1340-1368) | 345 (345-345) | 189.2 (178.6-200.3) | 6784 (6783-7742) | 2646 (2623-3656) |

PLAY as soon as Home is live:
| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| old | 952 (860-1255) | 35.8 (32.6-38.8) | 333.8 (311.6-434.1) | 7027 (6710-7112) | - |
| new | 936 (887-938) | 36.6 (33.9-37.5) | 300.5 (300.5-356.1) | 5304 (5209-5448) | - |

PLAY about 9 s after Home is live:
| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| old | 791 (740-892) | 42.1 (37.3-43.5) | 222.5 (222.5-289.3) | 15555 (15530-15664) | 89.5 (88.1-89.7) |
| new | 715 (689-797) | 42.8 (38.8-43.9) | 244.8 (244.7-244.9) | 13362 (13342-13833) | 89.5 (89.3-89.9) |

- Tap to live 6784 (6783-7742) -> 4872 (4818-5010) ms; longest freeze in the loading screen 666 -> 100 ms; frame rate while loading 9.7 -> 68.2 fps; the loading screen is up 2508 ms, the owner's minimum.
- PLAY is not slower in the app: 952 (860-1255) -> 936 (887-938) ms at once, 791 -> 715 ms later.
- **Open:** one freeze of 334-379 ms about 0.36 s after Home is live (the old build: 179-200 ms at 0.1 s). Suspected: Rigby2D uploads the logo and the snake a second time at their first draw; **T22 shows that this is not the cause**.
- A screen recording shows an empty dark screen for about 0.5 s between the faded loading screen and Home (one recording, new build; the old build was not recorded, but its Home also opened about 0.5 s after the loading screen left). Not solved yet.

## T22 - One GPU copy per rig (ASSET-R10) inside the app (Redmi 12, interleaved, 3 runs each)
step3 = commit 3a0751f, r10 = the same plus the single upload.
| variant | n | tap->loading | real load ms | real load fps | worst loading | loading ms | gaps>100 | exit->live | worst Home | worst live+3s | tap->live | frozen tap->live |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| r10 | 3 | 1976 (1963-2022) | 917 (889-927) | 62.9 (61-63.9) | 111.3 (100.2-111.4) | 2508 (2505-2511) | 1 (1-1) | 477 (473-477) | 367.5 (367.3-378.4) | 367.5 (367.3-378.4) | 4961 (4951-5000) | 1871 (1870-1891) |
| step3 | 3 | 1965 (1938-2600) | 959 (848-960) | 62 (50.7-62.7) | 111.2 (100.1-111.3) | 2512 (2509-2525) | 1 (1-1) | 537 (535-541) | 367.4 (367.3-415.9) | 367.4 (367.3-415.9) | 5009 (4991-5662) | 1958 (1927-2562) |

PLAY as soon as Home is live:
| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| step3 | 927 (884-947) | 33.9 (33.9-37.8) | 344.9 (332.9-367.1) | 5559 (5307-5577) | - |
| r10 | 905 (903-923) | 35.1 (34.5-35.5) | 322.7 (322.6-333.8) | 5402 (5324-5410) | - |

PLAY about 9 s after Home is live:
| variant | PLAY to Game ms | fps, first 3.5 s | worst gap ms | intro tap to Game ms | Home idle fps |
|---|---|---|---|---|---|
| step3 | 794 (763-798) | 39.4 (38.3-43.6) | 267.1 (249.5-278.2) | 13757 (13633-13855) | 89.5 (60-89.5) |
| r10 | 762 (742-768) | 38.9 (38.2-40.1) | 244.9 (233.7-278.3) | 13595 (13439-13689) | 89.5 (89.5-89.7) |

Memory (`dumpsys meminfo`, KB, two launches each):

| | Home, graphics | Home, PSS | run, graphics | run, PSS |
|---|---|---|---|---|
| step3 | 261531 / 257391 | 400372 / 395751 | 277311 / 278847 | 432588 / 433594 |
| r10 | 254119 / 238695 | 392704 / 373633 | 276155 / 259911 | 426822 / 406206 |

- Exit to live 537 (535-541) -> 477 (473-477) ms. Graphics memory is 7 to 19 MB lower on Home, 1 to 19 MB in a run; two launches only, and they differ from each other.
- Home and a run look the same in real screenshots of both apps.
- **The suspicion of T21 was wrong:** the freeze about 0.4 s after Home appears is unchanged (367 ms in both).
- Trace of that second (1 run): the main thread runs no task over 40 ms; the GPU thread is busy 460 ms with the first raster of Home's HTML layer (`RasterDecoderImpl::DoEndRaster...`), 71 ms of it creating Vulkan pipelines. The old build shows a freeze of the same size (345 ms) when Home opens. So the cost is the first drawing of the DOM interface, not the assets.
- The app logs "Error injecting safe area CSS" (Capacitor) in 2 of 18 runs, when the script loads a new page; not seen in a normal start.

## T23 - The loading picture covers Home while it is built (seen on the Redmi 12)
The last loading frame is copied over the page, Home is built and drawn behind it, and the copy dissolves when Chrome reports that the PLAY label was really shown (element timing), at the latest after 1.5 s (`ui.bootCoverMaxMs`). The live background is paused until then, so the logo's entrance is not missed.
- Headless desktop Chrome, CPU slowed 2 times, 1 run: cover at 10675 ms, PLAY label painted at 11728, dissolve at 11967, gone at 12287. Frame by frame: loading at 100 %, a blend of both, Home; no empty screen.
- CPU slowed 4 times, 1 run: the limit of 1.5 s ended the wait.
- **Redmi 12, inside the app (2026-12-24, screen recording, 1 start):** loading at 100 % blends into Home in about 170 ms (6389-6557 ms of the recording); no empty screen between them.

## T24 - Why switching tabs is laggy (owner report 2026-12-23; Redmi 12, inside the app)
Build b70e36e, `tabs.mjs`: Skins, Skills, Settings, Shop, Home, 3 rounds after a fresh start, one start per variant. Numbers are worst frame / frame time lost beyond 33 ms, in ms. "First" is one visit, "again" the median (upper) of two.

| Variant | Skins first | Skins again | Skills again | Settings again | Shop first | Shop again | Home again |
|---|---|---|---|---|---|---|---|
| as shipped, run 1 | 289/559 | 67/92 | 45/13 | 111/136 | 323/470 | 100/112 | 89/124 |
| as shipped, run 2 | 321/689 | 100/181 | 56/47 | 134/202 | 334/470 | 111/146 | 111/202 |
| no entrance animation | 289/526 | 89/102 | 67/35 | 123/101 | 155/367 | 89/102 | 78/136 |
| no CSS filter anywhere | 145/316 | 78/46 | 34/1 | 100/102 | 178/314 | 56/57 | 45/12 |
| no filter, no shadow | 134/305 | 89/57 | 45/12 | 89/68 | 189/313 | 56/23 | 44/11 |
| live background not drawn | 456/716 | 100/192 | 56/47 | 156/247 | 367/659 | 100/113 | 89/113 |
| no filter, background not drawn | 189/482 | 89/68 | 34/2 | 156/158 | 211/368 | 56/46 | 45/23 |
| no filter, no tile pictures | 178/506 | 89/69 | 34/2 | 123/169 | 212/403 | 67/56 | 45/24 |
| only the dock's filters off | 367/713 | 100/135 | 34/2 | 122/158 | 389/569 | 122/146 | 89/158 |
| only the Skins tiles' filters off | 200/469 | 89/80 | 78/103 | 145/237 | 378/658 | 123/135 | 89/158 |
| no filter, no shadow, only inside Settings | - | - | - | 78/92 | - | - | - |

- Between taps the screens run at about 80 to 90 fps: the lag is only the switch.
- Trace (`tabTrace.mjs`, 1 run, 2 rounds): the Android UI and render threads are busy for 0.85 to 1.1 s of the 1.2 s after a tap; the long frames sit on the GPU thread (up to about 140 ms). The longest script-side task is 114 ms, on the first visit of Skins; the other switches 30 to 78 ms.
- CSS filters are a main cost: without them the lost time falls by about half or more on Skins, Shop, Skills and Home. Not on Settings, where flat styles (no shadows either) gave 78/92 against 111/136 and 134/202; one start only.
- Not the cause: the live background, the entrance animation, the dock icons' filters.
- First visit of Skins decodes 11 pictures (150 ms on worker threads). Tiles are 48 CSS px, their pictures 512 x 512; locked tiles chain six filters.
- Removing all filters makes the first visit of Settings much worse (801, 835, 946, 979 ms in four variants). Reason unknown: check it for every filter that is removed.
- **Thrown away:** a run with the Phaser loop stopped showed no lag at all, but the screen never changed (scene changes run in that loop). The script now prints which screen each tap opened.
- **Not known:** whether the new build is slower or faster than the old one here (the phone refused the old app's install: "canceled by user"); what costs time on Settings; how much is the rebuild of the DOM on every switch.

## T25 - Lighter tabs, one screen at a time (Redmi 12, inside the app, 3 rounds per start)
Lost frame time in ms (beyond 33 ms per frame, 1.3 s after the tap); one number per app start. "Before" is T24 "as shipped". Home comes right after Shop in the test.

| Build | Skins first | Skins again | Skills first | Skills again | Settings again | Shop first | Shop again | Home again |
|---|---|---|---|---|---|---|---|---|
| before | 559, 689 | 92, 181 | 102, 125 | 13, 47 | 136, 202 | 470, 470 | 112, 146 | 124, 202 |
| Skins: small ready-made pictures | 348, 348 | 57, 68 | 135, 102 | 2, 23 | 191, 169 | 491, 469 | 90, 102 | 135, 57 |
| + Shop and Skills without filters | 359, 403 | 68, 79 | 158, 113 | 13, 47 | 180, 203 | 452, 436 | 56, 57 | 34, 13 |
| + cabinet shadow as a picture, hard control shadows in Settings | 360, 459 | 57, 81 | 157, 136 | 24, 36 | 147, 103 | 324, 391 | 34, 57 | 35, 46 |

- Later visits are down by about half on Skins and Shop, and Home after Shop by more. Settings is down by about a quarter (mean of two starts).
- Skills did not change: its first visit still loses 0.11 to 0.16 s. Its filters were not the cost.
- **First visits are still slow:** 0.32 to 0.46 s on Skins and Shop. What they still do is build the screen, decode its pictures and let the GPU draw everything for the first time.
- Suspects tested one at a time (1 start each, Settings again): group shadows 192, text shadows 192, no entrance 168, **control shadows 114**, all flat 114. Shop: cabinet shadow alone 101 again / 470 first, all filters 45 / 313, so it only counts together with the others.
- Guess that was wrong: the cabinet's shadow as the main cost of the Shop.
- The freeze of 0.8 to 1 s on the first visit of Settings, seen when every filter in the page was removed, did not appear (34 to 57 ms).
- Limits: one phone, 2 starts per build, builds not interleaved; the untouched tabs stayed the same from build to build.

## T26 - The strong phone, and tabs prepared behind a cover (Xiaomi 11T Pro, inside the app, screen at 60 Hz)
**Before and after the tab fixes** (T25), 2 starts per build, order new, old, old, new. Worst frame / lost time in ms, first visit: Skins 33/0, 49/16 -> 49/33, 49/16; Shop 82/49, 82/50 -> 99/66, 82/49; Settings 66/33, 66/33 -> 99/66, 66/33; Skills and Home 17/0. Later visits lose nothing in either build. So the fixes change nothing that can be seen on this phone; they matter on the weak one.

**Trial, no game code:** a script laid an opaque page over Home, opened Skins, Shop, Skills, Settings and Home once behind it, then took the page away. One start per variant, 2 rounds after it.

| Wait per tab | Whole warm-up | First visits afterwards |
|---|---|---|
| none | 479 ms | no lost time, except Settings 50/17 |
| 40 ms | 626 ms | no lost time, except Settings 66/33 |
| 120 ms | 1054 ms | no lost time on any tab |

- It works on this phone. **Not tried on the Redmi 12**, where the first visits are the problem (T25) and the price will be higher.

## T27 - The same warm-up on the Redmi 12 (2026-12-24, inside the app)
Build `b5a51ba`, one fresh start per variant, `warmTabs.js` through `tabs.mjs`; 36-38 C, thermal status 2. First visit: worst frame / time lost, ms.

| Variant | Warm-up | Skins | Shop | Skills |
|---|---|---|---|---|
| nothing, start 1 | - | 178 / 424 | 167 / 269 | 89 / 159 |
| nothing, start 2 | - | 211 / 448 | 189 / 314 | 111 / 170 |
| Skins + Shop, 120 ms | 1127 | 100 / 125 | 67 / 57 | 100 / 102 |
| all tabs, 0 ms | 1290 | 111 / 158 | 78 / 68 | 45 / 14 |
| all tabs, 40 ms | 2843 | 89 / 69 | 67 / 57 | 56 / 46 |
| all tabs, 120 ms | 2841 | 78 / 57 | 56 / 34 | 56 / 25 |

- The warm-up works on the phone: the first visit then costs about as much as a later one.
- 1 start per variant: the differences between the warm variants are not proven. All tabs with 0 ms looks as cheap as two tabs with 120 ms.
- The time was measured on an open Home, not inside the loading screen, where part of it may fit into the 2.5 s minimum (**not proven**).

**Decide (owner):** build it into the loading screen for Skins + Shop (about 1.1 s).

**Other ideas, not tried:** keep opened screens and hide them; open a tab in two steps; prepare one tab at a time on a quiet Home; `img.decode()` ahead; fewer elements in the Marble machine.

## T28 - Marble and reveal art after the run files (ASSET-R11; desktop only so far)
Production build, headless desktop Chrome 390 x 844, no slowdown, cache empty, 1 run per case. Times in ms from the start of the page.

| Player | Run files in | First marble file | Last marble file | Files | Most at once |
|---|---|---|---|---|---|
| machine unlocked | 7831 | 9349 | 10855 | 49 | 2 |
| new player (machine locked) | 14264 | 14954 | 16037 | 19 (reveal only) | 2 |

- No marble file is asked for before the run files are in. Two at once = one ray fan through Phaser plus one page picture.
- Opening the machine afterwards asked the network for nothing; no broken image, no console error; screenshots of Home and the machine looked right.
- The two rows are different starts of a headless browser: do not compare their times with each other.
- **Redmi 12 (2026-12-24):** first visit of Shop 167-189 ms worst frame (T27); a forced new skin showed egg, ribbon, rays, name and button correctly. A skin bought in Characters was not tried.

## T29 - WebP for good (ASSET-R14; desktop only so far)
The owner compared all 75 pictures (PNG against q90 and q80) and approved them on 2026-12-24. The shipped files are byte for byte the reviewed q90 ones.

| Pictures | PNG | WebP q90 | WebP q80 (not used) |
|---|---|---|---|
| all 75 | 13398 KB | 2521 KB | 2012 KB |

- Production build folder: 23 MB, no PNG in it.
- Headless desktop Chrome, 360 x 640: Home, Skins, Marble, Settings, a run at L15 and L26, Pause, death, Results and Loadout captured; Settings not looked at, the others show their art.
- **Redmi 12, inside the app (2026-12-24), 3 starts each, old build first, not interleaved:** build of 2026-12-23 (PNG) -> `b5a51ba` (WebP and the refactors): tap to live 4590 (4564-4598) -> 4503 (4473-4503) ms; real load 1005 (893-1024) -> 766 (752-773) ms; loading 66.9 -> 62.1 fps. WebP costs no loading time.

## Verdict
| Keep | Drop | Open |
|---|---|---|
| home, one, lean + gate, marble, once, early, trim, WebP | decode, bitmap, budget | when to start the run load; the 1.5 s of browser work before the loading screen; why frames take about 120 ms early in the load; a cool phone; the first 3.5 s of a run; WebP inside the app on the Redmi (T29) |

Limits: two phones, the Redmi 12 at thermal status 2 in every run, 3 runs per variant, emulated 4G, Chrome rather than the Android WebView, only the default skin equipped.
