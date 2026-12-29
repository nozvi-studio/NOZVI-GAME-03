# Board art: every biome piece as a picture or a rig (BOARD-ART-R1..R14)

**Status:** Direction, scope and order approved by the owner 2026-12-28 (pictures for the map, rigs for characters); the look is approved at Gate A. **Plan:** [2026-12-28-board-art.md](../../plans/2026-12-28-board-art.md). **Builds on:** ART-005 (look and fairness rules), HARD-MAPS (HM-R1..R14, slice 4), RUN-LOOK.

## 1. Why
The backdrops of all six biomes are finished, and rocks and fences are drawn characters. Every other piece on the board is still drawn by code: thin lines, dots and flat boxes. From level 11 on the board looks unfinished next to levels 1-10, and in biome 4 a resting spike is three dots.

- **Goal:** everything a player can meet on the board in levels 1-30 is a drawn picture of the same quality as the rock and fence of biomes 1-2.
- **Not in this work:** rules, timings, hit cells, maps, sounds, backdrops, floors, frames; new looks for rock and fence (they are the reference).
- **Would be a failure:** a cell that looks safe while it kills, or a phone that gets slower.

## 2. What changes

| Piece | Biomes | Today | Source of the new picture |
|---|---|---|---|
| Spike | 4, 6 | dots, triangles | concept `challenge/v2/v2-02` |
| Gate | 4, 5 | dashed line, bar | **no concept yet**: new, two directions to choose from |
| Coconut + lane | 4 | circle, arrows | concept `v2-02`; layers of the lab rig `coconut` as reference |
| Ice + slide arrow | 3, 6 | flat box, lines | concept `v2-02`; layers of the lab rig `ice` as reference |
| Slow and fast patrol monster (`cat`, `chicken` in the code) + route (pictures) | 5, 6 | box with ears, circle | concept `challeng-03`, row `npc` (fat jelly blob, beetle); owner 2026-12-28, the pair is still to be picked |
| Hedge | 6 | glowing bars | concept `challenge-05` (Peekaboo Maze) |
| Storm ring | 6 | hatched boxes | concept `challenge-05` (Bubble Squeeze) |
| Bomb + blast | 6 | circle with digit | concept `challenge-04` (Pop Bomb) |
| Tail Snip wall | all | recoloured code rock | concept `challenge-06` (Jelly Wall) |
| Rock and fence with Reduce Motion or without WebGL | all | old code rock and fence | still frames taken from the shipped rigs |

**Left as they are**, because no level shows them while the random director is off: mud, rising stones, thief bird, rotten-mango rock. If one comes back, it needs a picture first. Mud also waits for the owner's choice of concept (ART-005 Q2).

## 3. Approaches
- **A. Pictures for the map, rigs for characters (chosen, owner 2026-12-28).** Map pieces come from one picture atlas, drawn as sprites. One texture for all pieces; states are frames, motion is simple math (scale, turn, fade). One draw batch, and no shapes to cut into triangles every frame, which is a known cost on the Redmi 12 (TI-03, TI-56).
  ~~Cat and chicken are Rigby2D rigs like the skins~~ replaced 2026-12-29: the patrol monsters are one-piece front views, so layers and math do it (R14); rock and fence keep their rigs.
- **B. A Rigby2D rig for every piece,** as for rock and fence. Livelier, but each cell costs CPU (TI-04), biome 6 can have 38 pieces plus 64 ring cells, and the owner stopped the ice and mud rigs on 2026-12-19.
- **C. Paint nicer shapes by code.** No download, but it never reaches the look of the rock and fence.

## 4. Rules
- **BOARD-ART-R1 Coverage.** With the atlas loaded, no piece of the table in section 2 is drawn by `Graphics`, in any state, with Reduce Motion on or off.
- **BOARD-ART-R2 Fallback.** If the atlas is missing, today's code drawing is used. A run always starts.
- **BOARD-ART-R3 Fairness.** From the first frame in which a cell can kill, its picture shows the full danger shape, at least 0.90 of its size. A cell that cannot kill never shows that shape (ART-005 ANIM-HAZ-R11).
- **BOARD-ART-R4 Exact cells.** A piece is drawn on the cell the rules use. Coconuts and animals do not glide between cells in this version.
- **BOARD-ART-R5 Warnings.** Warn frames use the shared pulse (`telegraphPulse`). They differ from the rest state by shape, not by colour alone.
- **BOARD-ART-R6 Reduce Motion.** One still frame per state, no pulse, hop or turn.
- **BOARD-ART-R7 Time.** Poses depend only on the snapshot (and the existing hit beat), so pause and Slow-mo hold them. No tween per piece.
- **BOARD-ART-R13 Alive.** Sprites are not stiff: gate and spike land with a squash, resting faces blink by a frame swap, warnings tremble, the bomb swells before it blows. All of it is math on the snapshot time with a phase per cell.
- **BOARD-ART-R14 Layers.** The coconut is shell + face (the shell turns, the face stays upright); the bomb is body + face + fuse spark + digit. The patrol monsters are layers too, not rigs (owner 2026-12-29): jelly = body + pupil + slanted lid (or the blink picture), its pupil follows the snake; pot = body + eyes + lid, which hops with each step and shuts at the ends of the route.
- **BOARD-ART-R8 Contrast.** The outline or the main fill of each piece has at least 3:1 against both floor colours of every biome it appears in.
- **BOARD-ART-R9 Look.** Same family as rock and fence: thick tinted outline (never pure black), glossy top light, simple face, readable at 20 CSS px. Living or angry things have faces; floor things (ice, lane, resting gate) have none.
- **BOARD-ART-R10 Size.** One atlas, at most 1024 x 1024 px and 200 KB as WebP, 96 px per cell. It joins the `run` bundle behind the PLAY gate.
- **BOARD-ART-R11 Speed.** On the Redmi 12, p95 frame time at L15 and L20 is not worse than before this work.
- **BOARD-ART-R15 Rock and fence as pictures (owner 2026-12-28).** The clips a level shows all the time (idle, warning, crumble) are drawn once from the shipped rigs into one sheet per kind (`ui.hazardRig.sheetFps` pictures per second, 96 px per cell) and shown as sprites. Landing, breaking and the angry fence faces of timed hazards stay with the rig. `sheetFps` 0, a missing sheet or a lost WebGL context: the rigs draw everything, as before.
- **BOARD-ART-R12 Sources.** Lossless masters and prompts stay in `assets/raw/`; one script makes the atlas from them.

## 5. Owner decisions needed
1. ~~Scope, including the four pieces that are left out~~ approved 2026-12-28.
2. ~~Order~~ approved 2026-12-28: HARD-MAPS put art after the maps of biomes 5 and 6. This work brings it forward. The pictures for cat, chicken, hedge, ring and bomb are then ready and tested on a preview page, but show up in the game only when HARD-MAPS slices 2 and 3 place them.
3. **Open:** the look, on the mockup page (plan, Gate A), before any game code. The page shows the lab rig of the coconut next to the picture version, so the owner can judge the difference.
