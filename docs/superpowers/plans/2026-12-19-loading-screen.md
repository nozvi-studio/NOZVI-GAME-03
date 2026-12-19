# Loading Screen v2 + Desktop Portrait Frame Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the cream Boot loading screen with the approved v2 look (owner background, "Mango & Snake" logo image, gold bar led by the in-game mango rig) and keep the studio intro inside the portrait game column on desktop.

**Architecture:** `BootScene.preload()` becomes stage 1 (only the loading-screen assets). `create()` keeps today's synchronous session setup, then draws the v2 view and runs stage 2 (today's preload list) on the same loader, driving the bar from its `progress` event; when stage 2 completes the existing "fonts, hold, go to Home" exit runs. All layout maths is pure (`src/game/ui/loadingLayout.ts`) with numbers in `config/balance.json` `ui.loading`. The intro shell (`#intro`) is narrowed to the same column Phaser `FIT` produces, computed by a pure `frameWidth()`.

**Tech Stack:** TypeScript strict, Phaser 3.90, vendored Rigby2D 0.5.1 (`src/game/vendor/rigby2d/`), Vite, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-loading-screen-design.md` (LOAD-R1..R9, FRAME-R1..R4).

## Global Constraints

- Work in worktree `C:/Users/Admin/Desktop/Nozvi/NOZVI-GAME-03-SNAKE/wt-loading`, branch `feat/loading-screen` (from `version/v0.5`). `node_modules` is a junction to the main checkout: never run `npm install`.
- English only in code, comments, docs, commits. Conventional Commits. Requirement ID in each test name and a one-line comment at the main implementing function.
- No magic numbers: loading-screen numbers in `balance.json` `ui.loading`, colours in `src/game/uiTokens.ts`.
- Band / first-frame colour is `#083D42` = existing token `TOKENS.surface.marshDeep` (amends D4-P3-R3, owner-approved 2026-12-19).
- No new strings: the label keeps i18n key `boot.loading` (`bootView`).
- The Sniglet font is not shipped; the title is an image.
- Tests while working: `npx vitest run <file> --configLoader native --pool threads --maxWorkers 2`. Before each commit: `npm run typecheck`; before the final merge: full `npm test` then `npm run typecheck` (Windows flags as in STATUS "Known issues").
- Dev server only on a free port other than 5173 (e.g. `npx vite --port 5183 --strictPort --host 127.0.0.1`).

## Blast radius (GitNexus index is missing in this repo, `.gitnexus/` absent; located with grep)

- `BootScene` (LOW-MEDIUM): only started by `main.ts`; tests `tests/game/boot.test.ts` (calls `create()` with partial mocks, expects registry + launch synchronously), `tests/game/boardRigBoot.test.ts` (expects Boot `preload()` to queue mango/golden/orb rigs), `tests/game/snakeRig.test.ts` (boot preload of props). Session / registry order must stay as is.
- `bootRects` / `D3_BOOT` / `d3Logo` (LOW): Boot is their only runtime user besides `menuLayout.test.ts`; they stay (Home logo still uses `logoSpec`); Boot stops calling `bootRects`.
- `main.ts` `backgroundColor` (MEDIUM): first frame of every scene; asserted in `tests/game/dom/indexHtml.test.ts` (`'backgroundColor: TOKENS.d4.bg'`, `'background: #FAF9F5'`), which must be updated with D4-P3-R3's amendment.
- `src/boot.ts` `bootScale` (LOW): tests in `tests/game/boot/studioIntro.test.ts` keep passing (signature unchanged).
- `viewHeight` (LOW): moved to its own module and re-exported from `viewport.ts`, so `tests/game/viewport.test.ts` and other importers are untouched.

## Review Focus

1. Very wide or very short windows (e.g. 2560x600, 800x400): intro column = canvas column, stage scaled down, nothing clipped horizontally. -> Task 1 tests `frameWidth` at 2560x600 and 800x400.
2. Rig not in cache (non-WebGL, rig request 404, Reduce Motion in game settings): static mango appears, no throw. -> Task 3 `loadingMangoMode` table test + Task 4 scene test with no rig cache.
3. Stage 2 finishing instantly (everything cached on a revisit / no queued files): `complete` must still fire the exit exactly once. -> Task 4 test "LOAD-R8 leaves once when stage 2 has nothing to load".
4. Canvas heights 960 and 1200: bar, label and logo stay inside the canvas and do not overlap. -> Task 3 test at both heights.
5. Progress values outside 0..1 or NaN from the loader: mango x clamped to the bar. -> Task 3 `mangoX` test with -0.2, 1.4, NaN.

