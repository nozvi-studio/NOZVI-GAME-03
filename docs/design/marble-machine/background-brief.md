# Marble machine arcade background: brief for the owner's image

Status: Draft r2 (safe areas re-measured), owner to supply the final image. Zone diagram: `docs/design/marble-machine/background-zones.svg`. Mockups: `docs/design/mockups/d4/meta-redesign/index.html` (Shop frames carry a CSS placeholder tagged "PLACEHOLDER BACKGROUND"). Palette source: `docs/design/background-style-guide.md` (Indigo Plaza / Berry Jelly / Cosmic Fruit rows). Origin: strict design critique, 2026-12-20.

## 1. Purpose
The Shop tab shows the Marble machine. Today it floats on the green Aqua Marsh swamp and looks pasted on. This background gives the cabinet its own place: a night arcade corner. It must make the cabinet the only bright, busy thing on screen.

## 2. Deliver
| Item | Value |
|---|---|
| Canvas | 1080 x 2340 px portrait (9:19.5, covers Redmi 12 and 390x844). Also fine: 1080 x 2400. The game uses `cover` anchored bottom-centre, so keep key art inside the safe area below |
| Format / budget | WebP, quality about 80, no alpha (opaque), 200 KB or less, 400 KB hard cap; no PNG |
| File name | `public/bg/arcade-marble.webp` |
| Style | Flat vector look like the Aqua Marsh art: soft shapes, no outlines, no noise, no text, no logos, no characters, no mascot |

## 3. Safe areas (measured from the r2 mockup frames; percent of the delivered 1080 x 2340 canvas)
Diagram: `docs/design/marble-machine/background-zones.svg` (both phones, every rect and the floor line). Rects below are the real DOM rects of `shop-360.png` and `shop-390.png` (frames in `docs/design/mockups/d4/meta-redesign/`), mapped onto the canvas.

**Fit rule.** The game scales the canvas to the screen width and anchors it bottom-centre (`cover`, `center bottom`). 360x640 (aspect 0.5625) is wider than the canvas (0.4615), so the image is 360 x 780 px and the **top 140 px = 17.95% of the canvas is cropped**. 390x844 shows the whole image (image 390 x 845 px; top 1 px = 0.12% cropped).

| Element | 360x640 (x, y %) | 390x844 (x, y %) |
|---|---|---|
| Pill row and (i) | 4.4-95.6, 19.5-23.8 | 4.1-95.9, 1.5-5.6 |
| Cabinet (crown to base) | 6.0-94.0, 25.4-86.9 | 3.1-96.9, 18.0-83.7 |
| Floor shelf top edge | y 83.8 (cabinet base overlaps it by 24 px) | y 80.8 |
| Dock (white bar) | y 88.5-100 | y 89.3-100 |
| Centre coin (80 px) | x 38.9-61.1, y 87.9-98.2 | x 39.7-60.3, y 88.9-98.3 |
| Cropped away | y 0-17.95 | y 0-0.12 |

**What the player actually sees of the art** (the cabinet is opaque except the arch-shoulder corners):
- Side strips: x 0-6.0% and 94-100% on 360 (21.6 px each); x 0-3.1% and 96.9-100% on 390 (12 px each). Only art here is visible at all; design the outer 6% as the real "booth" (full-height pillar and awning edge), not the old outer 12%.
- Above the crown: only on 390, y 5.6-18.0% (105 px on a 390x844 screen, 290 px on the 1080x2340 canvas, between the pill row and the crown). On 360 this band is cropped. Put the optional decoration here (a string of marquee bulbs or pennants); it must still read as calm wall.
- Arch-shoulder corners: the cabinet frame is not rectangular, so wall shows beside the crown (about y 25-31% on 360, 18-24% on 390, x 6-30% and 70-94%). Keep it calm.
- Floor strip between cabinet base and dock: 12 px on 360, 48 px on 390 (y 83.7-89.3%).
- Everything else behind the cabinet window is hidden: smooth gradient only.
Do not put anything that must be seen in y 0-17.95%; it is invisible on 360 and only a calm wall on 390 outside the pill row.

