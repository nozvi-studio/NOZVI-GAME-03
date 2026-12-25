# Mango Snake - Background & Loading Screen Style Guide

> **Status:** Draft (extracted 2026-12-19 from the shipped Aqua Marsh look). **Use it for:** loading screens, menu / meta backgrounds, biome backdrops, splash and transition art.
> **Not a new source of truth for numbers:** every hex below is copied from the files in §10; if they change, those files win and this guide must be updated.

## 1. The look in one paragraph
"Duolingo x modern magic creatures": a deep, saturated, glowing scene - never grey, never dark-fantasy. A vertical gradient of one rich hue, a soft radial light pool in the middle, simple flat-vector foliage framing two or three corners, and small warm fireflies floating across the empty space. Everything on top (logo, cards, buttons) is chunky, rounded, white or gold, with tinted dark outlines and hard bottom shadows. The background stays calm and low-detail so the foreground reads in 0.1 s on a 5-inch phone.

Reference frames: `docs/design/mystic/screen/background.webp` (empty backdrop), `main-menu.png` (backdrop + UI), `gameplay.png` (backdrop around the board). Shipped art: `public/bg/aqua-marsh.webp` (572x1024) and the animated layer set `public/bg/marsh-loop/`.

## 2. Three-tier brightness rule (applies to every background)
| Tier | What | Lightness | Background rule |
|---|---|---|---|
| 1 | Outer backdrop, board floor | 25-45% | The background lives here. Deep but vivid. The outer backdrop is always one step darker than the board floor. |
| 2 | Obstacles, mid-ground creatures | 50-75% | Never put tier-2 brightness in a background; it competes with hazards. |
| 3 | Mango, mana, CTA, logo | 85-100% | Only fireflies / sparkles may touch this tier in a background, and only as small points. |

**Exception (owner 2026-12-25, RUN-LOOK-R1):** the in-run backdrops `public/bg/run/biome2..6.webp` are vivid and may be brighter than the board floor. Tier 1 still holds for the board floor (contrast guard `tests/game/boardContrast.test.ts`) and for every other background.

## 3. Composition (portrait)
- **Canvas:** design at 540 wide; the stage height varies 960..1320 (`src/game/viewport.ts`, D3-R7). Shipped source art is 572x1024 and is drawn with `background-size: cover; background-position: center`, so keep everything important inside the **central 540x960** and let the edges bleed.
- **Gradient:** vertical, top -> mid -> bottom of the biome hue (§5). Bottom is the darkest; it also fills the desktop letterbox band (`body.d4-mystic-band`).
- **Centre light pool:** one soft radial glow, centred slightly below the middle (about 50-55% height), roughly 60% of the width, lighter and greener/warmer than the base. In Aqua Marsh the edges sample `#036C6F`..`#047772` and the pool `#36BF83`. This pool is where the logo, mascot or loading bar sits.
- **Corner foliage:** flat vector leaves, vines and grass in 2-3 tones of the biome hue, slightly lighter than the backdrop (Aqua Marsh: vine top-left, foliage bottom-right, plant bottom-left, grass strip along the bottom). Leave the top-right and the centre clear. Foliage never crosses into the central 60% of the width.
- **Fireflies:** 8 evenly spread glow dots (left / right x top / mid / bottom), 7-8 px, plus a few smaller static specks in the art. Warm yellow core with a few orange ones; no white stars on the backdrop (stars belong to the mango and to sparkles).
- **Depth:** at most three planes (gradient, foliage, fireflies). No textures, noise, photo detail, hard shadows or outlines on background foliage.

## 4. Colour - Aqua Marsh (biome 1, default for every meta screen)
| Token | Hex | Use |
|---|---|---|
| `--bg-outer-top` | `#0A4D53` | Gradient top |
| `--bg-outer-mid` | `#0E6E6E` | Gradient middle |
| `--bg-outer-bottom` | `#083D42` | Gradient bottom, letterbox band, fallback colour |
| light pool (sampled) | `#36BF83` | Centre radial glow, fade to transparent |
| `--bg-decor-leaf` | `rgba(6, 46, 51, 0.45)` | Dark silhouette leaves (art-direction doc) |
| `--bg-firefly-glow` | `#FFE66D` | Firefly glow; core `#FFFBD1` |
| `--ui-outline-dark` | `#0A3E44` | Outline for anything drawn on top of the backdrop |
| `--ui-outline-deep` | `#072C31` | Deepest outline / drop layer of the wordmark |