---

### Task 1: Portrait frame for the studio intro + dark first frame (FRAME-R1..R4, LOAD-R2 band)

**Files:**
- Create: `src/game/viewHeight.ts` (move the pure `viewHeight` here; imports only `./layout`)
- Modify: `src/game/viewport.ts` (`export { viewHeight } from './viewHeight';`, use it internally)
- Create: `src/game/boot/frame.ts`
- Modify: `src/boot.ts` (`updateBootScale` sets `--boot-frame-w` and scales the stage to the column)
- Modify: `src/game/boot/boot.css` (`#intro` becomes the centred column)
- Modify: `index.html` (page background `#083D42`)
- Modify: `src/game/main.ts` (`backgroundColor: TOKENS.surface.marshDeep`, comment `D4-P3-R3 amended 2026-12-19 (LOAD-R2)`)
- Test: `tests/game/boot/frame.test.ts`; Modify: `tests/game/dom/indexHtml.test.ts`

**Interfaces:**
- Produces: `frameWidth(w: number, h: number): number` in `src/game/boot/frame.ts`; `viewHeight(vw: number, vh: number): number` in `src/game/viewHeight.ts` (same behaviour as today).

- [ ] **Step 1: Write the failing tests** in `tests/game/boot/frame.test.ts`:
  - `FRAME-R1 portrait phone keeps the full width`: `frameWidth(390, 844)` is `390`; `frameWidth(360, 640)` is `360`.
  - `FRAME-R1 landscape laptop gets the canvas column`: `frameWidth(1440, 900)` is `900 * 540 / 960` (= 506.25); `frameWidth(2560, 600)` is `600 * 540 / 960`; `frameWidth(800, 400)` is `400 * 540 / 960`.
  - `FRAME-R1 column matches the Phaser FIT box`: for `[w,h]` in `[[1440,900],[390,844],[1024,1366]]`, `frameWidth(w,h)` equals `Math.min(w, h * 540 / viewHeight(w, h))`.
  - `FRAME-R3 intro stage scales to the column`: `bootScale(frameWidth(1440, 900), 900)` is `Math.min(506.25 / 390, 900 / 844)`.
  - In `indexHtml.test.ts`: replace the `#FAF9F5` / `TOKENS.d4.bg` expectations with `background: #083D42` and `backgroundColor: TOKENS.surface.marshDeep`; rename the case to mention `D4-P3-R3 amended (LOAD-R2)`.
- [ ] **Step 2: Run** `npx vitest run tests/game/boot/frame.test.ts tests/game/dom/indexHtml.test.ts --configLoader native --pool threads --maxWorkers 2` -> FAIL (`frame` module missing, old colours).
- [ ] **Step 3: Implement.** `viewHeight` moves verbatim to `src/game/viewHeight.ts`. `frameWidth` = `Math.min(w, h * WIDTH / viewHeight(w, h))`, with `WIDTH` from `../layout`; comment `// FRAME-R1 ...`. In `boot.ts`, `updateBootScale` computes `fw = frameWidth(innerWidth, innerHeight)`, sets `--boot-frame-w: ${fw}px` and `--boot-scale: bootScale(fw, innerHeight)`. In `boot.css`, `#intro` keeps `position: fixed; top: 0; bottom: 0` and uses `left: 50%; width: var(--boot-frame-w, 100vw); transform: translateX(-50%)` instead of `inset: 0`. The `#intro` fade transition still works (opacity only). `index.html`: `html, body { background: #083D42 }` with a comment `FRAME-R2 dark band from the first paint`. `main.ts`: `backgroundColor: TOKENS.surface.marshDeep`.
- [ ] **Step 4: Run** the same command plus `tests/game/boot/studioIntro.test.ts tests/game/viewport.test.ts` -> PASS; `npm run typecheck` -> no errors.
- [ ] **Step 5: Commit** `feat(boot): keep the studio intro in the portrait column; dark first frame (FRAME-R1..R4)`.

### Task 2: Loading-screen assets

**Files:**
- Create: `public/loading/bg.webp` (from `docs/design/mockups/load/loading-bg.png`)
- Create: `public/loading/logo.png` (transparent wordmark)
- Create: `tools/art/export-loading-logo.html` (the title SVG + script from the mockup, transparent page, `?export=1`; kept so the logo can be re-exported)