## 4. Composition and depth (three flat planes)
1. **Far plane, wall and spotlight.** Vertical gradient `#1E1B4B` (top) to `#110E33` (bottom). A soft radial stage spotlight behind the cabinet, centred at 50% x, 48% y, about 72% of the width, `#5B217A` fading to `#3B1254` and then to the wall colour. A faint warm rim glow `#FFD43B` at 15% opacity tied to the crown: centred at y 25% (the crown top sits at 25.4% on 360 and 18.0% on 390), a wide ellipse spanning about y 17-33% so it sits behind the crown on both phones.
2. **Mid plane, booths.** Soft geometric arcade booth silhouettes (pillars, scalloped awning edges) in the visible side strips only (outer 6% left and right; 3.1% is all 390 shows), in `#240938` and `#2B2873`. Optional marquee bulbs or pennants in the band above the crown (y 6-18%, visible on 390 only). The rest stays completely calm. Keep them darker than the spotlight so the eye goes to the middle.
3. **Near plane, floor and sparkle.** A floor shelf whose top edge sits at y 82.5% (it lands at 83.8% on 360 and 80.8% on 390; feather the edge over y 81-85% so both look right): `#090418` with a thin lighter top edge `#5B217A` at 90% opacity. Sparse golden bokeh dots `#FFE66D` (core `#FFFBD1`, 6-10 dots, 15-45% opacity) and two or three tiny cyan sparks `#00E5FF` in the dark side margins only.

## 5. Palette
`#1E1B4B`, `#110E33`, `#5B217A`, `#3B1254`, `#240938`, `#2B2873`, `#090418`; accents `#FFD43B` (15% rim glow), `#FFE66D` bokeh, `#00E5FF` sparks. No greens (they belong to Aqua Marsh). Keep overall luminance low: the cabinet frame is cream, blue and gold and must pop.

## 6. Lighting and calm rules
- One light source: a stage spotlight from above-centre. No light rays crossing the centre column, no lens flares.
- Contrast stays below the cabinet's own: no element behind the cabinet brighter than `#5B217A`.
- Nothing may look like a UI element (no rounded buttons, coins or marbles) and nothing animated is implied.
- The egg reveal dims and blurs this image behind a dark scrim; avoid fine detail that turns to mush when blurred.

## 7. Ready-to-paste image prompt (English)
```
Portrait mobile game background, 1080x2340, flat vector cartoon style with soft shapes, no outlines, no noise, no text. A night arcade corner seen straight on. Deep indigo wall with a vertical gradient from #1E1B4B at the top to #110E33 at the bottom. A large soft radial stage spotlight in the middle, plum purple #5B217A fading to #3B1254, with a very faint warm golden glow #FFD43B as a wide ellipse centred at 25% of the height. The centre of the image is completely smooth and calm, nothing drawn there; nothing important in the top 18%. Only in the outer 6% on the left and right edges: dark geometric arcade booth silhouettes, pillars with scalloped awning edges in #240938 and #2B2873, plus an optional string of marquee bulbs near the top (10-18% of the height). A few sparse soft golden bokeh dots #FFE66D and two or three tiny cyan sparks #00E5FF, only in the dark side margins. A dark floor shelf #090418 below 82.5% of the height with a feathered thin lighter edge #5B217A. Cozy, playful, low contrast, premium casual-game look. No characters, no logos, no UI, no machine, no coins.
```
Negative prompt: `text, watermark, characters, mascot, arcade machine, buttons, coins, marbles, photo-realism, heavy noise, bright lights in the centre, green foliage`.

## 8. Acceptance check (owner and critic)
Opened behind the cabinet at 360x640 and 390x844: the cabinet reads first, the pills and the dock sit on calm dark areas, nothing in the centre competes with PUSH, and the file is 400 KB or less.