## 5. Colour - all six biomes (in-run tokens, `TOKENS.d4run`)
Use the outer pair as the background gradient (top -> bottom), the cell pair only if a board-like floor appears, and the frame colour for borders. A biome background must keep the mango (`#FFD43B`) and every hazard readable (>= 3.9:1, tested in `tests/game/boardContrast.test.ts`).

| Biome | Art name (art direction) | In-game name (`en.ts`) | Outer top -> bottom | Cells A / B | Frame | Mood |
|---|---|---|---|---|---|---|
| 1 | Aqua Marsh | Aqua Marsh | `#0A4D53` -> `#083D42` | `#0F665E` / `#14776E` | `#093F43` | Deep teal, warm fireflies |
| 2 | Berry Jelly | Berry Jelly | `#3B1254` -> `#240938` | `#4E1C6B` / `#5B227C` | `#2F0D45` | Glossy plum, neon jelly candy |
| 3 | Mint Frost | Mint Frost | `#0B3B5B` -> `#07273E` | `#125875` / `#186787` | `#09324A` | Deep sea blue, cool mint |
| 4 | Sunny Pop | Sunny Pop | `#6E2E10` -> `#4A1D08` | `#7E3B12` / `#8E4417` | `#54210A` | Warm earth orange, honey |
| 5 | Indigo Plaza | Indigo Plaza | `#1E1B4B` -> `#110E33` | `#2B2873` / `#343187` | `#181540` | Modern indigo, neon lights |
| 6 | Cosmic Fruit | Cosmic Fruit | `#13092B` -> `#090418` | `#24144D` / `#2E1A61` | `#120829` | Night-space purple, max contrast |

> **Resolved (owner 2026-12-20):** the in-game biome names follow the art-direction names (Aqua Marsh, Berry Jelly, Mint Frost, Sunny Pop, Indigo Plaza, Cosmic Fruit); the in-game column above now shows them (rename task, 2026-12-20). Only Aqua Marsh has finished art.

For biomes 2-6 keep the Aqua Marsh recipe (§3) and swap: gradient = that biome's pair, light pool = the gradient hue lifted about 25-30% lightness, foliage = 2-3 tones of the same hue, fireflies stay warm yellow (`#FFE66D`) on every biome except where they clash; then use pale cyan `#DDFBFF`.

## 6. Elements drawn on top of a background
### 6.1 Wordmark / titles (from `src/game/dom/mysticIcons.ts`)
- Font **Lilita One** (Vietnamese text: Nunito 900, Lilita One has no Vietnamese glyphs - I18N-R8).
- "MANGO" = gold vertical gradient `#FFF275` -> `#FFD028` (48%) -> `#F59700`; "SNAKE" = white `#FFFFFF`.
- Stroke `#0A3E44`, round joins, about 20% of the font size; under it a drop copy in `#073238` shifted down about 6 px (hard shadow, no blur).
- Page titles: white, gold (same gradient) or green `#B8FF5C` -> `#6CE014` -> `#43A800`.

### 6.2 Loading bar (reuse the HUD progress bar look, `TOKENS.d4run.bar`)
- Pill track `#0A343B`, white border `#FFFFFF` (about 3 px), fully rounded.
- Fill gold gradient `#FFE45E` -> `#FFC800` -> `#F59F00`, with a white gloss strip `rgba(255,255,255,0.45)` on the top edge.
- Optional mana variant: `#18E8FF` -> `#14B8E8`, lip `#0A7EA8`.
- Label / tip text: Nunito 800-900, white, `text-shadow: 0 2px 0 #0A3E44`.

### 6.3 Cards and buttons (if a loading screen needs them)
- Card: white `#FFFFFF`, radius 24 px, hard bottom shadow `#B8DCDA`, outline `#0A3E44`.
- Primary CTA: green `#8AF21E` -> `#5AC800`, lip `#398A00`, outline `#164400`, radius 20 px, Lilita One white text with the outline colour as stroke.
- Never pure black (`#000000`) for outlines or shadows; always a dark tint of the nearby hue.

