# Rare skins: body effects - research and joint proposal

**Status:** research for the owner, 2026-12-26; nothing is decided or built. **By:** lead with a research agent; challenged by Codex and by agy. The full analysis follows the joint verdict; where they differ, the verdict counts.

![Bodies today, without heads](today.png)

## Joint verdict
**Today:** Hamster looks like Pup and Mango-cat like Ginger (both Common); Otter and Red Envelope Cat have no pattern; Axolotl's dots can hardly be seen.

**Rule per tier, readable in one second, also in a still picture:** Common = colour and simple fur marks. **Rare = one chunky emblem of the character on the body, with a calm rhythm and a reaction that runs along the body after eating.** Epic = changes the silhouette (own tail tip, layers, own burst and sound).

| Rare | Pick | Look (size against a bead) | Moves | After eating |
|---|---|---|---|---|
| Red Envelope Cat | Gold flower medallions | 0.65, every 2nd bead; `#FFD23F`, centre `#C81E2B` | gentle rock, moving glint | squash and pop one after another |
| Mango-cat | Rounded mango-slice stripes, no arrows | 0.75, every bead; `#C93B0E`, edge `#FF6B1A` | ripple toward the head | ripple runs faster |
| Hamster | Sunflower seeds | 0.65, every 2nd bead; `#4A2D1F`, stripe `#FFF6E5` | wiggle | seeds swell in turn, as if swallowed |
| Otter | Scalloped river waves with foam | 0.75; `#2B8AE2`, foam `#F4FBFF` | crests roll to the tail | one big wave |
| Capybara | Plump leaves | 0.7, every 2nd bead, tilt alternates; `#6CD938`, rim `#245C1E` | slow sway | leaves perk up |
| Axolotl | Big pearl bubbles with a thick rim; second choice: heart-shaped blush | 0.6 and 0.4; `#FFFFFF`, rim `#B8256E` | bob | bubbles swell |

Codex prefers hearts for the Axolotl, agy bubbles: the mockup shows both.

**Technique (changed after the reviews):** marks are baked pictures in 2-3 poses that belong to each bead. The scrolling strip of the draft is dropped as the main method: it covers the gloss and the eating wave, folds in tight turns and does not exist without WebGL.

![Prototype with the scrolling strip: it covers the gloss and distorts in the turn](prototype.png)

**Particles:** drop the trail on the floor (coins there look like pickups); keep a few larger shapes when eating.

**Order:** 1. moving HTML mockup of all six at phone size, next to Pup and Ginger, on all six floors; 2. owner picks; 3. Mango-cat alone in the game, measured on the Redmi 12; 4. the others. The draft wanted to rebuild all bodies first; both reviewers prefer one skin first, and the lead agrees.

**Needs the owner:** the decision of 2026-12-13 gives a patterned body to Epic only. This proposal lets a Rare have an emblem pattern and keeps the silhouette, tail tip, burst and sound for Epic.

**Limits:** nothing was measured on the Redmi 12; the desktop prototype was faster than today's body, which only ranks the methods.

---

## Full analysis (draft before the reviews)

Date 2026-12-26. Read-only research on `feat/hard-maps`; nothing in the repo was changed. Prices and shards are out of scope.
Labels: **[code]** read in code or config, **[phone]** recorded in PLAYTEST on the Redmi 12, **[desktop]** measured today on this PC, **[estimate]** my judgement, not measured.

## Short answer
- There are 6 Rare skins and no Epic skin in the game yet. Three Rares barely look Rare during a run: **Hamster is almost a copy of Pup** (Common), **Mango-cat is almost Ginger** (Common), and **Otter has no pattern at all**.
- Suggested step: Common = still pattern. **Rare = one moving pattern that fits the character + one reaction to eating.** Epic = full-body art, own tail tip, death burst, own sound.
- Draw the beads from baked pictures instead of `Graphics`, and put the moving pattern on one scrolling strip on top. In a desktop prototype this was much cheaper than today's body, *including* the moving strip.
- The owner must first allow Rare to have a moving pattern: the 2026-12-13 decision gives "patterned body" to Epic only.

## 1. Current state

