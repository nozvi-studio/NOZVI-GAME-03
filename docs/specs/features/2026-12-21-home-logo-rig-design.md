# Home logo rig + new Loading logo (LOGO-R1..R10)

**Status:** Approved by the owner 2026-12-21 (chat). **Milestone:** v0.5. **Branch:** `feat/home-logo-rig` (from `version/v0.5`).
**Source assets:** owner-approved logo from `rigby-animal-kit` (handoff `animation-lab/qa/logo/HANDOFF.md`, commit `82b93e9`), copied byte-exact with sha256 checked: rig `public/rigs/logo/{logo.json,logo.atlas,logo.png}`, static image `public/ui/logo/Logo.png` (1774 x 887 RGBA). Lab references: `animation-lab/qa/logo/spec.md`, `src/studies/logoRig/model.ts`, `src/studies/logoRig/study.ts`, `tests/logoRig.test.ts`.

## Owner decisions (2026-12-21)
- Port the animated logo to Home with the lab playback rules (approved in the lab).
- The Loading screen also uses the NEW logo, as a static image; the old logo (`public/loading/logo.png`) is removed completely.
- The 1.1 MB source PNG stays byte-exact as the source; a lighter WebP derived from it (resize only, no content change) is what the game loads.

## Rules
- **LOGO-R1 Derived image.** `tools/art/logoImage.py` makes `public/ui/logo/logo.webp` from `assets/raw/logo/Logo.png` (moved out of `public/` 2026-12-23, so it no longer ships): width `LOGO_WEBP_W` = 720 px (keeps 2:1), WebP quality 90, alpha kept. The script is the only way the file is made; the source PNG is never edited.
- **LOGO-R2 Loading logo.** `BootScene` stage 1 loads `ui/logo/logo.webp` instead of `loading/logo.png`; it is drawn at the same layout width (`L.logo.w`), height follows the 2:1 ratio. The loading layout must still fit (logo, bar, labels) at 360x640 and 540x1200; adjust only the logo block's height in the boot layout if needed. `public/loading/logo.png` is deleted and nothing references it.
- **LOGO-R3 Home slot.** `.d4-home-logo` becomes a fixed 2:1 slot (same width as today, about 250 px) holding the static `logo.webp` image as its fallback; the image fills the slot (`object-fit: contain`).
- **LOGO-R4 Live rig.** `MetaBgScene` loads the `logo` rig (key `logo`, `rigs/logo/logo.json` + `.atlas`) and draws it on its overlay camera (`heroCam`) inside the Home slot rect: centre of the slot, scale = slot width in canvas px / 887 (the rig box is 887 x 443.5 units, origin at its centre). It follows the slot every frame like the meta hero (resize, scroll, layout changes).
- **LOGO-R5 Fallback.** While the rig is not loaded, failed to load or WebGL is off, the static image shows (Reduce Motion: see R8). When the rig is live in the slot, the static image is hidden (visibility, the slot keeps its size). Never both visible, never neither.
- **LOGO-R6 Playback.** Pure model `src/game/art/logoRigModel.ts` ported from the lab `model.ts` (durations intro 3.0 s, loop 4.0 s, tap 1.6 s; `TAP_MIX` 0.2 s; `startIntro`, `requestTap`, `stepLogo`; study-only helpers `toggleLoopOnly` / `describeLogoBeat` are not ported). Durations and mix live in `config/balance.json` `ui.logoRig` and are validated. Each Home entry plays `intro` once, then `loop` forever (intro ends exactly on loop t = 0, mix 0).
- **LOGO-R7 Tap.** A tap / click on the logo slot while `loop` plays mixes 0.2 s into `tap`; when `tap` ends, `loop` restarts at t = 0. Taps during `intro` or `tap` are ignored. The slot is a button-like control for accessibility (`role="img"` with the game name as label is kept; the tap is a pointer nicety, no keyboard action needed).
- **LOGO-R8 Reduce Motion.** With Reduce Motion (app setting or OS): no intro, no tap, and the static image shows (the meta background, and with it the rig, is off under Reduce Motion). The scene keeps a defensive still-frame path (first frame of `loop`) in case it is ever live while reduced.
- **LOGO-R9 Lifecycle.** The logo rig is only shown while Home is mounted; leaving Home hides it (and stops stepping); entering Home again restarts at `intro`. No work on other screens or during a run (MetaBgScene sleeps in GameScene as today).
- **LOGO-R10 No overlap.** Nothing in the DOM may paint over the logo slot (the rig is under the DOM).

## Architecture
- `src/game/art/logoRigModel.ts` (pure) + `logoPlacement(slotRect, canvasRect, camW, camH)` returning `{ visible, x, y, scale }` in camera px (pure, tested).
- `MetaBgScene`: preload the rig with the existing Rigby2D loader (same API as the lab study: `load.rigby(key, json, atlas)`, `add.rigby(...)`); `setLogoSlot(slot | null)`, `tapLogo()`, `isLogoLive()`; a `META_LOGO_LIVE_EVENT` like `META_HERO_LIVE_EVENT`.
- Bridge port `metaLogo?: { setSlot(slot: { readRect(): DOMRect } | null): void; tap(): void }` on the UI bridge (like `metaHero`), wired in `main.ts` / the scene glue the same way.
- `homeScreen.ts`: binds the slot on mount, clears it on unmount, forwards taps; `uiHost` toggles the static image visibility on the live event (like the hero portrait).

## Out of scope
Results / other screens, sounds for the logo (none yet), editing the rig.

## Tests
Unit: model (intro -> loop handover, tap accepted only in loop, tap -> loop t = 0, reduced motion), placement maths, balance validation, Home slot binding / unbinding and tap forwarding (happy-dom), static image toggling on the live event, Boot loads `ui/logo/logo.webp` and nothing references `loading/logo.png`, derived WebP exists at 720 px wide. Owner checks the motion on the device (no frame captures in this round); the lead measures the slot / rig placement in Chrome.
