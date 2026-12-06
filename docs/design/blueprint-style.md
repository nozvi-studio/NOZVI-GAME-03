# Blueprint style guide (owner's design language)

Learned from the owner's hand-made biomes 1-3 in the blueprint editor (2026-12-03). Use it when drafting biomes 4-6 or proposing changes; the owner's map always wins over this guide. Rules of the format and checks: BLUEPRINTS spec (BP-R1..R14). Cell code = kind + stage (`R` rock, `F` fence, `I` ice, `M` mud; stage 1..5 = level inside the biome).

## Reference maps (final stage, x = column, y = row)
| Biome | Grid | Kinds | Shape | Stages |
|---|---|---|---|---|
| 1 Twin Stones | 11 | rock | three horizontal bars stacked at y3 / y5 / y7, centred | S1 top bar (3), S2 bottom bar (3), S3 nothing, S4 both bars capped to 5, S5 centre bar (3) |
| 2 Field Corner | 13 | fence | four corner brackets around an open centre | S1 two 3-bars (top-left, bottom-right), S2 they turn into L brackets, S3 nothing, S4 small 3-cell L at the other two corners, S5 two vertical 3-cell rock posts (180° pair) in the open centre (owner 2026-12-06) |
| 3 Ice Channel | 13 | fence + rock + ice | four corner posts, centre 5 x 3 ice slab, rock walls top and bottom centre | S1 two posts (180° pair) + two ice strips, S2 the other two posts, S3 the middle ice row, S4 rock bars top/bottom, S5 bars thickened to 2 rows |

## Lead drafts in this style (2026-12-06, owner to edit in the editor)
| Biome | Grid | Kinds | Shape | Stages | Rigs |
|---|---|---|---|---|---|
| 4 Avalanche Steps | 15 | rock + mud | two rock staircases (180° pair) around a centre mud strip; off-diagonal posts turn into L walls with 1-cell doors | S1 top-left / bottom-right bars + mud strip (3), S2 risers, S3 nothing, S4 second steps + two posts, S5 posts bend toward the steps, mud strip 5 | 24 |
| 5 Backyard Pens | 15 | fence + rock | four 4-cell fence pens facing a centre lane (mirror on both axes), rock bar in the lane | S1 two pen tops (180° pair), S2 the other two, S3 nothing, S4 pen legs (2 per pen), S5 centre rock bar (3) | 27 |
| 6 Final Garden | 17 | fence + rock + ice | broken fence ring (corner Ls, 3-wide doors, 90° rotation), ice cross centre, rock bars guard each door from outside | S1 two corner bars (180°), S2 the other two, S3 bars bend into Ls, S4 ice cross, S5 four outer rock bars | 32 |

## Principles
1. **Symmetry.** The final map is mirror or 180° symmetric. Pieces arrive in symmetric pairs: often a 180° rotation pair first, then the pair that completes the full symmetry.
2. **Short pieces.** Basic piece = 3 cells (bar, post, or a 3-cell L). Longest run = 5.
3. **Grow, do not scatter.** Later stages extend, cap, bend or thicken shapes the player already knows (caps, L turns, a second row). New spots appear only as the mirror of an existing shape.
4. **Breather stages.** Some stages add nothing (biome 1 S3; biome 2 S3 and S5). Not every level gets harder.
5. **Open edges.** Keep a free ring of at least 2 cells inside the border; at most one late stage may come within 1 cell of the edge (biome 3 S5).
6. **A centre idea.** Each biome has one readable centre: stacked lanes (1), an open arena (2), an ice slab (3). Corridors between pieces are 1 wide and short; doorways between corner pieces are about 3 wide.
7. **Low density.** Final solid cells are about 11-14% of the grid (biome 1: 13 / 121, biome 2: 18 / 169, biome 3: 24 / 169 plus 15 ice).
8. **One theme per biome.** Biome 1 rocks only, biome 2 fences only, biome 3 mixes kinds and introduces ice as the centre feature.
9. **Gentle start.** Stage 1 is small: 3 cells in biome 1, 6 in biomes 2-3 (plus ground tiles).