### 1.1 Skins and tiers [code]
Source: `config/balance.json:241-316` (`skins.list`), read by `src/game/art/skins.ts:7`.

| Skin | Tier | Pattern (`marking`) | Tail beads | In-run effects |
|---|---|---|---|---|
| snake, tuxedo, duck, fox, pig | Common | none | paler colour (tuxedo pure white) | none |
| ginger | Common | `tabby` stripes | cream | none |
| pup, frog | Common | `spots` | brown / pale yellow | none |
| panda | Common | `patches` | white | none |
| **capy** (`:262`) | Rare | `spineDots`, yellow, pulsing | cream | gold stars on eating, leaf trail |
| **hamster** (`:292`) | Rare | `spots`, tan | cream | pink stars, crumb trail |
| **mangocat** (`:297`) | Rare | `tabby`, orange | cream | orange stars, leaf trail |
| **axolotl** (`:302`) | Rare | `spineDots`, aqua, pulsing | pale pink | aqua stars, bubble trail |
| **otter** (`:307`) | Rare | **none** | tan | blue stars, water-drop trail |
| **envcat** (`:312`, Red Envelope Cat) | Rare | **none** | gold | coins on eating, coin trail |

Koi, sprite and dragon are approved concepts only. Their pattern names are accepted (`src/core/skinProfiles.ts:8`) but `drawSnake` has no branch that draws them.

### 1.2 How the body is drawn [code]
- `drawSnake` (`src/game/render/snake.ts:66-213`) clears and refills one Phaser `Graphics` each frame (`BoardPainter.ts:61,115`). No texture, mesh or sprite is used for the body; the head is a separate rig.
- `computeJellyBeads` (`jellyBodyModel.ts:182-295`) turns the grid path into 1.75 beads per cell, at least 7, with smoothed corners, bounce, tail wag, taper and the eating bulge. It is pure maths and can stay as it is.
- Two passes, tail to head: outline ellipses (`snake.ts:103-113`), then per bead body, belly, marking, mana sheen, golden glow and gloss (`:126-187`).
- Tail tip: **no skin has its own tail shape.** The last 18 % of beads only change colour (`tipStartT` 0.82).
- Every non-Common skin gets a soft pulsing glow at the tail (`snake.ts:96-101`, `skins.ts:46`). The comment and config names say "capy", but the code covers all Rares.
- Rare particles are drawn on a layer **below** terrain and hazards (`BoardView.ts:51-60`, MEC-011-R24), six on eating and at most ten in the trail (`juice.skinFx`). They are not on the body and are the small dots the owner dislikes.

### 1.3 Shared signals that a skin must not imitate [code]
All skins already have: a bulge that runs to the tail after eating; a **gold** wave for a golden mango (`#FFE66D`); a **cyan** sheen when a skill is ready (`#00E5FF`); blinking while invulnerable. So a Rare effect must not be a whole-body gold or cyan flash.

### 1.4 Reduce Motion [code]
Bounce, wag, eating wave, sheen and tail glow stop (`jellyBodyModel.ts:90,127,250,269`; `snake.ts:96,190`). Dots hold a fixed alpha (`snake.ts:158`). Particles are off (`skinAnimMode.ts:26-27`). Patterns stay visible.

### 1.5 Cost
**[phone]** Redmi 12:

| When | L1 | L15 | L26 |
|---|---|---|---|
| 2026-12-19, Chrome (`PLAYTEST.md:86-91`) | 41.6 fps | 17.6-18.7 | 26.8 |
| 2026-12-24, in the app, pass 3 (different setup, do not compare) | 52-54 fps | 22.5-23.8 | 36.5 (one run) |

`Graphics` triangulation was 17-20 % of CPU samples, plus 8-10 % for batching. That is for **all** `Graphics`, not the snake alone.

**Correction to the task brief and TI-02:** the snake is not the top cost at the start length. TI-56 and `docs/design/code-architecture/README.md` counted 1,093 points for the snake against about 11,300 for HUD, frame and mask at L15. "2956 commands" are array entries, not shapes. The snake becomes expensive when it is long.

**[desktop]** I ran the real `drawSnake` with a recording stand-in (arc point counts modelled on Phaser). It reproduces the 1,093 figure:

