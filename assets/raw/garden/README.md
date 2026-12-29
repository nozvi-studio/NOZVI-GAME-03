# Garden pieces of levels 26-30 (sources)

Eight drawings on flat #FF00FF by agy image generation, 2026-12-29, after the approved concepts `challenge-05` (Peekaboo Maze, Bubble Squeeze) and `challenge-04` (Pop Bomb). The other eleven frames (`hedge_face`, `ring_warn`, `ring_edge`, `bomb_warn`, `bomb_hot`, `bomb_panic`, `bomb_area`, `bomb_area_hot`, `digit_1` to `digit_3`) are made by `tools/art/gardenArt.py`.

The script also gives hedge, storm and bomb their colours: the first version (pale blue, turquoise, pale violet) looked like ice, like the energy orb, and sank into the floor (agy review, 6 of 10).

## Brief
### How it is seen
One sprite is one board cell: 20-31 CSS px on a phone. ONE big simple shape, thick dark TINTED outline (never pure black), glossy top light, 2-3 colours. Seen from the front with a slight tilt from above. No fine detail, no text, no soft glow, no sparkles, no cast shadow. The floor is dark violet `#2C185F` / `#381F78`: every piece must stand out clearly, so blocks are much LIGHTER than in the concept.

### Fairness
Safe and deadly differ by SHAPE, also in grey. Warning = an open frame with an empty middle. Deadly = a full, solid block that fills the cell.

### Files: square, 1024 x 1024, centred, on flat pure #FF00FF
No pink or magenta that is close to #FF00FF inside a sprite: use violet, coral or orange instead.
| File | What |
|---|---|
| `hedge_warn.png` | WARNING. Thick bright lavender rounded-square frame, middle empty (#FF00FF shows through) |
| `hedge_block.png` | DEADLY. Peekaboo Maze block: full glossy jelly cube, light periwinkle-lavender with a dark indigo outline. No face. Fills 94 % of the square, so neighbours look like one wall |
| `hedge_face.png` | The SAME cube, same size and place, with a shy worried face (big round eyes, tiny wavy mouth) |
| `ring_warn.png` | WARNING. Yellow-orange rounded-square frame, middle empty but for one fat yellow chevron pointing DOWN |
| `ring_block.png` | DEADLY. Bubble Squeeze block: full glossy bubble cube, turquoise with a little violet, light rim, dark teal outline. No face. Fills 94 % |
| `bomb_warn.png` | WARNING. Flat round target on the floor: thick coral ring and a coral dot, the rest empty |
| `bomb_body.png` | Round glossy violet bomb with cap and short curved rope fuse, NO face, no spark. The ball is centred; about 88 % of the square with the fuse |
| `bomb_calm.png` | ONLY the face for that bomb: eyes squeezed shut, puffed cheeks. About 50 % of the square, centred |
| `bomb_panic.png` | ONLY the face: wide white eyes, small open mouth. Same place and size |
| `bomb_spark.png` | ONLY a small yellow-orange spark star, about 40 % of the square |
| `bomb_area.png` | WARNING floor tile: thin broken coral-orange corner brackets of a square, middle empty. Quieter than `ring_warn` |
| `blast_core.png` | DEADLY. Fat star-shaped burst, white-yellow centre, orange edge, fills the cell |
| `blast_arm.png` | DEADLY. Straight fat flame band from the LEFT edge to the RIGHT edge of the square, white-yellow middle, orange edges at top and bottom, wavy |

