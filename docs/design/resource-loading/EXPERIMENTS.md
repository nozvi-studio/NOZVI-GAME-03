# Experiment log: resource loading on the Redmi 12

One entry per trial, including failed ones. Only measured facts; anything not proven is marked **not proven**.
Setup: Redmi 12, Chrome 159, production build, files over USB unless "4G" (9 Mbps, 85 ms emulated), HTTP cache off, new player (marble art blocked) unless "marble", intro tapped 1.5 s after it appears. Runs are interleaved so heat affects every variant alike. Values: median (min-max) ms.
"live" = the animated Home layer is really shown (`d4-live-bg` on `#ui-root` and the hero rig ready). "frozen" = sum of the part of each frame gap above 50 ms.
Switches: `?x=a,b` in the spike commits on `perf/resource-loading` (do not merge).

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
- `once` shows no gain in these numbers. Its memory effect was not measured here.
- `early` shows no clear gain over USB when the intro is skipped at 1.5 s (2571 against 2718 ms, ranges overlap). 4G is in the next trial.
- Total time is not clearly better in any variant: `tap->live` ranges overlap with the base (8054-9505).