| Skin | 4 cells | 15 cells | 30 cells |
|---|---|---|---|
| snake (Common) | 29 fills / 1,093 points | 97 / 3,337 | 205 / 6,901 |
| hamster | 34 / 1,462 | 106 / 3,838 | 222 / 7,666 |
| otter, envcat | 32 / 1,396 | 100 / 3,640 | 208 / 7,204 |
| capy, axolotl | 34 / 1,598 | 109 / 4,549 | 229 / 9,325 |
| **mangocat** | 34 / 2,204 | 109 / 7,276 | 229 / **15,688** |

Mango-cat is the dearest because each stripe is a rounded rectangle of about 400 points.

### 1.6 Readability [desktop, calculated from the config colours]
- **Outlines are safe:** every Rare outline is at least 3.2:1 against both floor colours of all six biomes. Keep the outline unchanged.
- **Body fill is weak for two skins:** Otter is 1.0:1 on biomes 1, 3 and 4 (same brightness as the floor, different hue); Red Envelope Cat is 1.1:1 on biomes 1 and 3. Only the outline separates them.
- **Patterns against the body are weak:** axolotl 1.10, hamster 1.40, mangocat 1.71, capy 2.03. Otter's colour (3.01) and envcat's (3.04) are good but **not used**, because their marking is `none`.

`today.png` (same folder) shows ginger, pup and the six Rares, redrawn from the real code without the head rig.

## 2. The gap

| | Common | Rare today | Rare proposed | Epic (decided, not built) |
|---|---|---|---|---|
| Body | flat or still marking | the same marking set | **one moving character pattern** | full-body art, several layers |
| Eating | shared bulge | + small particles | + **the pattern reacts to the bulge** | + eat-pop ring |
| Tail | coloured beads | + faint glow | unchanged | own tail-tip sprite |
| Death, sound | shared | shared | shared | own burst, own sounds |

Rule of thumb: *Common is a colour. Rare moves. Epic changes shape.* Shape stays out of Rare, so Epic remains clearly better.

**Conflicts with earlier decisions (owner must confirm):**
- `docs/DECISIONS.md`, 2026-12-13: Epic has the patterned body; Rare keeps the plain tail; a Rare body gradient was rejected.
- SKA-R16 / `skinTierProblems` (`skinProfiles.ts:97`) stops the game at boot if a Rare has a tail tip or an Epic marking.

My proposals use flat colours, no gradient and no tail tip. They only relax "pattern = Epic".

## 3. Ideas per Rare skin

Common rules for every idea:
- **Drawing:** technique A or B from section 4. The pattern stays inside the outline, so the visible body, the hit cell and the outline do not change. Nothing is drawn on the floor.
- **Fade** over the tail beads and under the head.
- **Turns:** the pattern bends with the body; no extra turn effect, except where stated.
- **Skills:** the cyan "ready" sheen stays on top and wins.
- **Risk:** all phone costs are **[estimate]** until measured. "Low" = one baked picture set plus at most one strip.
- **Size:** the body is about 0.7 cell wide, roughly 14-21 CSS px on a 360 px wide phone. One large shape per 1-2 beads works; fine detail does not.

### Capybara (calm, leaf on the head)
| Idea | What the player sees, and when | Readability | Draw / art | Risk | Effort | Reduce Motion |
|---|---|---|---|---|---|---|
| **C1 Leaf garland (pick)** | Chunky green leaves lie along the back and sway slowly. After eating they lift one after another as the bulge passes | Bright green on brown is only 1.22:1: needs the dark `#2F7A2A` or brown edge | A, 1 leaf picture in 2 poses | Low | M | Still leaves |
| C2 Yuzu bath | Yellow citrus slices replace the dots and roll as it moves; faster for a moment after eating | Good; similar to today's 2.03:1, plus a dark rim | A, 1 slice, rotated | Low | S | Still slices |
| C3 Warm water | A soft pale wave drifts down the back; a ripple on eating | Medium, may look faint | B, 1 strip | Low | S | Still wave |

