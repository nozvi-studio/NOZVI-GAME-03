# Loading screen v2 + portrait frame on desktop - design

**Status:** Approved by the owner in chat, 2026-12-19 (Vietnamese conversation; summary in English here).
**Mockup (source of the look):** `docs/design/mockups/load/loading-screen.html` + `loading-screen.png`, background `loading-bg.png` (owner-supplied; it is the image the owner signed off as final, renamed from `image copy.png`).
**Requirement IDs:** LOAD-R1..R10 (loading screen), FRAME-R1..R4 (portrait frame on desktop).

## 1. Intent

After the Nozvi studio intro the player sees the game's own loading screen, in the new look the owner approved: owner background (tone-on-tone snake / mango / marble pattern on deep teal), the title "Mango & Snake" in Sniglet, and a gold progress bar led by the in-game mango rig. The owner also wants the game to stay a portrait phone screen when played in a laptop browser: the studio intro and the loading screen must sit in the same centred portrait column as every other screen (the owner pointed at Home on a 1440x900 window as the target), never full window width.

Why: first impression on web / desktop playtests should look like the phone game, and the loading screen should carry the brand look instead of the old cream D4 Boot.

## 2. Current state (2026-12-19, `version/v0.5`)

- `index.html` -> `src/boot.ts`: the studio intro (`#intro`, `position: fixed; inset: 0`) holds 8 s (tap skips), then the game module is imported; the intro fades out when the game posts `GAME_BOOTED_EVENT`.
- The intro stage is a 390x844 box scaled by `bootScale(innerWidth, innerHeight)`, but the intro **background fills the whole window** (it is the only screen that does).
- Phaser runs `Scale.FIT` + `CENTER_BOTH` with a 540 x `viewHeight()` canvas (960..1320, `src/game/viewport.ts`), so on a landscape window every Phaser / DOM screen is already a centred portrait column with coloured page bands (`setBandColor`).
- `BootScene` is the loading screen today: cream `TOKENS.d4.bg`, `d3Logo` "MANGO SNAKE", `progressBar` and "Loading... N%" (`bootView`, i18n key), driven by the Phaser loader `progress` event. It preloads skins, HUD icons, snake props, hazard rigs and the board pickup rigs (`BoardRigLayer.preload(this, PICKUP_KINDS)`, which includes `rig/mango` = `public/rigs/mango/`).

## 3. Goals

- G1 New loading look in the real game, matching the mockup (LOAD-R1..R9).
- G2 Studio intro and loading screen stay inside the portrait column on desktop (FRAME-R1..R4).
- G3 Progress shown is the real asset-loading progress (no fake timer).

Non-goals: renaming the game anywhere else (Home logo stays "MANGO SNAKE", `<title>` stays) - a separate owner decision; changing the studio intro's own look or timing; a device-frame (bezel) look on desktop (owner chose the plain column, option a).

Anti-goals: a loading screen that pops in late (blank / cream flash before the new look); a mango that is not the game's own rig art; anything stretching to the window width on desktop.

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | Restyle `BootScene` in Phaser. Two-stage load: stage 1 loads only the loading-screen assets (background, logo image, mango rig); stage 2 is today's preload, drawn with the new view and the real progress. | Reuses the existing scene, progress events, i18n text and the `FIT` portrait frame for free; the rig runs on the game's own Rigby2D plugin. Stage 1 is a short moment with no progress shown (dark teal frame). |
| B | DOM overlay mounted by `src/boot.ts` before the game module loads (like the HTML mockup). | Shows earlier, but the rig cannot run before Phaser exists (static mango, then a swap), progress for the module import is unknown, and a second frame-fitting system is needed. |
| C | Hybrid: DOM title / bar over a Phaser canvas that only draws the rig. | Two layers to keep aligned for one small screen; most moving parts. |

A was picked (owner approved the direction; lead call on the how).

## 5. Loading screen rules (LOAD)