### 6.4 Mascot / props
- Mascot on the light pool, with a soft elliptical contact shadow `rgba(6,38,42,0.55)` fading out (`.d4-hero-shadow`).
- A glowing mango (`#FFD43B` core, `#F59F00` edge, `#9A4800` outline, glow `rgba(255,212,59,0.6)`) with 2-3 tiny sparkles is the signature prop.

## 7. Motion
| Effect | Spec (from `mystic.css`, `mysticBackdrop.ts`) |
|---|---|
| Firefly float | 3.7-4.5 s ease-in-out loop, staggered delays 0-2.6 s; opacity 0.25 -> 0.95, drift +3 px x / -7 px y, scale 0.8 -> 1.2 |
| Foliage sway | Slow bone sway on vines and leaves (Rigby2D / Spine 4.2 skeleton `public/bg/marsh-loop/bg.json`), never faster than the fireflies |
| Pop-in of foreground | `--ease-pop: cubic-bezier(0.34, 1.56, 0.64, 1)` |
| Reduce Motion / no WebGL | All animation off; fireflies fixed at opacity 0.55; use the static WebP (META-BG-R1..R7) |

## 8. Production checklist for a new background
1. Portrait 572x1024 (or 1144x2048 for the @2x master), key content in the central 540x960.
2. Layers kept separate for animation: `bg_clean` (gradient + light pool), then each foliage group, then `firefly_glow` / `sparkle` sprites - same split as `public/bg/marsh-loop/`.
3. Export the flat version as WebP, aim for about 20-40 KB (Aqua Marsh is about 20 KB).
4. Check over http on a 360x640 and a 390x844 frame with the real UI on top: logo, PLAY / loading bar and mascot must all sit on the light pool with nothing behind them.
5. Independent visual review before the owner sees it (project working rule).

### Image-generation prompt template
> *Vertical 9:16 mobile game background, clean flat vector style, deep vivid {HUE} vertical gradient from {TOP_HEX} at the top to {BOTTOM_HEX} at the bottom, soft large radial light glow in the centre slightly below the middle, simple rounded {FOLIAGE} silhouettes in 2-3 tones of {HUE} framing the top-left corner and the bottom-left and bottom-right corners, grass strip along the bottom edge, small warm yellow glowing firefly dots scattered evenly in the empty space, calm and uncluttered centre for a logo and a button, no text, no characters, no texture, no outlines, no dark fantasy, cute casual Duolingo-like mood.*

Aqua Marsh fill-in: HUE = teal green, TOP_HEX = `#0A4D53`, BOTTOM_HEX = `#083D42`, FOLIAGE = leaves, vines and grass.

## 9. Do / don't
| Do | Don't |
|---|---|
| One hue per biome, deep and saturated | Grey, washed-out or pastel backdrops (the old "pale" problem) |
| Light pool where the focus goes | Busy detail behind the logo, bar or board |
| Tinted dark outlines on foreground UI | Pure black outlines or blurry drop shadows |
| Warm fireflies as the only bright specks | Large bright shapes, white stars, rays (the D3 sunburst was removed in D4-P5) |
| Rounded, geometric, friendly shapes | Ruins, runes, wizards, realistic textures |
| Reuse the tokens below | Inventing new hexes; add them to the token files first |

> The warm cream D4 tokens in `tokens.css` (`--d4-bg #FAF9F5`, ...) belong to screens not yet reskinned; do not use them for backgrounds.

## 10. Sources (authoritative)
- `docs/design/mango_snake_art_direction_style_tokens.md` - art direction (principles, biome moods, screen look).
- `src/game/dom/styles/mystic.css` - Aqua Marsh CSS variables, backdrop, fireflies, CTA.
- `src/game/dom/styles/tokens.css` - fonts, spacing, radius, legacy D4 colours.
- `src/game/uiTokens.ts` `TOKENS.d4run` - six-biome backdrop, cell, frame, HUD bar and skill colours.
- `src/game/dom/mysticIcons.ts` - wordmark and page-title SVG.
- `src/game/dom/mysticBackdrop.ts`, `src/game/bg/`, `public/bg/` - backdrop art and animated loop.