### Hamster (greedy, cheeks)
| Idea | What the player sees, and when | Readability | Draw / art | Risk | Effort | Reduce Motion |
|---|---|---|---|---|---|---|
| **H1 Seed snack (pick)** | Striped sunflower seeds sit on the back. On eating, one big seed travels inside the body to the tail with the bulge, as if swallowed | Very good: dark brown on cream 6.2:1 | A, 1 seed; reuses the eating wave position | Low | M | Seeds still, no travelling seed |
| H2 Caramel stripe | A wavy caramel back stripe like a real hamster; it wiggles along the body | Good at `#B8762E` (2.7:1) | B, 1 strip | Low | S | Still stripe |
| H3 Fluffy beads | Beads look like fur puffs and fluff up on eating | Medium; edges could look jagged when small | A, new bead shape | Low | M | Still fluff |

### Mango-cat (the game's own fruit)
| Idea | What the player sees, and when | Readability | Draw / art | Risk | Effort | Reduce Motion |
|---|---|---|---|---|---|---|
| **M1 Flowing tiger arrows (pick)** | Bold orange chevrons flow toward the head and speed up briefly on eating | Better than Ginger's thin bars; use `#C8430C` (2.8:1), not today's 1.7:1 | B, 1 strip. **Prototype made** | Low | S | Still chevrons |
| M2 Ripening | Colour patches change green to yellow to red along the body | Green may merge with biome 1; close to the rejected gradient | A, tint per bead | Low | S | Fixed colours |
| M3 Juice shine | A wide pale shine crosses the body once after eating | Weak alone; must not look like the skill sheen or golden mango | B or A | Low | S | None |

### Axolotl (water, soft)
| Idea | What the player sees, and when | Readability | Draw / art | Risk | Effort | Reduce Motion |
|---|---|---|---|---|---|---|
| **A1 Bubble jelly (pick)** | Large round bubbles drift inside the clear pink body from tail to head; a cluster rises after eating | White bubble with a deep pink rim `#B02E72` (3.3:1). Today's aqua is 1.1:1 | B, 1 strip with 3 bubble sizes | Low | S-M | Still bubbles |
| A2 Gill frills | Small pink fronds painted along both sides, waving | Must stay inside the outline: only about 0.06 cell is free to the cell edge | A, 1 frond in 2 poses | Low, but shape is Epic territory | M | Still fronds |
| A3 Happy blush | Heart-shaped blush spots; they flush deeper as the bulge passes | Good in deep pink | A, 1 spot | Low | S | Still spots |

### Otter (river)
| Idea | What the player sees, and when | Readability | Draw / art | Risk | Effort | Reduce Motion |
|---|---|---|---|---|---|---|
| **O1 River on its back (pick)** | A bright water ribbon with white wave crests flows along the back; eating sends one bigger wave to the tail | Very good: blue 3.1:1, white 5.8:1. It also fixes the brown body on biomes 1, 3 and 4 | B, 1 strip | Low | S-M | Still ribbon |
| O2 Shell collection | Cream shells and pebbles on the back; each hops as the bulge passes | Good, cream 3.9:1 | A, 2-3 pictures | Low | M | Still shells |
| O3 Wet shine after a turn | A short glossy sweep after each turn | Turns are frequent, so it can annoy | A | Low | S | None |

Note for O1: keep a constant ribbon with white crests, so it is not mistaken for the cyan "skill ready" sweep.

### Red Envelope Cat (Lunar New Year)
| Idea | What the player sees, and when | Readability | Draw / art | Risk | Effort | Reduce Motion |
|---|---|---|---|---|---|---|
| **E1 Lucky medallions (pick)** | Gold flower coins like the one on its forehead sit on every second bead. On eating they flip one after another toward the tail | Good, gold on red 3.0:1 | A, 1 coin; flip = horizontal squash | Low | M | Still coins |
| E2 Gold cloud ribbon | A festive gold cloud line scrolls slowly | Good; most premium look, may feel Epic | B, 1 strip | Low | S-M | Still ribbon |
| E3 Tassel tail | A gold tassel swings at the tail like on its ears | Good | 1 sprite | Low | M | Still tassel; **breaks the "tail tip = Epic" rule** |

Note for E1: today's coin **trail** leaves gold coins on the floor. They may read as something to collect; consider removing it when E1 lands. This is a guess to check with players.

## 4. Technique