- **LOAD-R1** Boot stage 1 loads only: `loading-bg` (owner background), `loading-logo` (title image), the mango rig (`rig/mango`, same files as `src/game/art/boardRig.ts`) and the static fallback `public/items/mango.png`. When stage 1 completes, the view is drawn and stage 2 (everything Boot loads today) starts; the bar and "Loading... N%" follow stage 2's `progress` event (0..1).
- **LOAD-R2** Background: `loading-bg` drawn to cover the canvas (scale to fill, centred, cropped; never stretched). Camera background and page band `#083D42` (`--bg-outer-bottom`) so no cream frame shows before or around it. **Amends D4-P3-R3 (owner-approved 2026-12-19):** the Phaser game-level `backgroundColor` in `src/game/main.ts` changes from cream `TOKENS.d4.bg` to `#083D42` (a token), so the first canvas frame matches the loading screen and the page band instead of the old cream D4 DOM background. Update the D4-P3 spec / DECISIONS note in the same branch.
- **LOAD-R3** Title: one image of the stacked "Mango" / "&" / "Snake" wordmark exported from the mockup at 2x (Sniglet 800, gold / white / green fills, `#0A3E44` line, white sticker ring, `#073238` hard drop, gloss band). The font file is **not** shipped; the image is the logo. Placed horizontally centred, top at about 19% of the canvas height (measured on the mockup), width about 86% of the canvas width (mockup proportions).
- **LOAD-R4** Bar: pill track `#0A343B`, white 3 px border (scaled), hard bottom shadow `#073238`, fill gold gradient `#FFE45E` -> `#FFC800` -> `#F59F00` with the white gloss strip `rgba(255,255,255,0.45)` and soft diagonal stripes, as in the mockup (style guide §6.2). Width about 74% of the canvas, top at about 64% of the canvas height.
- **LOAD-R5** The mango rig plays its `idle` loop and sits on the fill's leading edge (its centre follows `x = barLeft + fill * barWidth`, vertically centred on the bar, slightly raised as in the mockup), drawn above the bar. Size about 96 CSS px at a 390-wide frame (mockup).
- **LOAD-R6** Fallback: with Reduce Motion on, or a non-WebGL renderer, or if the rig fails to load, the static `items/mango.png` (with its own sparkles) is used at the same place and size, no animation. Lead call (plan): the view is drawn in `create()` right after the existing synchronous save / session block has applied the saved settings (`setDisplaySettings`), so `reduceMotion()` (in-game toggle merged with the OS) is already known and no swap is needed. The save / session order in `create()` does not change.
- **LOAD-R7** Label under the bar: today's i18n text (`bootView` key, "Loading... N%" and its 10 translations), Nunito 900, white, `0 2px 0 #0A3E44` shadow. No new strings.
- **LOAD-R8** Leaving Boot is unchanged (font wait, `bootHoldMs`, equipped-skin texture check, fade to Home / ArtPreview). The rig object is destroyed when Boot shuts down; the `rig/mango` cache entry stays for the board.
- **LOAD-R10** (owner request 2026-12-19, after trying the build: "too fast") The loading screen stays at least `balance.ui.loading.minShowMs` (2500 ms). The bar shows the slower of the real load progress and the elapsed share of that time (`shownProgress`), so it never runs ahead of the real load; Boot leaves only when the real load is complete **and** the bar has reached 100%. `0` turns the minimum off.
- **LOAD-R9** All loading-screen numbers (proportions, sizes, rig scale, colours not already tokens) live in config / tokens, not as literals in the scene (AGENTS §6).

## 6. Portrait frame on desktop (FRAME)

- **FRAME-R1** The studio intro is shown inside the same portrait column as the game canvas: column width = `min(window width, window height x 540 / viewHeight(w, h))`, full window height, horizontally centred (same box Phaser `FIT` produces). On a portrait phone this is the full screen, so phones see no change.
- **FRAME-R2** Outside the column, from the very first paint, the page is the dark band colour `#083D42` (in `index.html` inline CSS, replacing the cream `#FAF9F5` page background), so intro -> loading -> Home share one frame colour. Later screens keep setting their own band colour as today.
- **FRAME-R3** (dropped 2026-12-24: the picture fills the column, there is no stage to scale.)
- **FRAME-R4** The column follows window resizes (same as the existing `resize` listener).

### Studio picture and .env (owner 2026-12-24, replaces the animated studio intro)
- **SPLASH-R1** One still picture (owner art) fills the column from the first paint; only its plain background is cut on other screen shapes.
- **SPLASH-R2** It stays `VITE_SPLASH_MS` (1500) after it has loaded, also under Reduced Motion. The game loads behind it; the picture leaves when its time is over and the game has booted. A tap ends the hold. A picture that fails to load does not stop the game.
- **SPLASH-R3** The Android start window and the empty page have the picture's edge colour `#EEE0E0`, also on a phone in dark mode.
- **ENV-R1** Version, version code, the two links, the support address and the splash time come from `.env`; no other file repeats them.
- **ENV-R2** A missing or wrong value stops the build and names the variable. Only the splash time has a default.
- **ENV-R3** The Android version name and code come from the same `.env`.
- **ENV-R4** `.env` stays on the machine, `.env.example` is in git. Nothing secret goes in: `VITE_` values are readable in the app. Tests use fixed values from `vitest.config.ts`.

## 7. What changes (expected touch list; the plan checks blast radius)

- `src/game/scenes/BootScene.ts` (two-stage preload, new view), `src/game/flow/bootView.ts` (unchanged contract unless needed), `src/game/ui/menuLayout.ts` / `menuMetrics.ts` (boot rects), possibly a small pure `loadingLayout.ts` for LOAD-R3..R5 maths (unit-tested).
- `src/boot.ts` (`bootScale` from the column), `src/game/boot/boot.css` (`#intro` column), `index.html` (page background).
- New assets: `public/ui/loading-bg.webp` (from the owner PNG, WebP), `public/ui/loading-logo.png` (or WebP with alpha).
- Docs: CODEMAP rows (Boot, app bootstrap), docs map row for this spec, DECISIONS (title font Sniglet as logo image; loading look; frame colour), CHANGELOG, STATUS.

## 8. Testing

- Unit (Vitest, IDs in names): column maths (`FRAME-R1`, landscape / portrait / square), `bootScale` on the column (`FRAME-R3`), loading layout maths (`LOAD-R3..R5`, 960 and 1200 canvas heights), mango x from progress (`LOAD-R5`), fallback choice (`LOAD-R6`).
- Real frames over http (`tools/qa/shot.mjs`): 1440x900 (intro and loading inside the column, no full-width background), 390x844 and 360x640 (loading look vs mockup), Reduce Motion (static mango). Independent visual review before the owner sees it (project rule).

## 9. Left to the builder

Exact rig scale / offset to match the mockup, the export method for the logo image (Chrome headless render of the mockup SVG is fine), WebP quality for the background (aim 60-120 KB), and whether the bar is a new small widget or an extension of `progressBar`.
