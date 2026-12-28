# Prompts of the board pieces (BOARD-ART-R12)

Drawn by Codex image generation, 2026-12-28, in three rounds; reviewed by agy; the owner chose gate A without the padlock and the golden coconut. Files named `gateA_*` below became `gate_*`. After round 2 the lead shortened the tips of `spike_warn` to about half. Masters are cut with `tools/art/boardArt.py --cut`.

---
## Board pieces for biome 4 (first set)

You are the artist of "Mango & Snake", a bright, juicy, playful snake game on phones. Draw the sprites below with IMAGE GENERATION. They stand on the board next to two characters that already ship and are the quality bar: the purple spiky puff (rock) and the coral jelly cube (fence). See the attached pictures: `board-biome3-now.png` and `board-biome4-now.png` are real game frames (rock and fence are finished; dots, dashes and arrows in the biome 4 frame are the placeholders you replace), `concept-spike-coconut.png` is the approved concept, `concept-rock-fence.png` shows the family.

### How it is seen
One piece is one cell: 20-31 CSS px on a phone, 60-93 real px. So: ONE big simple shape, thick dark tinted outline (never pure black), glossy top light, 2-3 colours, big simple face where a face is asked for. Seen from above with a slight front tilt, like the rock and fence. No fine detail, no text, no glow, no sparkles, no cast shadow, no motion lines.

Floors behind it: biome 4 `#9B4612` / `#A14B16` (orange brown), biome 5 `#33308E` / `#3C39A3`, biome 6 dark violet. A piece must stand out on all three. **A brown coconut on the orange-brown floor disappears: that is the main thing to solve.**

### Fairness
Safe and deadly must be told apart by SHAPE at 20 px, even in grey. Safe = low, flat, inside its cell, calm. Warning = clearly awake, not yet out. Deadly = tall, full, fills the cell.

### Files: one sprite per file, square, at least 1024 px, centred, filling about 88 % of the square, on flat pure #FF00FF. No pink or magenta inside a sprite. Save in `out/`.
| File | What |
|---|---|
| `spike_flat.png` | SAFE. Round steel hatch, light steel-blue rim, dark hole, three dull tips just visible deep inside. No face |
| `spike_warn.png` | WARNING. The same hatch, same size and place: rim now red, two wide white eyes peek out of the dark hole between hot yellow tips |
| `spike_up.png` | DEADLY. A fiery orange-red-yellow crown of 5 thick spikes bursts out of the same hatch, angry brows. Bright yellow edges, so it does not sink into the orange floor |
| `gateA_open.png` | Gate, direction A, SAFE. A thin flat plate set into the floor, turquoise jelly in a pale frame, a small keyhole in its middle. No face |
| `gateA_warn.png` | WARNING. The plate bulges up a third of the way, a sleepy face opens its eyes, pale-yellow frame |
| `gateA_closed.png` | DEADLY. A big glossy turquoise jelly cube, as large as the coral fence cube, stubborn face, golden padlock on its front |
| `gateB_open.png` | Gate, direction B, SAFE. A round closed wooden-cream lid with a green leaf ring, flat in the floor. No face |
| `gateB_warn.png` | WARNING. The lid is lifted a little, two eyes look out of the dark |
| `gateB_closed.png` | DEADLY. A chubby lime-green cactus-like guard fills the cell, arms crossed, lid on its head like a hat |
| `coconut_shell.png` | Only the rolling body, NO face: round husk with short thick spikes all around, evenly spread, so it can be turned to any angle. Light cream-tan husk with creamy-white spike tips and a dark chocolate outline: bright against the floor. Light evenly from the front, no one-sided highlight |
| `coconut_face.png` | Only the face, no body: big shiny dark eyes, short cheeky brows, wide naughty grin. Cute troublemaker, not evil. About 60 % of the square |
| `coconut_blink.png` | The same face, same place and size, eyes shut in happy arcs |
| `lane_warn.png` | Floor tile: one bold neon-yellow chevron pointing RIGHT with a thick dark-brown edge |
| `lane_rest.png` | The same chevron, thinner and paler cream, clearly quieter |

A gate stands in horizontal and in vertical walls: it must work in both without turning.
The states of one piece must share centre, size and colours, so swapping them does not jump. Make the first state, then use it as the input picture for the others.

### Check before you finish
Cut each sprite out, put it at 31 px and at 20 px on `#9B4612` and `#33308E` next to a crop of the rock and the fence, and look. Redo what is unclear. Save that sheet as `out/sheet.png`.

### Rules
Work only in this folder. Do not touch any other file, do not commit, do not run GitNexus or npm. Delete your temporary files at the end. Report in at most ten lines: what is ready, what you are not happy with.

---
## Round 2: seven sprites to redo (all rules of BRIEF.md stay)
The gates are good: do not touch them. An independent reviewer and the lead ask for these changes. Attached: `review-board.png` (the game board with your sprites, phone size x2) and `review-coconut.png` (left: older version, whose cute face is the goal; right: yours).

Use image generation with your current file in `out/` as input where that helps. Overwrite the file in `out/`. Work on nothing else.

General: outlines are now too black and heavy next to the purple puff and the coral cube. Use a dark tint of the piece's own colour, a little thinner.