### Recommendation: A + B together
**A. Baked beads.** Draw each skin's bead pictures (outline, two body tones, tail, pattern poses) once into one small texture when the run starts. Each frame, place two pooled `Image` objects per bead with position, rotation and scale from the existing `computeJellyBeads`.

**B. One pattern strip.** One `Rope` above the beads carries a repeating pattern. Move its texture coordinates to make it flow.

A carries C1, C2, H1, H3, M2, A2, A3, O2, E1; B carries C3, H2, M1, A1, O1, E2.

### Why this is right for this code
- **The old objection no longer applies.** The 2026-12-13 decision rejected baked stamps because stamps on top of a `Graphics` body cannot keep the overlap order. If the **whole bead** is an image, the images overlap in the right order by themselves.
- **It is also a real TI-02 fix**, not an extra load on top.

**[desktop]** Prototype: real Phaser 3.90 build, real bead maths, Mango-cat, board mask on, headless Chrome, median of 300 frames. The browser clock steps are 0.1 ms, so small values are coarse. Repeated runs agreed within about 0.2 ms.

| Render time per frame (whole small test scene) | 4 cells | 15 cells | 30 cells | GL draw calls |
|---|---|---|---|---|
| Today's `Graphics` body | 0.3-0.4 ms | 0.8-1.0 | 1.6-1.8 | 2-3 |
| A: baked beads | 0.1 | 0.1 | 0.1 | 2 |
| A + B: beads and moving strip | 0.1 | 0.1-0.2 | 0.1-0.2 | 4 |

These numbers rank the options. **They do not predict the phone**, and the prototype skips the eating wave, sheens and tail glow. `prototype.png` shows A + B with the M1 chevrons.

### Phaser 3.90 facts, checked in the installed source (`node_modules/phaser/src`, version 3.90.0)
| Fact | Where |
|---|---|
| Filled paths are triangulated again on every render | `renderer/webgl/pipelines/MultiPipeline.js:787-843` |
| Circles use about 100 points at any size; ellipses default to 32 | `gameobjects/graphics/GraphicsWebGLRenderer.js:70`; `Graphics.js:1231-1239` |
| `Rope` is WebGL only; the Canvas renderer is an empty function | `gameobjects/rope/Rope.js:33`, `RopeCanvasRenderer.js` |
| `Rope` flushes the batch and uses a triangle strip, so each rope costs extra draw calls (+2 in my test) | `RopeWebGLRenderer.js:44`, `RopePipeline.js:55` |
| `Rope` has one constant width. For our tapered tail we must write `vertices` ourselves and leave `dirty` false | `Rope.js:894-942`; `RopeWebGLRenderer.js:59` |
| `updateUVs` only stretches the frame along the rope. There is no scroll option; we write the public `uv` array (worked in the prototype) | `Rope.js:765-840` |
| Repeating needs a texture with power-of-two sides, on its own (not inside an atlas) | `WebGLRenderer.js:2171-2175` |
| One tint and alpha per vertex, so the strip can fade at the tail | `RopeWebGLRenderer.js:87` |

The online Rope page now documents Phaser 4.3, so the installed source is the authority: https://phaser.io/oss/docs/api-documentation/class/gameobjects-rope

### Trade-offs

| Option | For | Against |
|---|---|---|
| **A + B (recommended)** | Cheap, flexible, small art, helps TI-02 | Body must be rebuilt and compared by eye with today's look |
| More `Graphics` markings | No new system | Adds triangulation, worst on long snakes |
| Whole body as one rope | Fewest objects | Loses the bouncy bead shape the owner approved |
| Strip over today's `Graphics` | Smallest first step | Keeps the expensive body and adds a flush |
| Shader | Very smooth | Hard to maintain, new risk on the weak GPU |

Points to solve in the build:
- **Corners:** in the prototype the chevron gets thin and distorted in a tight U-turn. Use about 3 strip points per cell instead of one per bead, and test S-bends.
- **Memory [estimate]:** about 0.5 MB for a 512x256 bead texture plus 16-64 KB for a strip, for the equipped skin only. Rebuild after a lost graphics context.
- **Sharpness:** with the canvas limited to 2x (`renderScaleMax`), 128 px frames cover a bead on the largest cells.
- **Blinking and draw order:** the new objects must take the snake layer's alpha and its place between `skills` and `overlay`.
- **No WebGL:** beads still work, the strip is missing; bake a still pattern into the beads.