- [ ] **Step 1: Background.** Convert with Pillow: same pixel size (941x1672), WebP quality 82, `python -I -c "..."`. Expected size 60-160 KB; if above 160 KB lower quality to 75.
- [ ] **Step 2: Logo.** Copy the mockup's title `<svg>` and its building script into `tools/art/export-loading-logo.html` with `body { background: transparent }`, title width 930 CSS px. Load Sniglet from Google Fonts **only in this tool page** (never in the game). Render with headless Chrome over http (`python -m http.server` from the repo root, port other than 5173) using `--default-background-color=00000000 --virtual-time-budget=6000`, then crop to the alpha bounding box with Pillow and save `public/loading/logo.png`. Check: width 900-960 px, transparent corners (alpha 0 at `(0,0)`), opaque white ring visible.
- [ ] **Step 3: Commit** `feat(boot): loading screen v2 background and logo assets`.

### Task 3: Loading layout, config and tokens (pure) (LOAD-R3..R6, LOAD-R9)

**Files:**
- Modify: `config/balance.json` (`ui.loading`), `src/core/balance.ts` (type + validator entries next to `fontLoadTimeoutMs`)
- Modify: `src/game/uiTokens.ts` (`TOKENS.loading`)
- Create: `src/game/ui/loadingLayout.ts`
- Test: `tests/game/loadingLayout.test.ts`; update `tests/core/` balance tests only if they pin the `ui` key list.

**Interfaces:**
- Produces:
  - `balance.ui.loading: { logoTop: number; logoWidth: number; barTop: number; barWidth: number; barHeight: number; barBorder: number; barShadow: number; labelGap: number; labelFont: number; mangoSize: number; mangoLift: number; rigBox: number }` with values `logoTop 0.16, logoWidth 0.86, barTop 0.64, barWidth 0.74, barHeight 0.0667, barBorder 0.0077, barShadow 0.0103, labelGap 0.0564, labelFont 0.0513, mangoSize 0.246, mangoLift 0.02, rigBox 268`. `logoTop`/`barTop` are fractions of canvas height; the others except `rigBox` (skeleton units, from `public/rigs/mango/mango.json` `skeleton.width`) are fractions of canvas width (mockup px / 390). Validators: fractions `'prob'`, `rigBox` `'num+'`.
  - `TOKENS.loading = { band: TOKENS.surface.marshDeep, track: '#0A343B', border: '#FFFFFF', shadow: '#073238', fill: ['#FFE45E', '#FFC800', '#F59F00'], gloss: 'rgba(255,255,255,0.45)', stripe: 'rgba(255,255,255,0.16)', label: '#FFFFFF', labelShadow: '#0A3E44' }` (reference `surface.marshDeep` the way the file already references shared values; if `tests/game/tokenGuard.test.ts` requires every token to be read, Task 4 reads them all).
  - `type LoadingCfg = Balance['ui']['loading']`
  - `interface LoadingLayout { logo: { cx: number; top: number; w: number }; bar: { x: number; y: number; w: number; h: number; border: number; shadow: number }; label: { cy: number; font: number }; mango: { size: number; lift: number; rigScale: number } }`
  - `loadingLayout(w: number, h: number, cfg: LoadingCfg): LoadingLayout`
  - `coverScale(imgW: number, imgH: number, w: number, h: number): number` (= `Math.max(w / imgW, h / imgH)`)
  - `mangoX(bar: LoadingLayout['bar'], fill: number): number` (fill clamped to 0..1, NaN -> 0)
  - `loadingMangoMode(webgl: boolean, reducedMotion: boolean, rigLoaded: boolean): 'rig' | 'static'`

- [ ] **Step 1: Write the failing tests** (`tests/game/loadingLayout.test.ts`, cfg from `parseBalance(json).ui.loading`):
  - `LOAD-R3 logo centred at 16% height, 86% width`: `loadingLayout(540, 960, cfg).logo` equals `{ cx: 270, top: 153.6, w: 464.4 }` (toBeCloseTo).
  - `LOAD-R4 bar 74% wide centred at 64% height`: at `(540, 960)` `bar.w` ≈ `399.6`, `bar.x` ≈ `70.2`, `bar.y` ≈ `614.4`, `bar.h` ≈ `36.0`.
  - `LOAD-R3/R4 fits 960 and 1200 canvases`: for `h` in `[960, 1200]`, `label.cy + label.font < h` and `bar.y > logo.top + 0.3 * h` (title block above the bar).
  - `LOAD-R5 mango rides the fill edge`: with the 960 layout, `mangoX(bar, 0)` = `bar.x`, `mangoX(bar, 0.5)` = `bar.x + bar.w / 2`, `mangoX(bar, 1)` = `bar.x + bar.w`; `mangoX(bar, -0.2)` = `bar.x`; `mangoX(bar, 1.4)` = `bar.x + bar.w`; `mangoX(bar, NaN)` = `bar.x`. `mango.rigScale` = `mango.size / 268`.
  - `LOAD-R2 cover scale never stretches`: `coverScale(941, 1672, 540, 960)` = `Math.max(540/941, 960/1672)`; `coverScale(941, 1672, 540, 1200)` = `1200/1672`.
  - `LOAD-R6 mango mode`: `rig` only for `(true, false, true)`; every other of the 8 combinations is `static`.
