# Technical issues backlog (for fix planning)

Updated: 2026-12-19. Source: Redmi 12 device passes 1 + 2 (`docs/PLAYTEST.md` 2026-12-19), STATUS known issues, review notes.
Device: Redmi 12 (Helio G88, Mali-G52 MC2, 90 Hz panel), Chrome 159, production build, canvas 540x1102.
Priority: **P1** hurts every player / every run · **P2** visible in some screens or devices · **P3** debt, tooling, polish.
Effort: S (< 1 day) · M (1-3 days) · L (> 3 days, needs a spec). One row per issue; delete a row when its fix merges (CHANGELOG keeps the history).

## 0. Order of work for the smoothest run (lead, 2026-12-29)
Measured on all 30 levels (PLAYTEST 2026-12-29). The big blocks of the map are pictures now; what is left is the same on every level. Rule: anything that shows for longer than a moment is a picture, `Graphics` only for short effects.

| Step | What | Share of a frame on a slow CPU (L25: 24 ms) | How | Effort |
|---|---|---|---|---|
| 1 | Frame, inner shadow, mask (TI-56, TI-07) | 4.8 ms | bake frame and shadow into the floor picture with its round corners, drop the mask | S-M |
| 2 | Snake body (TI-02) | 4.0 ms, grows with the length | beads as sprites of one small sheet per skin | M |
| 3 | Mango, golden mango, orb | 2.7 ms | frame sheets made once from the rigs, as for rock and fence (BOARD-ART-R15) | S-M |
| 4 | HUD | 2.0 ms | find what is redrawn without a change; keep it as a picture | S |
| 5 | Snake head rig | 1.9 ms | keep the rig (it is the character); update it at 30 fps when nothing happens | S |
| 6 | Steady frames | p95 is about twice the median | trace garbage collection and bursts after steps 1-3 | S (investigate) |
| 7 | Sharpness by device | memory, not speed (PLAYTEST 2026-12-28) | scale 1.5 on phones with little memory | S |

Each step: `frameCheck.mjs` before and after, then the Redmi 12. Goal: 60 fps on L15, L25 and L30 with a long snake.

## 1. In-run performance (target 60 fps, GDD §13)

| ID | P | Issue | Evidence (device) | Likely fix | Effort |
|---|---|---|---|---|---|
| TI-01 | P1 | Run frame rate far below target on every biome | L1 41.6 fps (p95 33 ms, 3 rigs) · L15 biome 3 17.6-18.7 fps (p95 67 ms, 24 rigs) · L26 biome 6 26.8 fps (6 rigs). L15 unchanged since 2026-12-03 | Umbrella for TI-02..TI-07; re-measure after each with `tools/qa/device.mjs` | — |
| TI-02 | P1 | Jelly snake body is redrawn as Phaser `Graphics` every frame: **2956 commands for a 4-bead snake**; Phaser re-triangulates every fill path (`earcut`) on every render | CPU profile: `earcutLinked` + `isEarHashed` + `earcut` 17-20 % of all samples; `fillEllipse`, `batchFillPath`, `batchFillRect`, `batchLine` another 8-10 % | Draw beads as pre-baked sprites / one RenderTexture per bead style (tint + scale), keep `Graphics` only for what really changes; keep the jelly look (needs a visual check against BODY-JELLY) | M |
| TI-56 | P1 | **Rounded rectangles and circles are the largest triangulation cost at the start length** (2026-12-24): Phaser uses about 100 points per arc at any size and triangulates again on every render. L15 points per frame: HUD + frame + mask about 11,300, ice tiles 4,090, snake 1,093. "2956 commands" in TI-02 counted array entries, not shapes | Phaser 3.90 source (`GraphicsWebGLRenderer.js:70`, `MultiPipeline.js:814`); desktop: 113 us per rounded rectangle against 4.2 us with 8 segments per corner. **Phone effect not measured** | Low-point shape helper through `fillPoints` / `strokePoints`; do it before TI-02 ([research](design/code-architecture/README.md)) | S |
| TI-03 | P1 | Static ground tiles (ice / mud) are rebuilt as `Graphics` every frame: 1370 commands at L15 | **Measured in the app 2026-12-28: 8-10 ms per frame for 10 ice cells; L15 33-38 fps, 51-60 without the map drawings** (PLAYTEST) | Cache the ground layer in a RenderTexture; redraw only when tiles change (warn / active / fade edges) | S-M |
| TI-04 | P1 | Board rigs cost ~15-20 % of the frame even after RigBatch (PERF-RIG) | Rigby2D 10-13 % self + `drawRigBatch` 4-8 % + `hazardRig.sync` 2-4 % at L15 (24 rigs) | S6 rig pose cache (pose once per clip frame, share between instances in the same state); skip `sync` for rigs whose clip time did not change; baking to sprite sheets stays the big lever (owner art approval) | M-L |
| TI-05 | P2 | Native / GPU driver time is 28-31 % of samples (`(program)`) | CPU profiles L1 + L15; `bufferData` / `bufferSubData` 2-3 % | Fewer draw calls and buffer uploads come with TI-02..TI-04; re-check after them | — |
| TI-06 | P3 | `introducedAt` / `familyRow` (`src/core/level.ts`) run every frame, **only with `?debug=1`** (the debug "Key" button is the only per-frame caller, 2026-12-24) | ~2 % of samples at L1 | Memoise per level (pure, level-keyed) | S |
| TI-07 | P2 | The board container uses a GeometryMask (stencil pass every frame) | Code (`GameScene.create`, `board.setMask`) | Check whether a rectangular crop / camera viewport can replace the mask; measure | S |