## 5. Ranking and order

| Order | Work | Why | Effort |
|---|---|---|---|
| 0 | Mockup, owner's choice | Project rule | S |
| 1 | Baked beads for all skins, **same look as today**; Redmi 12 before / after | Shared base; tells us whether there is room | M |
| 2 | **Mango-cat M1** | Prototype exists; the game's signature skin; most expensive body today | S |
| 3 | **Otter O1** | Weakest Rare today; same strip | S-M |
| 4 | **Hamster H1** | Looks like Pup today; clearest joke | M |
| 5 | **Red Envelope Cat E1** | Has no pattern today; natural before Lunar New Year | M |
| 6 | **Axolotl A1** | Pattern nearly invisible | S-M |
| 7 | **Capybara C1** | Already reads best | M |

Total **[estimate]**: M + six S-M slices. Steps 2 and 3 already test technique B, 4 tests A.

**Gate after steps 1 and 2:** Redmi 12, same build and bot, levels 1, 15 and 26, snake of 4, 15 and 30 cells. Step 1 must not be slower. For each effect, keep the existing rule for Epic patterns: slowest 5 % of frames at most 10 % worse. If it fails, freeze the pattern and keep only the eating reaction.

### What the comparison mockup should show
1. One row per Rare: **today / pick / second idea**, moving, with the real head picture.
2. The Common look-alike next to it (Pup by Hamster, Ginger by Mango-cat) to judge the step.
3. Real phone size first (360 px wide), with a zoom switch. Never judge only the enlarged version.
4. All six floors, with a rock, a fence and ice beside the body.
5. Snake of 4, 15 and 30 cells; a straight line, a U-turn and an S-bend.
6. Buttons: eat, golden mango, skill ready, blink, Reduce Motion.
7. Particle trail on / off, to decide whether it is still needed.

## 6. References
| Reference | What it supports | Strength |
|---|---|---|
| [PixiJS mesh guide](https://pixijs.com/8.x/guides/components/scene-objects/mesh) | A rope bends a texture along points; "often used for trails, snakes, and animated ribbons"; the texture can repeat | Good, official (technique) |
| [Forum: animating a texture along a rope](https://www.html5gamedevs.com/topic/44164-animating-texture-along-piximeshrope/) | Repeat the texture and shift its coordinates: the same method as B | Medium |
| [Rocket League animated decals](https://gamersdecide.com/articles/rocket-league-best-animated-decals) | Moving body patterns as a wanted cosmetic: 20XX (colours mix along stripes), Storm Watch (swirl shifting dark to light) | Medium, fan article; tiers not stated there |
| [Slither.io custom skins, fan wiki](https://slitherio.fandom.com/wiki/Extra_Skins) | Players build a colour sequence along the body: long-body patterns matter | Weak: search summary only, page did not open |
| [Snake.io Gold Pass](https://snake.io/blog/?p=1501) | Exclusive skins sold through a pass | Weak: search summary only, says nothing on effects |

**Nothing solid found** on animated body patterns in Snake.io, Slither.io, Worms Zone, Little Big Snake or Snake Clash, or on how they separate tiers by effect. The Brawl Stars page cited in our skins research lists **prices only**; it does not support its "higher tiers add animation" claim. My tier step is therefore a design judgement, not a copied market rule.

## 7. Owner decisions
1. May a Rare have a moving pattern (changes the 2026-12-13 rule), with Epic keeping its tail tip, full-body art, death burst and sound?
2. One pick per skin from the mockup.
3. Keep, shrink or remove the small particle trail once the body moves?
4. Rebuild the body with baked pictures first (recommended), or try one effect first?

## 8. Not certain
- Phone cost of every idea; no Redmi 12 was used today.
- How much of the phone's triangulation time belongs to the snake; the profile was not split.
- Whether baked beads can match today's jelly look exactly; the prototype is close, not compared pixel by pixel.
- Whether motion near hazards distracts players; only a play test can tell.
- Effort sizes are estimates.