- [ ] **Step 2: Run** `npx vitest run tests/game/loadingLayout.test.ts --configLoader native --pool threads --maxWorkers 2` -> FAIL.
- [ ] **Step 3: Implement** config keys + schema, tokens, and `loadingLayout.ts` (pure, no Phaser import; one-line `// LOAD-R3..R6` comments). `bar.h = barHeight * w` etc.; `label.cy = bar.y + bar.h + labelGap * w + label.font / 2`; `mango.lift = mangoLift * mango.size`.
- [ ] **Step 4: Run** the test + `tests/core` balance tests -> PASS; `npm run typecheck` -> OK.
- [ ] **Step 5: Commit** `feat(boot): pure loading layout, config and tokens (LOAD-R3..R6, LOAD-R9)`.

### Task 4: BootScene two-stage load and v2 view (LOAD-R1..R8)

**Files:**
- Modify: `src/game/scenes/BootScene.ts`
- Create: `src/game/ui/loadingBar.ts` (Phaser widget for the bar)
- Test: `tests/game/boot.test.ts`, `tests/game/boardRigBoot.test.ts`, new `tests/game/bootLoading.test.ts`

**Interfaces:**
- Consumes: Task 3 (`loadingLayout`, `coverScale`, `mangoX`, `loadingMangoMode`, `TOKENS.loading`, `balance.ui.loading`), Task 2 asset paths `loading/bg.webp`, `loading/logo.png`, existing `items/mango.png`, `BoardRigLayer.preload(scene, kinds)`, `bootView(progress)`, `reduceMotion()`.
- Produces (BootScene):
  - texture keys `'loading-bg'`, `'loading-logo'`, `'loading-mango'`
  - `preload(): void` = stage 1: the three images + `BoardRigLayer.preload(this, ['mango'])`
  - `queueGameAssets(): void` = today's preload list unchanged (`preloadSkins`, `preloadHudIcons`, `SnakeRig.preloadProps`, `HazardRigLayer.preload`, `BoardRigLayer.preload(this, PICKUP_KINDS)`); mango is skipped by `loadedKinds`
  - `create(): void` = today's synchronous session block first (unchanged order), then `buildView()` when `this.add` exists, then stage 2: if `this.load?.start` exists: `queueGameAssets()`, `load.on('progress', setProgress)`, `load.once('complete', leave)`, `load.start()`; otherwise `leave()` directly
  - `private leave(): void` = today's font wait + `bootHoldMs` + equipped-skin check + `goTo` (runs once; guard with a flag)
  - `loadingBar(scene: Phaser.Scene, bar: LoadingLayout['bar']): { set(fill: number): void; destroy(): void }` in `loadingBar.ts`

- [ ] **Step 1: Write / update the failing tests.**
  - `boardRigBoot.test.ts`: for Boot, call `scene.preload(); (scene as BootScene).queueGameAssets();` and keep the same expectation (mango, golden, orb queued once each); add `LOAD-R1 Boot stage 1 queues only the mango rig` asserting `preload()` alone queues exactly `['rig/mango', 'rigs/mango/mango.json', 'rigs/mango/mango.atlas']` among board rigs and loads images `loading-bg`, `loading-logo`, `loading-mango`.
  - `boot.test.ts`: existing cases keep their assertions; give mocks that have a `load` an `on() {}`, `once(e, cb)` that calls `cb` for `'complete'`, `start() {}`.
  - `bootLoading.test.ts` (harness from `tests/support/scene`):
    - `LOAD-R1 bar and label follow stage 2 progress`: emit progress `0.5` -> bar `set(0.5)` called and label text is `t('boot.loading', { n: 50 })`.
    - `LOAD-R5 mango sits on the fill edge`: after progress `0.5` the mango object's `x` equals `mangoX(layout.bar, 0.5)`.
    - `LOAD-R6 static mango without a cached rig`: with `cache.custom.rigby2d.get` returning `undefined`, `add.rigby` is not called and `add.image(…, 'loading-mango')` is.
    - `LOAD-R6 static mango when in-game Reduce Motion is on`: save with `settings.reducedMotion: true` -> no `add.rigby`.
    - `LOAD-R8 leaves once when stage 2 has nothing to load`: `start()` fires `complete` synchronously twice -> `scene.start('Home')` called once.