## 2. Overlays and menus

| ID | P | Issue | Evidence | Likely fix | Effort |
|---|---|---|---|---|---|
| TI-10 | P1 | Pause overlay runs at ~24 fps: the paused board keeps rendering under the frosted blur | Pause idle p50 44.5 ms, 24 fps | On pause, snapshot the board once (or stop rendering the Game scene) and blur a static image; keep the 600 ms music fade | S-M |
| TI-11 | P2 | Death card ("GAME OVER" + PLAY AGAIN / RESULT) keeps the board rendering | 40 fps on the death card | Same approach as TI-10 once the death beat has finished | S |
| TI-12 | P2 | Marble reveal (egg BOOM + skin card) drops to ~22 fps for ~3 s under the backdrop blur | Frames 45-245 ms during BOOM; final idle 57 fps (p95 33 ms) | Planned fallback: opaque dim instead of `backdrop-filter` while the rig is live; or pre-blurred backdrop image | S |
| TI-13 | P2 | Marble screen is GPU-bound: DOM layers are rasterised over a live WebGL background | Trace: GPU main thread busy ~60 % of the window (DOM raster ~0.7 s + WebGL ~0.85 s in 3 s) | Pause / lower MetaBg while the marble screen is open; flatten static DOM art into fewer layers | M |
| TI-14 | P2 | PUSH sometimes freezes one frame for 0.65-0.9 s (new-skin shot) | Seen twice in pass 1, not reproduced in pass 2 (max 145 ms on a cold load). Mostly native time, not JS | Trace again with the screen just opened; suspects: first decode of reveal / skin art, first Matter world build. Preload / `decode()` reveal images when the screen opens | S (investigate) |
| TI-15 | P3 | Screen switches cost one 100-180 ms frame (Home entry, Results entry, MetaBg wake); dock Shop tab switch once 214 ms (2026-12-20, 60 Hz, PLAYTEST) | Boot and Results traces; bottom-nav fps check | Pre-warm MetaBg; defer non-visible work a frame. 2026-12-23: filters and blurred shadows removed from the tabs (T25); first visits remain | S |
| TI-54 | P2 | Starting a run from Home blocks one long task (~1.0 s at 4x CPU throttle after the lazy Pause build; was 1.24-1.42 s): GameScene.create + HudScene.create run synchronously - rig atlas first draw ~133 ms, HUD widgets 50-100 ms each, board texture 50-80 ms; first-gesture AudioContext +210 ms (2026-12-21, desktop Chrome, `.superpowers/sdd/2026-12-20-meta-r3/play-stutter-report.md`) | Chrome trace, PLAY tap vs Skins tab control | Pre-warm rig atlas + board textures while Home is idle; split HUD construction across frames; measure on the Redmi. v0.5 masks it with a short start veil (owner 2026-12-21) | M |

