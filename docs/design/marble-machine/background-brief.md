# Marble machine arcade background: brief for the owner's image

Status: Draft, owner to supply the final image. Mockups: `docs/design/mockups/d4/meta-redesign/index.html` (Shop frames carry a CSS placeholder tagged "PLACEHOLDER BACKGROUND"). Palette source: `docs/design/background-style-guide.md` (Indigo Plaza / Berry Jelly / Cosmic Fruit rows). Origin: strict design critique, 2026-12-20.

## 1. Purpose
The Shop tab shows the Marble machine. Today it floats on the green Aqua Marsh swamp and looks pasted on. This background gives the cabinet its own place: a night arcade corner. It must make the cabinet the only bright, busy thing on screen.

## 2. Deliver
| Item | Value |
|---|---|
| Canvas | 1080 x 2340 px portrait (9:19.5, covers Redmi 12 and 390x844). Also fine: 1080 x 2400. The game uses `cover` anchored bottom-centre, so keep key art inside the safe area below |
| Format / budget | WebP, quality about 80, no alpha (opaque), 200 KB or less, 400 KB hard cap; no PNG |
| File name | `public/bg/arcade-marble.webp` |
| Style | Flat vector look like the Aqua Marsh art: soft shapes, no outlines, no noise, no text, no logos, no characters, no mascot |

## 3. Safe areas (percent of canvas width x height)
- Top 0-8%: pill row (coins, marbles, (i) button). Keep calm and dark; no bright shapes.
- Cabinet zone: x 3-97%, y 8-80%. The cabinet (about 93% wide at 360 and 390) covers almost all of it, so only the outer margins and the area above the crown are seen. Do not draw anything here that must be seen; keep it a smooth gradient.
- Bottom 0-20%: dock zone (white bar 76 px plus a centre coin that protrudes 14 px). The floor shelf lives here; the cabinet base overlaps the shelf top by about 24 px.
- Taller phones (390x844) show about 100-160 px more height above the crown than 360x640; the top 20% must therefore read as calm night "wall", not an edge or a horizon.

## 4. Composition and depth (three flat planes)
1. **Far plane, wall and spotlight.** Vertical gradient `#1E1B4B` (top) to `#110E33` (bottom). A soft radial stage spotlight behind the cabinet, centred at 50% x, 48% y, about 72% of the width, `#5B217A` fading to `#3B1254` and then to the wall colour. A faint warm rim glow `#FFD43B` at 15% opacity behind the cabinet crown (about y 14%).
2. **Mid plane, booths.** Soft geometric arcade booth silhouettes (pillars, scalloped awning edges, dim shop windows) only in the outer 12% left and right, in `#240938` and `#2B2873`. The central 75% stays completely calm. Keep them darker than the spotlight so the eye goes to the middle.
3. **Near plane, floor and sparkle.** A floor shelf at the bottom 14%: `#090418` with a thin lighter top edge `#5B217A` at 90% opacity. Sparse golden bokeh dots `#FFE66D` (core `#FFFBD1`, 6-10 dots, 15-45% opacity) and two or three tiny cyan sparks `#00E5FF` in the dark side margins only.

## 5. Palette
`#1E1B4B`, `#110E33`, `#5B217A`, `#3B1254`, `#240938`, `#2B2873`, `#090418`; accents `#FFD43B` (15% rim glow), `#FFE66D` bokeh, `#00E5FF` sparks. No greens (they belong to Aqua Marsh). Keep overall luminance low: the cabinet frame is cream, blue and gold and must pop.

## 6. Lighting and calm rules
- One light source: a stage spotlight from above-centre. No light rays crossing the centre column, no lens flares.
- Contrast stays below the cabinet's own: no element behind the cabinet brighter than `#5B217A`.
- Nothing may look like a UI element (no rounded buttons, coins or marbles) and nothing animated is implied.
- The egg reveal dims and blurs this image behind a dark scrim; avoid fine detail that turns to mush when blurred.

## 7. Ready-to-paste image prompt (English)
```
Portrait mobile game background, 1080x2340, flat vector cartoon style with soft shapes, no outlines, no noise, no text. A night arcade corner seen straight on. Deep indigo wall with a vertical gradient from #1E1B4B at the top to #110E33 at the bottom. A large soft radial stage spotlight in the middle, plum purple #5B217A fading to #3B1254, with a very faint warm golden glow #FFD43B near the top centre. The centre 75% of the image is completely smooth and calm, nothing drawn there. Only in the outer 12% on the left and right edges: dark geometric arcade booth silhouettes, pillars with scalloped awning edges and dim shop windows in #240938 and #2B2873. A few sparse soft golden bokeh dots #FFE66D and two or three tiny cyan sparks #00E5FF, only in the dark side margins. A dark floor shelf #090418 across the bottom 14% with a thin lighter edge #5B217A. Cozy, playful, low contrast, premium casual-game look. No characters, no logos, no UI, no machine, no coins.
```
Negative prompt: `text, watermark, characters, mascot, arcade machine, buttons, coins, marbles, photo-realism, heavy noise, bright lights in the centre, green foliage`.

## 8. Acceptance check (owner and critic)
Opened behind the cabinet at 360x640 and 390x844: the cabinet reads first, the pills and the dock sit on calm dark areas, nothing in the centre competes with PUSH, and the file is 400 KB or less.