- [ ] **Step 2: Run** `npx vitest run tests/game/boot.test.ts tests/game/boardRigBoot.test.ts tests/game/bootLoading.test.ts tests/game/snakeRig.test.ts --configLoader native --pool threads --maxWorkers 2` -> new cases FAIL.
- [ ] **Step 3: Implement.**
  - View order (depth low -> high): camera background `TOKENS.loading.band`; `loading-bg` image centred with `coverScale`; `loading-logo` image, origin `(0.5, 0)`, scaled to `logo.w`; `loadingBar`; mango; label (`FONT_UI`, weight 900, `label.font` px, `TOKENS.loading.label`, shadow `(0, 2 * w/390, labelShadow)`).
  - `loadingBar`: `Graphics` for shadow (`roundedRect` offset `shadow`, colour `shadow`), border (`border` colour) and track; the fill is a `CanvasTexture` `'loading-bar-fill'` painted once with a 2D-canvas vertical 3-stop gradient (`TOKENS.loading.fill`), the gloss strip and 45° stripes, shown as an `Image` cropped with `setCrop(0, 0, fill * innerW, innerH)`. A square cut at the fill's leading edge is fine (the mango covers it).
  - Mango: `loadingMangoMode(renderer is WEBGL, reduceMotion(), rig cached)`; `'rig'` -> `this.add.rigby(x, y, 'rig/mango', 'idle', true).setScale(rigScale)`; `'static'` -> `this.add.image(x, y, 'loading-mango').setDisplaySize(size, size * 152 / 202)` (keep the PNG's aspect from its own frame size, not the literal). `y = bar.y + bar.h / 2 - lift`. `setProgress` moves it to `mangoX(bar, fill)`.
  - Phaser destroys the scene's game objects on shutdown; the `rig/mango` cache entry is not removed (LOAD-R8).
  - Delete Boot's use of `bootRects`, `d3Logo`, `progressBar`, `D3_BOOT`, `drawThenSwap` (leave those exports in place for their other users / tests).
- [ ] **Step 4: Run** the Step 2 command -> PASS; `npm run typecheck` -> OK.
- [ ] **Step 5: Commit** `feat(boot): loading screen v2 with two-stage load and the mango rig (LOAD-R1..R8)`.

### Task 5: Docs, real-frame check, full verification

**Files:**
- Modify: `docs/CODEMAP.md` (app bootstrap row: `boot/frame.ts`, `viewHeight.ts`; Boot / ui row: `loadingLayout.ts`, `loadingBar.ts`, `public/loading/`), `docs/README.md` (rows LOADING-V2 spec + this plan; mark the D4-P3 row's first-frame note), `docs/DECISIONS.md` (2026-12-19: title "Mango & Snake" on the loading screen only, Sniglet as a logo image not a shipped font; loading screen v2 approach A; D4-P3-R3 amended to `#083D42`), `docs/superpowers/specs/2026-11-23-d4-p3-characters-and-home.md` (one line under D4-P3-R3: amended by LOAD-R2), `CHANGELOG.md` `[Unreleased]`, `docs/STATUS.md`.

- [ ] **Step 1: Real frames.** Start Vite on a free port (not 5173). With `node tools/qa/shot.mjs` capture: `size:390,844,2` + `go:http://127.0.0.1:<port>/` at ~9 s (loading v2 visible) and ~3 s (intro); `size:360,640,2`; `size:1440,900,1` (intro and loading both inside the centred column, dark bands, no full-width background). Add `?skipSplash=1` captures for the loading screen directly. Expected: matches `docs/design/mockups/load/loading-screen.png` (logo, bar, mango on the fill edge, label), no console errors.
- [ ] **Step 2: Independent visual review** (project rule): a fresh reviewer compares the captures with the mockup and the spec; fix anything it confirms.
- [ ] **Step 3: Docs** as listed above (English, docs map + CODEMAP in the same branch).
- [ ] **Step 4: Full verification** sequentially: `npm test` (Windows flags) then `npm run typecheck` -> both pass.
- [ ] **Step 5: Commit** `docs(boot): loading screen v2 docs, decisions and status`; then merge into `version/v0.5` with `git merge --no-ff` per AGENTS §6 after the owner looks at the frames.