## 3. Boot and loading

| ID | P | Issue | Evidence | Likely fix | Effort |
|---|---|---|---|---|---|
| TI-20 | P1 | Cold launch to Home takes 14-17 s; GDD target is ≤ 3 s to first input | 8 s studio intro (owner accepted) + 669 + 181 ms main-chunk parse + ~4 s loading (2.5 s minimum) | Owner decision on intro length; start the game import during the intro (the import is already the slow part at 8 s); load stage 2 in parallel with the intro | M + owner |
| TI-21 | P2 | Loading screen v2: first ~1.1 s runs at ~9 fps while stage 2 decodes, so the bar and mango rig stutter | Frames 89-122 ms from 10.5 s to 11.6 s | Spread decodes (`img.decode()`, fewer files per tick), start the bar animation after the first decode burst, or let stage 2 start during the intro | S-M |
| TI-22 | P2 | Initial download is ~8.5 MB before Home (GDD proposal ≤ 5 MB); full build 18.7 MB (marble 6.4, rigs 4.8, audio 3.9, JS 2.0) | Resource timing on the phone (decoded sizes) | Lazy-load marble art (only when the machine unlocks / opens), stream music after Home, WebP / AVIF for big PNG pages, audit rig pages | M |
| TI-23 | P3 | Main JS chunk is 2.0 MB (579 KB gzip), parsed in one 669 ms task | Build output; boot trace | Split Phaser / marble / editor code; dynamic-import the marble machine | M |
| TI-24 | FIXED 2026-12-23 (asset store) | `loading-bg` (6 MB GPU), `loading-logo` (2 MB) stay resident after Home | Texture sizes in `__game.textures` | Remove those textures when Boot hands over | S |

## 4. Memory

| ID | P | Issue | Evidence | Likely fix | Effort |
|---|---|---|---|---|---|
| TI-30 | P2 | Chrome GPU process holds 1.27-1.41 GB of GL memory and grows with every reload of the game tab; the tab's own textures are only ~41 MB (renderer GPU usage 98-179 MB) | `dumpsys meminfo` on the GPU process before / after; Phaser texture sum | Re-measure with Chrome restarted and only the game tab open (needs the owner's OK: it closes the phone's other tabs). If the growth is ours: lose the WebGL context on `pagehide` (`WEBGL_lose_context`) and free Rigby2D GL copies | S (measure) |
| TI-31 | P2 | Skin switching (SKA S2 gate): +65 MB GL after 15 skin switches on Characters, only partly returned (+57 MB after 8 s) | Pass 2 | Check that evicted rigs free every GL page (D4 in DECISIONS); re-run after TI-30's clean baseline | S |
| TI-32 | P3 | JS heap reads ~149 MB on Home (coarse `performance.memory`) | Pass 2 | Heap snapshot on desktop to find large retained objects | S |

## 5. Visual / functional bugs