| File | Change |
|---|---|
| `spike_flat.png` | Brighter, wider pale steel rim with a clear white highlight, so it shows on dark violet too. Same oval, centre and size |
| `spike_warn.png` | At 20 px and in grey it looks like `spike_flat`. Give it another SILHOUETTE: three hot-yellow spike tips now stick up clearly ABOVE the back rim (about a third of the final height), eyes peek out below them. Red rim, same place and size as `spike_flat` |
| `spike_up.png` | Same crown, but brighter: yellow-to-orange spikes with pale-yellow edges, dark wine-red outline, so it stands out from the orange-brown floor. Angry but playful, not evil |
| `coconut_shell.png` | It reads as a cookie or a sun. Make it a COCONUT: round golden-tan husk with a few short curved fibre strokes, more volume (soft shading around the whole edge, the same on all sides because it turns), short thick cream spike tips. Still clearly lighter than `#9B4612` |
| `coconut_face.png` | Cute, small and kawaii like the older version: two shiny dark-brown round eyes with white sparkles, short cheeky brows, a SMALL smirk with one little fang and a bit of pink-coral tongue, soft coral cheeks. No big toothy grin. About 55 % of the square wide |
| `coconut_blink.png` | The same new face with happy closed eyes, everything else in the same place |
| `lane_rest.png` | Twice as thick, cream with a dark-brown edge, rounded ends. Calmer than `lane_warn.png`, but easy to see on brown |

Check on `#9B4612`, `#33308E` and `#24144D` at 31 and 20 px, in colour and grey, next to the purple puff and the coral cube. Update `out/sheet.png`. Delete temporary files. Report in at most eight lines.

---
## Round 3: two sprites (rules of BRIEF.md stay: 1024 px square, flat pure #FF00FF, tinted outline, no text)
The owner chose gate A and the golden coconut.
1. `out/gateA_closed.png`: use the current file as input. REMOVE the golden padlock completely. In its place the cube gets a small stubborn closed mouth (a short, slightly wavy frown, dark teal like the brows), sitting where a mouth belongs under the eyes. Everything else stays the same: cube shape, size, place, colour, eyes, brows, gloss, pale base. Clean jelly surface where the lock was, no trace of it.
2. `out/coconut_trail.png` (new): only a speed trail, no ball. Three short tapered streaks, pale yellow to orange, solid cartoon shapes with rounded thick ends on the RIGHT and points on the LEFT, for a ball that rolls to the right. Middle one longest. Together about 80 % of the width and 60 % of the height of the square, centred. No outline, no glow, no sparks.
Look at both at 31 px on `#9B4612`, the gate next to the coral cube. Work only in this folder, change no other file, delete temporary files. Report in three lines.

---
## Round 4: ice (rules of BRIEF.md stay: IMAGE GENERATION, 1024 px square, centred, flat pure #FF00FF background, tinted dark outline, no text, no glow, no cast shadow)

Ice is a FLOOR TILE. It never kills: the snake slides on it. It lies in rows of five and two rows deep, so ten tiles touch each other, with the snake, mangoes and rocks drawn on top. Pictures attached: `concept-ice.png` (follow the middle row, "Normal", but flatter), `board-biome3-now.png` (the real board; ice there is the pale placeholder you replace), `concept-rock-fence.png` (family style).

Seen straight from above at 20-31 CSS px. It must look slippery and shiny at once, and calm: not a wall, not a block to bump into. So: no face, no thick side wall, no height, only a thin darker lower lip.
Floors behind it: the deep teal / blue of the biome 3 board in the picture, and dark violet `#33206B`-like for biome 6. Light icy cyan body, almost white shine, medium-dark blue outline that is thinner than on the rock.

| File in `out/` | What |
|---|---|
| `ice_a.png` | Rounded square tile filling about 96 % of the picture (NOT 88 %), so neighbours nearly touch. Light cyan ice, two bold diagonal white shine bands, one small bubble. Few, big shapes |
| `ice_b.png` | Same tile, same size, outline and colours; the shine bands sit elsewhere and are shorter, plus one simple crack or snow star. A field of a and b must look like one sheet, not like a checkerboard: same average brightness |
| `ice_warn.png` | "Ice will form here": only a thick frosty outline of the same rounded square with a bold simple snowflake in the middle; the inside between them is background magenta (empty) |
| `ice_arrow.png` | A single chunky chevron pointing RIGHT, white to icy blue with a dark navy outline, about 60 % of the picture. Shown ahead of the snake while it slides |

Check: cut out, make a 5 x 2 field of mixed a and b at 31 px and at 20 px per tile on `#0F5C6B` and `#33206B` with a rock crop on it. Redo what is unclear. Save as `out/sheet4.png`. Work only in this folder, touch nothing else, no git, npm or GitNexus; delete your temporary files. Report in at most eight lines.

Drawn by Codex 2026-12-28. agy found the full-strength tiles too loud for a floor; the lead shows them at `iceAlpha` 0.75.

---
## snip_wall

Not drawn by a prompt: the middle cube of "snipWall - Jelly Wall (1)" in `docs/design/mystic/challenge/challenge-06-fixedterrain-rotten-snip.webp`, cut along its dark outline and brightened a little for the contrast rule (lead, 2026-12-28).
