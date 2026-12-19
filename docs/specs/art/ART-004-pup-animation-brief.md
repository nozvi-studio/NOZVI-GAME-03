# ART-004 — Pup (`pup`) Rigby2D Animation Brief

- **Status:** Draft v1 (2026-11-27) · Ready for Rigby2D / Spine 4.2 authoring
- **Skin ID:** `pup` (Common skin, 300 coins, slot #3 in `balance.skins.order`; `SKIN_EFFECTS.pup = { eat: false, trail: false }`)
- **Runtime target:** Rigby2D (`rigby2d-phaser-0.5.1.mjs`, Spine 4.2.0 JSON + `.atlas` + `.png`) consumed by `src/game/art/snakeRig.ts` and `src/game/art/snakeRigModel.ts`
- **Reference rigs:** `public/rigs/snake/`, `public/rigs/ginger/`, `public/rigs/tuxedo/`
- **Style & anchor sources:** `docs/specs/art/ART-001-character-coordinate-system.md`, `docs/design/mango_snake_art_direction_style_tokens.md`, `src/game/art/skins.ts`
- **Cross-referenced requirements:** `ANIM-SNAKE-R1..R13`, `ANIM-CAT-R1..R6`
- **Brief requirements:** `ANIM-PUP-R1..R8` (Section 6)

---

## 1. Required Clip Contract (Drop-In Compatibility)

`src/game/art/snakeRigModel.ts` defines a single shared clip contract (`SNAKE_RIG_ANIMS`) for every rigged skin. The `pup` rig **must** export all six clip names verbatim so it drops into `RIGGED_SKINS` / `SKIN_RIG_REGISTRY` with no state-machine or playback-logic changes (`ANIM-PUP-R1`, `ANIM-SNAKE-R1..R4`, `ANIM-CAT-R1`).

| Clip name | Context | Playback mode | Proposed `pup` duration | Reference durations (`snake` / `ginger` / `tuxedo`) | Triggered by |
|---|---|---|---|---|---|
| `idle` | Gameplay & Meta | **Loop** (always) | **2400 ms** (`2.40 s`) | `2.00 s` / `3.20 s` / `4.20 s` | Default board state; Home, Characters, Loadout hero slots |
| `eat` | Gameplay | **One-shot** → auto-returns to `idle` | **800 ms** (`0.80 s`) | `0.74 s` / `0.90 s` / `1.20 s` | Eating a mango on the board (synced with `mango` + `eat_burst` props) |
| `dead` | Gameplay & DeathCard | **One-shot** → **holds final frame** | **1350 ms** (`1.35 s`) | `1.35 s` / `1.40 s` / `1.80 s` | Run-over collision on board and centered hero on DeathCard (`ANIM-SNAKE-R13`) |
| `poke` | Meta | **One-shot** → auto-returns to `idle` | **550 ms** (`0.55 s`) | `0.50 s` / `0.50 s` / `0.80 s` | Tapping the hero on Home or Characters screen (`ANIM-SNAKE-R11`) |
| `celebrate` | Meta | **One-shot** or **Loop** (`opts.loop === true`) | **720 ms** (`0.72 s`) | `0.67 s` / `0.67 s` / `1.05 s` | Buying/equipping `pup` on Characters; **loops** on Results new-best gold reveal (`ANIM-SNAKE-R11`) |
| `denied` | Meta | **One-shot** → auto-returns to `idle` | **480 ms** (`0.48 s`) | `0.43 s` / `0.52 s` / `0.80 s` | Trying to buy `pup` with insufficient coins (`ANIM-SNAKE-R11`) |

### Timing & Clock Rules
- **External clock (`ANIM-SNAKE-R1`):** `SnakeRig` sets `rig.timeScale = 0` and writes `tracks[0].time = state.timeMs / 1000` each frame using durations from `config/balance.json` (`ui.snakeRig.skins.pup`). Every clip's authored JSON duration **must match** its configured `*Ms` value (`±0.001 s`), otherwise looping clips will hitch and one-shots will truncate or freeze early (`ANIM-PUP-R2`).
- **No extra clips required:** The runtime only plays the 6 names in `SNAKE_RIG_ANIMS`. Do not rename, capitalize, or prefix them (e.g., use `idle`, not `pup_idle`).
- **Explicit slot resets at `t = 0`:** Because `SnakeRig.play()` switches tracks with `mix = 0`, every clip **must** key every mutable slot (`eye_l`, `eye_r`, `mouth`, `mouth_lip`, `tongue`, `blush_l`, `blush_r`, `star_l`, `star_r`, `dizzy_star_0..2`) at `t = 0` so no attachment from a previous clip leaks through.
- **Asset packaging:** Export to `public/rigs/pup/pup.json` (Spine `4.2.0` JSON), `public/rigs/pup/pup.atlas` (`filter:Linear,Linear`), and `public/rigs/pup/pup.png` (`1024×1024` single page, matching `snake`/`ginger`/`tuxedo`). Cache key convention: `rig/pup`.

---

## 2. Character Personality & Visual Style (`pup` vs Existing Rigs)

### Personality Contrast Across Rigged Skins
| Skin | Archetype | Tempo | Signature silhouette & motion cues |
|---|---|---|---|
| `snake` | Cheeky mascot | Snappy (`2.0 s` idle) | Smooth round head, quick forked-tongue flicks, bright sparkles |
| `ginger` | Sleepy cozy cat | Relaxed (`3.2 s` idle) | Pointy ears, big lazy yawn in `idle`, snot bubble in `dead` |
| `tuxedo` | Cool aloof cat | Unhurried (`4.2 s` idle) | Pointy ears, half-lidded glare, single-eye wink, flat deadpan mouth |
| **`pup`** | **Playful eager puppy** | **Bouncy & upbeat (`2.4 s` idle)** | **Soft floppy ears with pendular lag, happy panting tongue, bouncy bob, eager chomp** |

### Modern Cute / D4 Style Rules (`mango_snake_art_direction_style_tokens.md` + `ART-001`)
- **Chunky geometric & glossy:** Soft rounded-square chibi head silhouette, thick uniform tinted outlines, one crisp curved glossy highlight on the upper-left crown (`#FFFFFF` / soft alpha), readable instantly at `24–40 px` on the board and sharp at `124–200 px` on Home, Characters, and DeathCard.
- **No pure black (`#000000`):** Always use tinted dark brown outlines and deep espresso pupils matching `src/game/art/skins.ts`.
- **Palette (authoritative from `src/game/art/skins.ts`):**
  - Head outline: `#8A5A30` (body outline in-game: `#6B4423`) — ~`2 px` on the 48-unit grid (~`8–9 px` at 200-unit rig scale, round joins)
  - Face fill: `#F4D9AE` (top) → `#E9C48F` (bottom), crown `#FBE8C8`, lower shade `#E2BC84`
  - Floppy ears: outer `#A86D3E`, inner `#C98E5C`
  - Muzzle: `#FFF7EA` (cream snout patch)
  - Nose: `#5C3A1E` (cute rounded-triangle button nose)
  - Pupils: `#17261B` with crisp `#FFFFFF` catchlight dot
  - Cheeks / blush: `#FF8FA3`
  - Tongue: `#E5484D` (bright rosy pink-red)
  - **No leaf, stem, or mango** on the head (`ART-001` §3).
- **Note on tail wag:** Like `snake`, `ginger`, and `tuxedo`, the Rigby2D asset is a **head-only** rig. In gameplay, the spotted body and wagging tail are rendered procedurally by Phaser using `pup`'s highest-in-cast wag parameters (`marking: 'spots'`, `wagFreq: 14.5`, `wagAmpFrac: 0.139` in `src/game/art/skins.ts`). The head rig conveys that same high-energy wag through upbeat vertical bobbing, slight playful head rocking (`±3°–6°`), and lively floppy-ear follow-through (`ANIM-PUP-R5`). *(See Section 7, Open Question #1 regarding an optional meta-only tail-peek.)*

---

## 3. Rig Structure, Parts & Anchors

### Coordinate System & Pivot (`ANIM-SNAKE-R6`, `ANIM-SNAKE-R8`, `ART-001`)
- **Design space:** Spine Y-up, origin `(0, 0)` at **bottom-center (feet / chin-neck base)**, `height = 200` (`skeleton.y = 0`, `skeleton.height = 200`), horizontally centered around `x = 0` (target bounds `x: -115..+115`, `width: ~230` including floppy ears).
- **Gameplay pivot & heading (`ANIM-SNAKE-R6`):**
  - Authored **front-facing upright** = board heading UP `(0, -1)` = `0 rad`.
  - Phaser rotates the rig for Right (`+π/2`), Down (`π`), and Left (`-π/2`), plus turn-tilt (`tiltDeg`).
  - `rigWorldPoint(headX, headY, headPx, rot, 0)` places the rig origin `0.5 * headPx` behind `(headX, headY)` so rotation pivots around the **head center `(0, +100)`** (corresponding to `(24, 24)` in `ART-001`).
  - **Neck clearance rule:** Keep floppy ear tips above `y ≥ 15` in `idle` and `eat` so ears do not overlap the first body segment behind the neck (`y < 0`) when the snake turns on the board (`ANIM-PUP-R4`).
- **Meta hero placement (`ANIM-SNAKE-R8`):** Always upright (`rotation = 0`), origin placed at `slotTop + slotH * metaFeetFrac (0.92)`, `headPx = min(slotW, slotH) * metaHeadFrac (0.84)`, `scale = headPx / 200`.

### Bone Hierarchy & Rest Anchors
Coordinates are in 200-unit Spine space (Y-up from feet `(0, 0)`), consistent with `ginger` and `tuxedo` and mapped from `ART-001`'s 48×48 anchors (`x_spine = (x_art - 24) * 4.17`, `y_spine ≈ (48 - y_art) * 4.17` adjusted for cute low-set eyes).

| Bone | Parent | Rest `(x, y)` | Length | Purpose & motion notes |
|---|---|---|---|---|
| `root` | — | `(0, 0)` | — | Feet / placement anchor (never keyed directly) |
| `head` | `root` | `(0, 0)` | `180` | Whole-head squash/stretch, vertical bounce, tilt/rock |
| `ear_l` | `head` | `(-76, 134)` | `52` | Left floppy ear root (upper-side temple); rotates outward/up on bounce, droops down on `denied`/`dead` |
| `ear_l_tip` *(opt.)* | `ear_l` | `(0, -34)` | `26` | Optional 2nd joint for soft floppy follow-through (2-frame drag behind `ear_l`) |
| `ear_r` | `head` | `(76, 134)` | `52` | Right floppy ear root (mirrored) |
| `ear_r_tip` *(opt.)* | `ear_r` | `(0, -34)` | `26` | Optional 2nd joint for right ear follow-through |
| `cheek_l` | `head` | `(-64, 70)` | `24` | Left rosy blush puff; scales up on `eat` chew & `celebrate` |
| `cheek_r` | `head` | `(64, 70)` | `24` | Right rosy blush puff |
| `highlight` | `head` | `(-46, 154)` | `18` | Upper-left glossy crown shine; counter-shifts subtly during squash/tilt |
| `eye_l` | `head` | `(-44, 98)` | `24` | Left eye; swap attachments + micro-scale on blink/bounce |
| `eye_r` | `head` | `(44, 98)` | `24` | Right eye |
| `mouth` | `head` | `(0, 58)` | `24` | Jaw/mouth anchor — **must align with `eatProp.mouthOffsetY` (`58`)** |
| `tongue` | `head` | `(0, 52)` | `16` | Puppy tongue root (hangs down from mouth); scales/wags during pant, lip-lick, and `dead` |
| `star_l` | `head` | `(-74, 118)` | `14` | Meta/celebrate sparkle left (hidden in `idle`/`dead`) |
| `star_r` | `head` | `(74, 118)` | `14` | Meta/celebrate sparkle right |
| `dizzy_star_0..2` | `head` | `(0, 186)` | `14` | Three orbiting KO stars above crown (visible only in `dead`) |

> **No mesh deformation required:** All three existing rigs have `hasDeform: false`. Pure bone TRS (translate/rotate/scale) + slot attachment swaps + slot alpha/color keep runtime cost minimal and guarantee 100% compatibility with `rigby2d-phaser-0.5.1.mjs`.

### Slot Draw Order & Required Attachments
Listed back-to-front (bottom to top):

| # | Slot | Bone | Default attachment | All required attachments |
|---|---|---|---|---|
| 1 | `ear_l` | `ear_l` | `ear_l` | `ear_l` (drawn behind head or overlapping temple edge cleanly) |
| 2 | `ear_r` | `ear_r` | `ear_r` | `ear_r` |
| 3 | `head` | `head` | `head` | `head` (includes cream muzzle & button nose, or split `muzzle` slot if nose wiggle is added) |
| 4 | `highlight` | `highlight` | `highlight` | `highlight` |
| 5 | `blush_l` | `cheek_l` | `blush_l` | `blush_l` |
| 6 | `blush_r` | `cheek_r` | `blush_r` | `blush_r` |
| 7 | `eye_l` | `eye_l` | `eye_l_open` | `eye_l_open`, `eye_l_closed` (happy `^`), `eye_l_hurt` (`>`), `eye_l_x` (`X`), `eye_l_shock` (wide puppy-dog eyes) |
| 8 | `eye_r` | `eye_r` | `eye_r_open` | `eye_r_open`, `eye_r_closed` (happy `^`), `eye_r_hurt` (`<`), `eye_r_x` (`X`), `eye_r_shock` |
| 9 | `star_l` | `star_l` | *(null)* | `star_l` |
| 10 | `star_r` | `star_r` | *(null)* | `star_r` |
| 11 | `tongue` | `tongue` | *(null)* | `tongue` (rounded pink puppy tongue; visible during pant, lip-lick, `celebrate`, `dead`) |
| 12 | `mouth_lip` | `head` | *(null)* | `mouth_lip` (upper lip mask over tongue root so tongue emerges cleanly from mouth) |
| 13 | `mouth` | `mouth` | `mouth_w` | `mouth_w` (happy puppy `:3` / `w` smile), `mouth_open_d` (wide eager chomp / happy pant), `mouth_chew` (puffed chew), `mouth_wince` (impact grimace), `mouth_faint` (slack KO mouth), `mouth_o_small` (tiny whimper) |
| 14–16 | `dizzy_star_0..2` | `dizzy_star_0..2` | *(null)* | `dizzy_star` |

---

## 4. Eat-Prop Synchronization (`ANIM-SNAKE-R5`, `ANIM-PUP-R3`)

During `eat`, `SnakeRig.update()` drives two external Phaser images (`items/mango.png` and `items/eat_burst.png`) along the rig's vertical centerline using `evalEatProps()` in `src/game/art/snakeRigModel.ts` and `config/balance.json` (`ui.snakeRig.eatProp`).

### Proposed `balance.ui.snakeRig.skins.pup` Eat-Prop Config
- Inherit global `eatProp` timing windows from `balance.ui.snakeRig.eatProp`:
  - `mangoOffsetY = 28` (starts `28` design units below mouth)
  - `mangoPullStartMs = 60` → `mangoEndMs = 140` (smoothstep pull into mouth, shrinks by `72%`, rotates `-0.12 → +0.13 rad`)
  - `mangoFadeStartMs = 100` → `mangoEndMs = 140` (alpha `1 → 0`)
  - `burstStartMs = 90` → `burstEndMs = 380` (peaks at `burstPeakFrac = 0.45` ≈ **`220 ms`**, centered on `mouthLocalY`)
- Per-skin `pup` overrides (matching `ginger`/`tuxedo` pattern):
  - `mouthOffsetY = 58` (must match `mouth` bone rest `y = 58`)
  - `mangoWidthFrac = 0.40`, `burstWidthFrac = 0.60`

### Mandatory Sync Landmarks for `eat`
| Time | Frame (30 fps) | External prop state | Required `pup` rig pose |
|---|---|---|---|
| `0–40 ms` | `f0–f1` | Mango hovering just below muzzle (`y ≈ 30`) | Anticipation squash; eyes wide & eager; mouth cracks open by `40 ms` |
| `60–140 ms` | `f2–f4` | Mango pulled straight into `y = 58` and disappears at `140 ms` | **Peak wide `mouth_open_d`** at `60–130 ms`; head stretches forward (`+Y`); ears swing back slightly with lunge |
| `140–220 ms` | `f4–f7` | `eat_burst` expands to peak at `220 ms` right on mouth | **Chomp impact** at `160–190 ms`: swap to `mouth_chew`, happy closed `^ ^` eyes, head squashes down, cheeks puff out, ears bounce up |
| `220–380 ms` | `f7–f11` | `eat_burst` fades out to `0` at `380 ms` | Rhythmic 2-beat happy chew (`mouth_chew` scale pulse), ears bobbing in secondary motion |
| `540–740 ms` | `f16–f22` | No props visible | Satisfied puppy lip-lick (`tongue` + `mouth_lip` visible, quick side-to-side wag), eyes reopen |
| `800 ms` | `f24` | No props visible | Clean return to exact `idle` `t = 0` rest pose |

---

## 5. Per-Clip Breakdown (Frame-by-Frame at 30 fps)

All frame numbers assume a standard **30 fps** Spine timeline (`1 frame ≈ 33.3 ms`).

### 5.1 `idle` — Eager Puppy Bob & Happy Pant
- **Duration:** `2400 ms` (`2.40 s`, frames `0–72`) · **Loop:** Yes (`f0 === f72`)
- **Feel:** Alert, cheerful, ready to play. Faster and bouncier than both cats; communicates tail-wag energy through gentle head rock and floppy-ear bounce.
- **Key poses:**
  - **`0 ms` (`f0`) — Rest:** Upright `head` (`scale 1.0, 1.0`, `rot 0°`), `eye_l_open`/`eye_r_open`, `mouth_w`, `tongue` hidden (or tiny tip peek — keep consistent across loop seam), ears relaxed at rest angle.
  - **`300 ms` (`f9`) — Happy bounce #1 (down):** `head` squashes slightly (`scaleX 1.03, scaleY 0.97`, `y -2`), tilts `+2.5°`; `ear_l`/`ear_r` flare out `+5°` on 2-frame lag (`f11`).
  - **`600 ms` (`f18`) — Bounce up + Pant beat 1:** `head` lifts (`scaleX 0.98, scaleY 1.02`, `y +3`), tilts `-2°`; `mouth` swaps to `mouth_open_d` (scaled `0.78`), `tongue` + `mouth_lip` appear and bob down (`scaleY 1.05`).
  - **`900 ms` (`f27`) — Pant beat 2:** Quick rhythmic pant pulse (`head` `y -1.5`, `tongue` bobs `scaleY 0.92 → 1.08`), `ear_l`/`ear_r` flop softly in rhythm.
  - **`1200 ms` (`f36`) — Close mouth + Ear perk:** `tongue` retracts (`null`), `mouth` returns to `mouth_w`, `ear_l` perks up `+8°` briefly (curious puppy asymmetry), `head` tilts `-3°`.
  - **`1550–1700 ms` (`f46–f51`) — Crisp blink:** `eye_l`/`eye_r` swap to `eye_l_closed`/`eye_r_closed` for `150 ms`, `head` dips `-1.5` px, ears relax back down.
  - **`1700–2100 ms` (`f51–f63`) — Gentle settle bounce:** `eye_l_open`/`eye_r_open` reopen with subtle `1.04` scale pop; `head` eases back to `0°`, ears settle with soft overshoot.
  - **`2400 ms` (`f72`) — Loop seam:** Exact match to `f0`.

### 5.2 `eat` — Eager Puppy Chomp & Lip-Lick
- **Duration:** `800 ms` (`0.80 s`, frames `0–24`) · **Loop:** No (returns to `idle`)
- **Feel:** Enthusiastic, joyful chomp — no aloof nibbling. Synced tightly with `evalEatProps` (Section 4).
- **Key poses:**
  - **`0 ms` (`f0`) — Start:** Matches `idle` rest; `eye_l_open`/`eye_r_open`, `mouth_w`.
  - **`40 ms` (`f1`) — Anticipation & open:** `head` squashes (`scaleX 1.06, scaleY 0.93`, `y -4`), `mouth` swaps to `mouth_open_d`, ears sweep slightly down/back.
  - **`110 ms` (`f3`) — Peak bite lunge:** `head` lunges up/forward (`scaleX 0.94, scaleY 1.08`, `y +6`), `mouth_open_d` at max scale (`1.15`) as mango pulls into `y = 58`; ears trail behind (`-10°`).
  - **`180 ms` (`f5–f6`) — Chomp impact:** `mouth` snaps to `mouth_chew`, `eye_l`/`eye_r` swap to happy `eye_l_closed`/`eye_r_closed` (`^ ^`), `head` squashes (`scaleX 1.09, scaleY 0.91`, `y -5`), `cheek_l`/`cheek_r` blush puffs (`scale 1.25`), ears fling outward/up (`+14°`).
  - **`320 ms` (`f10`) — Chew bounce #1:** `head` rebounds (`scaleX 0.98, scaleY 1.03`), `mouth_chew` pulses, ears flop down.
  - **`460 ms` (`f14`) — Chew bounce #2:** Smaller chew pulse (`scaleX 1.04, scaleY 0.96`), ears settle.
  - **`540 ms` (`f16`) — Happy lip-lick:** `eye_l_open`/`eye_r_open` reopen bright, `mouth` swaps to `mouth_w`, `tongue` + `mouth_lip` appear; `tongue` sweeps playfully left-to-right (`rot -18° → +18°` over `f16–f21`).
  - **`740 ms` (`f22`) — Tongue retracts:** `tongue` and `mouth_lip` set to `null`.
  - **`800 ms` (`f24`) — Return:** Clean `idle` rest pose.

### 5.3 `dead` — Cartoon Bonk & Dizzy Puppy Flop
- **Duration:** `1350 ms` (`1.35 s`, frames `0–41`) · **Loop:** No (**holds final frame** on board & DeathCard)
- **Feel:** Silly, cheeky, slapstick KO (never gruesome or sad-realistic) — reads cleanly both at `32 px` on the board and large above the DeathCard (`ANIM-SNAKE-R13`).
- **Key poses:**
  - **`0 ms` (`f0`) — Bonk impact:** `eye_l_hurt`/`eye_r_hurt` (`> <`), `mouth_wince`, `head` compressed hard (`scaleX 1.14, scaleY 0.84`, `y -8`), ears blown sharply upward/outward (`+24°`).
  - **`160 ms` (`f5`) — Recoil wobble:** `head` springs back (`scaleX 0.95, scaleY 1.05`, `y +4`, `rot -10°`), ears lag behind.
  - **`360 ms` (`f11`) — Counter-sway:** `head` sways right (`rot +9°`), dizzy wobble slows down.
  - **`600 ms` (`f18`) — Slump begins:** `head` begins dropping (`y -6`, `rot -6°`), ears flop heavy and low (`-20°`).
  - **`850 ms` (`f26`) — KO swap:** `eye_l`/`eye_r` swap to `eye_l_x`/`eye_r_x` (`X X`), `mouth` swaps to `mouth_faint`, `tongue` + `mouth_lip` appear with tongue lolling out to one side (`rot +16°`, `scaleY 1.15`). `dizzy_star_0..2` appear above crown (`y ≈ 186`) and begin elliptical orbit.
  - **`1100 ms` (`f33`) — Soft thud settle:** `head` settles into comical tilted slump (`y -10`, `rot -11°`, `scaleX 1.05, scaleY 0.94`), ears splayed flat on sides, tongue gives one tiny flop.
  - **`1350 ms` (`f41`) — Final held pose:** Clean, iconic KO silhouette (`X X` eyes, lolling tongue, splayed floppy ears, 3 dizzy stars neatly spaced above crown). **Must look intentional when frozen indefinitely.**

### 5.4 `poke` — Playful Boop & Delighted Yip
- **Duration:** `550 ms` (`0.55 s`, frames `0–17`) · **Loop:** No (returns to `idle`)
- **Feel:** Like booping a happy puppy's nose — instant squishy surprise followed by a cheerful perk-up bounce.
- **Key poses:**
  - **`0 ms` (`f0`) — Boop squash:** `head` squashes (`scaleX 1.12, scaleY 0.87`, `y -6`), `eye_l_closed`/`eye_r_closed` (`^ ^` squint), `mouth_w`, ears pop outward (`+14°`).
  - **`150 ms` (`f5`) — Happy yip bounce:** `head` springs up (`scaleX 0.94, scaleY 1.07`, `y +9`, `rot +5°`), `eye_l_open`/`eye_r_open`, `mouth_open_d` (happy bark/pant), `tongue` + `mouth_lip` pop out, `cheek_l`/`cheek_r` blush brightens (`scale 1.15`).
  - **`330 ms` (`f10`) — Ear flop & land:** `head` lands with soft squash (`scaleX 1.03, scaleY 0.97`, `y -2`, `rot -2°`), ears flop down with secondary drag; `tongue` retracts at `380 ms` (`f11`), `mouth` returns to `mouth_w`.
  - **`550 ms` (`f17`) — Settle:** Smoothly returns to `idle` rest pose.

### 5.5 `celebrate` — Joyful Puppy Double-Hop
- **Duration:** `720 ms` (`0.72 s`, frames `0–22`) · **Loop:** **Must loop seamlessly** (`f0 === f22`) because Results new-best plays `celebrate` with `{ loop: true }`, while Characters buy/equip plays it as a one-shot! (`ANIM-PUP-R7`)
- **Feel:** Pure puppy excitement — bouncy hops, ears flying up like wings, big open grin with wagging tongue, twinkling stars.
- **Key poses:**
  - **`0 ms` (`f0`) — Crouch / loop seam:** Slight crouch (`scaleX 1.05, scaleY 0.95`, `y -3`, `rot 0°`), `eye_l_closed`/`eye_r_closed` (happy `^ ^`), `mouth_w`, `star_l`/`star_r` visible at `scale 0.5`.
  - **`160 ms` (`f5`) — Hop #1 apex (left tilt):** `head` jumps (`y +16`, `scaleX 0.95, scaleY 1.06`, `rot -6°`), `mouth` swaps to `mouth_open_d` + `tongue` out, ears fly high (`+24°`), `star_l` peaks (`scale 1.15`), `cheek_l`/`cheek_r` scale `1.2`.
  - **`360 ms` (`f11`) — Mid landing:** `head` lands (`y -4`, `scaleX 1.07, scaleY 0.93`, `rot 0°`), ears swing down on follow-through (`-8°`), `eye_l_open`/`eye_r_open` flash bright briefly.
  - **`520 ms` (`f16`) — Hop #2 apex (right tilt):** `head` jumps (`y +16`, `scaleX 0.95, scaleY 1.06`, `rot +6°`), `eye_l_closed`/`eye_r_closed` (`^ ^`), `tongue` wags slightly right, ears fly high (`+24°`), `star_r` peaks (`scale 1.15`).
  - **`720 ms` (`f22`) — Loop seam:** Returns smoothly to exact `f0` crouch pose (when played as one-shot, `SnakeRig` switches cleanly to `idle` `t = 0`).

### 5.6 `denied` — Confused / Sad Puppy Head-Tilt
- **Duration:** `480 ms` (`0.48 s`, frames `0–14`) · **Loop:** No (returns to `idle`)
- **Feel:** Adorable "aw, not enough coins?" puppy-dog eyes + quick shake/head-tilt and droopy ears — playful, never harsh.
- **Key poses:**
  - **`0 ms` (`f0`) — Startle:** `eye_l_shock`/`eye_r_shock` (big watery puppy eyes), `mouth_o_small` (tiny whimper), `head` recoils slightly (`scaleX 0.96, scaleY 1.03`, `rot -8°`), ears droop sharply (`-22°`).
  - **`140 ms` (`f4`) — Head-shake right:** `head` rocks (`rot +10°`, `x +5`, `y -2`), ears swing heavily with lag.
  - **`280 ms` (`f8`) — Head-tilt left (puppy droop):** `head` tilts (`rot -9°`, `x -4`, `y -4`, `scaleX 1.03, scaleY 0.96`), ears stay droopy.
  - **`380 ms` (`f11`) — Recover:** `eye_l_open`/`eye_r_open`, `mouth_w`, `head` lifts back to center (`rot 0°`, `x 0`, `y 0`), ears perk up slightly on rebound.
  - **`480 ms` (`f14`) — Settle:** Exact `idle` rest pose.

---

## 6. Requirement IDs (`ANIM-PUP-R1..R8`)

| ID | Requirement | Verification |
|---|---|---|
| `ANIM-PUP-R1` | Export all 6 exact clip names (`idle`, `eat`, `dead`, `poke`, `celebrate`, `denied`) matching `SNAKE_RIG_ANIMS` in `src/game/art/snakeRigModel.ts`. | JSON key check against `SNAKE_RIG_ANIMS` |
| `ANIM-PUP-R2` | Authored clip durations in `pup.json` match `balance.ui.snakeRig.skins.pup` (`2400 / 800 / 1350 / 550 / 720 / 480 ms`, ±1 ms); every clip explicitly keys all mutable slots at `t = 0`. | JSON timeline audit + runtime loop/switch check |
| `ANIM-PUP-R3` | `eat` mouth open (`40–140 ms`) and chomp impact (`160–220 ms`) align with `evalEatProps` (`mangoEndMs = 140`, `burstPeak ≈ 220 ms`) and `mouth` bone `y = mouthOffsetY (58)`. | Visual playtest with mango & eat-burst props |
| `ANIM-PUP-R4` | Skeleton uses `y = 0` at feet, `height = 200`, centered `x = 0`, head pivot at `(0, 100)`; floppy ears stay above `y ≥ 15` during `idle`/`eat` so all 4 cardinal headings (`ANIM-SNAKE-R6`) stay clear of the neck/body. | 4-direction board rotation check |
| `ANIM-PUP-R5` | Visual art and motion follow D4 Modern Cute style tokens (`#8A5A30` tinted outline, no `#000000`, `skins.ts` `pup` palette, glossy crown highlight, chunky silhouette) and playful puppy personality (floppy ears, tongue, upbeat bounce). | Art direction review at `32 px` and `160 px` |
| `ANIM-PUP-R6` | Rig uses Spine `4.2.0` JSON + `1024×1024` `.atlas`/`.png` (`filter:Linear,Linear`), bone TRS + slot attachment swaps only (`hasDeform: false`), packaged at `public/rigs/pup/pup.{json,atlas,png}`. | Rigby2D load check in WebGL |
| `ANIM-PUP-R7` | `idle` and `celebrate` loop seamlessly (`f0 === fEnd`); `dead` resolves to a clean, intentional held final pose for both board and DeathCard (`ANIM-SNAKE-R13`). | Visual loop & DeathCard inspection |
| `ANIM-PUP-R8` | Drop-in integration requires only adding `'pup'` to `RIGGED_SKINS` / `SKIN_RIG_REGISTRY` / `resolveSkinRigConfig` and `balance.ui.snakeRig.skins.pup`; Reduce Motion and non-WebGL still fall back to static `CapyHead` / DOM portrait (`ANIM-SNAKE-R7`, `ANIM-CAT-R3`). | Existing `snakeRigModel` / `snakeRig` unit test suite |

---

## 7. Acceptance Checklist

### Technical & Contract
- [ ] Files delivered at `public/rigs/pup/pup.json`, `public/rigs/pup/pup.atlas`, `public/rigs/pup/pup.png` (single `1024×1024` page, `filter:Linear,Linear`).
- [ ] `pup.json` reports `"spine": "4.2.0"`, `"y": 0`, `"height": 200`, `x` centered around `0`, and `hasDeform: false`.
- [ ] Exactly 6 animations exist: `idle`, `eat`, `dead`, `poke`, `celebrate`, `denied`.
- [ ] Authored clip durations match `balance.ui.snakeRig.skins.pup` (`2.40 / 0.80 / 1.35 / 0.55 / 0.72 / 0.48 s`, ±0.001 s).
- [ ] Every clip keys all mutable face/FX slots at `t = 0` (zero stale attachments when switching clips with `mix = 0`).
- [ ] `idle` and `celebrate` start and end on identical poses (zero pop on loop wrap).
- [ ] `dead` holds a clean, readable KO pose at `t = 1.35 s`.

### Visual & Gameplay QA
- [ ] Palette matches `src/game/art/skins.ts` `pup` (`#F4D9AE`/`#E9C48F` face, `#A86D3E` ears, `#FFF7EA` muzzle, `#5C3A1E` nose, `#8A5A30` outline, `#E5484D` tongue, `#FF8FA3` blush); **zero `#000000` strokes**.
- [ ] Silhouette, eyes, nose, and floppy ears read cleanly at `24–40 px` (board) and `124–200 px` (Home, Characters, DeathCard).
- [ ] In `eat`, mango enters the open mouth at `60–140 ms` and `eat_burst` pops centered on the mouth (`y = 58`) at `90–380 ms`.
- [ ] Across all 4 board headings (Up, Right, Down, Left), the head pivots smoothly around `(0, 100)` without clipping into the first body segment.
- [ ] On DeathCard (`deathDimAlpha = 0.8`), `dead` contrast and dizzy stars read clearly against the dark dim overlay.

---

## 8. Open Questions for Owner / Animator

1. **Meta-only tail-peek?** Existing rigged skins (`snake`, `ginger`, `tuxedo`) are strictly head-only because the gameplay body + wagging tail (`wagFreq: 14.5`) is drawn by Phaser. Should `pup` stay 100% head-only to match them, or should we add a tiny optional wagging tail peeking behind the head on meta screens (note: a tail baked into the head rig would also appear behind the head on the gameplay board unless hidden or omitted)? **Recommendation:** keep head-only so gameplay and meta share one clean rig with zero board-overlap artifacts.
2. **1-bone vs 2-bone floppy ears:** A 1-bone ear (`ear_l`, `ear_r`) matches `ginger`/`tuxedo` simplicity; adding `ear_l_tip`/`ear_r_tip` gives softer floppy follow-through with zero extra runtime cost. Animator may choose either as long as `hasDeform: false` holds.
3. **Custom ear/spot marking on the head:** `pup`'s gameplay body uses `marking: 'spots'` (`#A86D3E` on `#E9C48F`). Should the head artwork include a single cute brown spot around one eye (classic puppy patch) or keep the face clean cream-tan with chocolate floppy ears only?
