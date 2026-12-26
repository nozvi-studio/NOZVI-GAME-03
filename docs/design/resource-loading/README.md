# Resource loading and cleanup: research and device baseline

**Date:** 2026-12-22. **Status:** research, trials done (see [EXPERIMENTS.md](EXPERIMENTS.md)), no design approved, no game code changed.
**Goal (owner):** clean the code and manage game resources properly, so that the loading screen does real work.

## Owner decisions
- The loading screen keeps its minimum of 2.5 s (`ui.loading.minShowMs`, LOAD-R10): players must see it and it must feel smooth. Use that time; do not remove it.
- Research and device data come first, then a design for approval, then code.

## Device baseline
To repeat these runs, build with `npm run build:debug`: since 2026-12-24 a production build has no `?debug=1` and no `__game`.

Redmi 12 (Helio G88, Mali-G52), Chrome 159, production build of 2026-12-22 evening, `?debug=1`, intro skipped by a tap at about 2 s. Median of 3 runs (min-max), ms from navigation. The phone reported thermal status 2 throughout (35-36 C battery), so a cool phone may do better. "4G" is emulated (9 Mbps, 85 ms) on the phone; the others load over USB. New player = marble art blocked, because `?debug=1` unlocks the machine.

| | New, USB | New, files cached | New, 4G | Marble unlocked, USB | Marble unlocked, 4G |
|---|---|---|---|---|---|
| Tap to loading screen | 3017 (2684-3592) | 2992 (2865-3029) | 4052 (3834-4161) | 2743 (2593-2837) | 4248 (4132-4509) |
| Real load done | 6803 (6786-7957) | 7360 (6502-7378) | 10395 (9726-10709) | 7538 (6193-7616) | 10337 (9539-10861) |
| Home opens | 9581 (9538-10740) | 10028 (9364-10562) | 13001 (12335-13113) | 10732 (9115-10791) | 12802 (12016-13187) |
| Home complete (live background + hero) | 10709 (10223-11669) | 10863 (9921-11483) | 17242 (15830-17567) | 12026 (10370-12248) | **24477 (23274-24817)** |
| Home opens to complete | 929 | 835 | 4241 | 1255 | **11630** |
| PLAY tap to Game active | 1465 | 1329 | 1378 | 1467 | 1263 |

Frame rate inside the loading screen, one new-player USB run (the five other runs inspected look the same): **7 fps with a 1.15 s freeze while files load and decode, then 85 fps while it only waits**. Home idle: 72-81 fps median. First 3.5 s after PLAY: 8-17 fps median, worst gap 0.4-0.5 s; the first-tap audio download falls in this window, so part of it may be audio.
In the marble + 4G run inspected, Home had a gap of about 0.55 s between frames for several seconds while the marble files downloaded. Cause not investigated.

## Findings
1. Files cached or not, Home completes in about the same time (10.9 s against 10.7 s): on a fast link the limit is the main thread, not the download. On 4G the download matters too.
2. Loading does not cover Home: MetaBg (background, logo rig, equipped skin rig) starts after Boot leaves, while about 2-2.4 s of the loading screen only waits.
3. Moving Home assets into the load without spreading the work would lengthen the 7 fps part. Decode, JSON parse and GPU upload must be spread over frames.
4. The marble art (48 files, 6.0 MB) downloads as Home opens, once unlocked, and competes with the Home assets.
5. The first tap downloads all 36 WAV effects and both music tracks (5.7 MB).
6. The game chunk (2.07 MB, 603 KB gzip) is requested only when the intro ends (8 s, or a tap).
7. Loading is spread over Boot, MetaBg, Game, marble, audio and the skin loader. Only skins have eviction. `loading-bg` (6 MB of GPU memory) stays after Home (TI-24).
8. Sizes: PNG 14.8 MB would be about 2.9 MB as WebP q88 (trial encode, quality not reviewed); WAV 2.9 MB would be about 0.3 MB as 96 kbps AAC (estimate). `Logo.png` (1.1 MB) shipped although the game does not load it; moved to `assets/raw/logo/` on 2026-12-23 (it is the source of `tools/art/logoImage.py`).
9. Dead code candidates: 38 exports named once in `src` (some are test helpers) and 12 unused locals / types. Check each before removal.

## From NOZVI-GAME-01
- Reuse: weighted task progress with a timeout and one retry (`src/engine/core/boot/loadingProgress.ts`, `LoadingScene.ts`).
- Later, for in-run fps (TI-02 / TI-03): baking static Graphics into textures (its level map went from 14.6 to 43-55 fps), culling, redraw on change. See its `docs/design/phaser-performance-playbook.md`.

## Research (agy, 2026-12-22)
Full reports: [agy-phaser.md](agy-phaser.md), [agy-react.md](agy-react.md). **Treat as leads, not proof:** the React report says it read search summaries, not the pages, and most Phaser links are search redirects.
- Phaser: one manifest with bundles; load during the intro; progress by bytes; upload about one texture per frame (forum opinion, measure it); remove textures explicitly; WebP does not reduce GPU memory. No Phaser 3 case study with trustworthy before / after numbers was found.
- React: do not add it (about 51-60 KB gzip, working DOM menus). Principles to carry over in plain TypeScript: share one in-flight load per asset, owner + reference count + delayed release, update the DOM only when the selected value changes.
- The `AssetCache` sketch in the React report has bugs (`gcMs` in `load` is unused; a timed release can delete an entry that was taken again). Do not copy it.
- Checked in the installed Phaser 3.90 source: 6 parallel downloads on Android (32 elsewhere), 2 retries, images decoded through `new Image()`, no `createImageBitmap`.

## Direction to design next (not approved)
One asset manifest with bundles `loading`, `home`, `run`, `marble`, `skin`; start the download during the intro; load `home` inside the 2.5 s with the work spread over frames; `run` in the background after Home; `marble` when idle or opened; explicit release; keep the skin rig loader. Then smaller files, then dead code.

## Measure again
[measure.mjs](measure.mjs) (CDP, phone tab on port 5191): build, `vite preview --host 127.0.0.1 --port 5191 --strictPort`, `adb reverse tcp:5191 tcp:5191`, `adb forward tcp:9333 localabstract:chrome_devtools_remote`, open `http://localhost:5191/fonts/OFL.txt` on the phone, then `node measure.mjs OUT_DIR LABEL-1 cold|warm [marble]` (env options in its header) and `node summary.mjs OUT_DIR`. `bootTrace.mjs` shows where the time goes, `uploads.mjs` lists texture uploads. `--host 127.0.0.1` is needed: by default Vite listened on `::1` only and the phone could not connect.