| ID | P | Issue | Evidence | Likely fix | Effort |
|---|---|---|---|---|---|
| TI-40 | FIXED 2026-12-24 | Page band below the canvas column is cream `#FAF9F5` on Home, Results and the Marble machine; loading and the run use dark teal. LOADING-V2 amended D4-P3-R3 to `#083D42` | Device screenshots | Set the band colour once for all screens (or per screen from tokens) | S |
| TI-41 | FIXED 2026-12-24 | Escape on Pause re-pauses at once on desktop | STATUS known issue; cause found 2026-12-24: the DOM listener in `uiHost` and the Phaser keyboard listener both handle the same key press | Debounce / consume the key on resume | S |
| TI-42 | FIXED 2026-12-24 | Page is 4 px taller than the viewport | STATUS known issue | Shell CSS height (`100dvh`) | S |
| TI-43 | P3 | Loading v2 minors: ~~a half-loaded mango rig counts as loaded (same as RIG-BOARD-R8)~~ fixed 2026-12-23; `frameWidth` uses `innerHeight`, not `100dvh` | Review notes | Fix with TI-21 | S |

## 6. Verified OK in the device passes (no action)
- Results v0.5 (RES-V5): 90 fps after entry; gold rays + bar fill p95 11.2 ms.
- Home, Characters, Marble idle: 84-90 fps.
- MM-R47 on the device (dev build): table path warm p50 5.3 / p95 9.1 / max 23.4 ms; cold first call 112 ms; no-table search p95 80 / max 142 ms.
- First launch language (I18N): device language `de-DE` gives `de` in the save and German text.
- Quit pays 0 marbles (MEC-009-R2): 12 mangoes eaten, Pause > Quit, marbles unchanged.

## 7. Tooling and test debt
| ID | P | Issue | Likely fix | Effort |
|---|---|---|---|---|
| TI-50 | P3 | Windows Vitest needs `--configLoader native --pool threads --maxWorkers 2`; `fullTable.test.ts` can time out under full-suite load | Put the flags in a `test:win` script; raise that test's timeout or move it to the fuzz mode | S |
| TI-51 | P3 | Intro skip (`?skipSplash=1`, `?level=N`) works only in dev builds, so production-build device runs wait 8 s each time | Also allow it with `?debug=1` (not advertised) | S |
| TI-52 | P3 | Unused i18n keys and the CJK `.d4-results-title` CSS rules | Cleanup pass | S |
| TI-53 | P3 | No automated device perf gate | Script a fixed device run (L1 / L15 / L26 + Pause + Marble) on `tools/qa/device.mjs` and store numbers in PLAYTEST per release | M |
| TI-55 | FIXED 2026-12-24 | **Security: Vite 8.3.5 (pinned) has a critical advisory**, [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7): a dev server open to the network allows remote code execution (`>=8.3.0 <8.3.7`, `npm audit` 2026-12-23). Known to be exploited: CVE-2026-140097 is in the CISA catalog since 2026-12-11. The phone test command in STATUS uses `vite --host`. Players are not affected: the shipped build has no Vite in it | Update Vite to 8.3.8 (first fixed: 8.3.7) on its own `fix/` branch, full suite + build after it (owner approval). **Until then do not run `vite --host` on a network you do not trust; use `--host 127.0.0.1` with `adb reverse`** | S |
| TI-57 | FIXED 2026-12-24 | Crash records are lost: `recordError` writes to storage, the session overwrites it with its own copy of the log at the next pause or run end, and "Export log" never shows them. Fix before the playtest | Let the session append the error to its own log (or reload before writing) and add a session + `recordError` test | S |
| TI-58 | FIXED 2026-12-24 | The static capybara head keeps the Reduce Motion value it was created with: a change in Pause -> Settings shows only in the next run (found by reading `HeadView` / `CapyHead`, 2026-12-24; not reproduced) | Tell the head on `settings-closed`, with a scene test | S |

## Suggested order
1. Quick wins (≤ 1 day each): TI-40, TI-12, TI-10, TI-11, TI-24, TI-06.
2. In-run frame rate: TI-02 (biggest single cost), TI-03, then TI-04 (S6 pose cache), re-measuring after each.
3. Boot: TI-21, TI-22 / TI-23, then the TI-20 decision with the owner.
4. Memory: TI-30 clean measurement first (owner OK), then TI-31.
