# Hard maps for levels 16-30 (HM-R1..R15)

**Status:** Approved by the owner 2026-12-26; all biomes final 2026-12-28. **Sub-projects:** S4 + S5 of [biome blueprints](2026-12-01-biome-blueprints-design.md). **Branch:** `feat/hard-maps`. **Map data:** [`hard-maps.json`](../../design/terrain/hard-maps.json) (positions, stages, periods, offsets).

## 1. Why
Levels 16-30 today hold only rock and fence placeholders. The owner asked for really hard maps with new obstacles, learned from the look of levels 1-15: one large, symmetric structure per biome that grows over five levels.

- **Goals:** each biome has its own idea; L20, L25 and L30 are real challenges; every death was announced on screen.
- **Not in this work:** new rules for snake, skills, quotas or speed; the bird; steering mangoes into the structures (decide after the playtest); the random director.
- **Would be a failure:** a snake sealed in with no way out, a hit without a warning, or a phone that stutters.

## 2. Owner decisions
1. L16-20 "Coconut Fort" and L26-30 "Shifting Garden" approved 2026-12-25.
2. L21-25 is option B "Cat Street", approved 2026-12-26. Cat and chicken are back; this replaces the "parked" part of decision 4 of 2026-12-01. Reopened and approved again by the owner on 2026-12-28 on the moving mockup (`docs/design/mockups/d4/biomes/`), with one change: chickens are slower on L23 only (the bot that only reacts falls from 14 to 2 of 40 there); the number is set with the bots in slice 2. **Set 2026-12-29:** 300 ms per cell on L23, 220 from L24. The bots do not show it as easier: 600 runs of the one that only reacts clear L23 in 8-10 % at 220, 7-11 % at 300, 9-12 % at 400 and 13-18 % at 550 ms. What makes L23 steep is that the fast monster is there at all, so the owner's play decides. **Made easier 2026-12-29 (owner asked):** on L23-25 the pots walk three cells at the outer corners of the houses, 350 ms per cell; numbers and reasons in DECISIONS.
   **Names (owner 2026-12-28):** `cat` is now the one-eyed jelly, `chicken` the peeking pot; the map is called "Sneaky Street" (lead).
3. Approved 2026-12-26 with this design: bombs first appear at L28 instead of L30 (HM-R13), and the Shield rule (HM-R7).

## 3. The maps
| Biome | Idea | Stage 1 | Stage 2 | Stage 3 | Stage 4 | Stage 5 |
|---|---|---|---|---|---|---|
| 4 (L16-20, 15 x 15) Coconut Fort | walled court, two gates that never shut together | rocks, 2 coconut lanes | court walls, 2 gates | spikes W/E | walls close | 2 vertical lanes, court spikes |
| 5 (L21-25, 15 x 15) Sneaky Street | street between two houses | front walls, 2 cats | back walls | 2 chickens | 2 gates | 2 gates, 2 chickens |
| 6 (L26-30, 17 x 17) Shifting Garden | hedges that open in turn | walls, hedge pair N/S | storm ring | hedge pair W/E, **2 bombs** | 2 cats, spikes; from here all dangers take turns (HM-R15) | hedges twice as often |

Levels cleared by a bot out of 40 (plans ahead / only reacts, 250 ms late):

| L16 | L17 | L18 | L19 | L20 | L21 | L22 | L23 | L24 | L25 | L26 | L27 | L28 | L29 | L30 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 40/27 | 40/21 | 40/22 | 40/11 | 40/8 | 40/17 | 40/14 | 40/10 | 40/4 | 40/3 | 40/37 | 40/32 | 40/26 | 40/9 | 40/15 |

These compare maps with each other; they do not forecast people. 40 runs are a rough number: with 300 runs the reacting bot clears 16, 19 and 9 % of L23, L24 and L25.

## 4. Approaches
| | Idea | Trade-off |
|---|---|---|
| **A. One new family for authored pieces (chosen)** | `src/core/hazards/pieces.ts` owns every timed piece, reuses the shared cycle, mover and blast blocks, and hands the existing view types to the renderer | One new state key; the random families and their tests stay untouched |
| B. An authored mode inside each family | gate, spike, coconut, npc, bomb, shrink and maze each learn fixed positions and repeating | Seven files get two lives each; easy to break the director-on behaviour |
| C. Let the director spawn at listed positions | Least code | One spawn at a time with random timing, so "one gate is always open" cannot be promised |

The lead decided (technical choice).

## 5. Rules
- **HM-R1 Data.** A blueprint in `config/terrain.json` may have `pieces`. A piece has `id`, `family` (`coconut`, `gate`, `spike`, `cat`, `chicken`, `hedge`, `shrink`, `bomb`), `stage` 1-5, its place (`cells`, `route`, `lane`, or the outer ring for `shrink`), `periodMs`, `offsetMs`, and optional `fromStage` with another period or offset. `rows` keep only `R F I M`. Phase lengths (warn, open, closed, up, cell time, countdown) come from `balance.json`; a cat or chicken may have its own `cellMs`, and `fromStage` gives it another speed later (`periodMs` is always the round trip; a walking monster takes the new speed at the first cell of its route); for hedges only warn and fade are there, and up = half the period - warn - fade (the draft data already matches; its `timing` blocks are dropped when it moves). The parser rejects unknown families, places off the grid, on `R`/`F` or on another piece (coconut lanes may cross each other), and a period shorter than the phases.
- **HM-R2 Biome clock.** All pieces share one clock, `biomeTimeMs`. It is 0 at the start of a run and at a biome change, runs on through level-ups, stops with the game, and is not slowed by Slow-mo (as today's timed obstacles).
- **HM-R3 Repeat.** A piece never expires. Its phase follows from `(biomeTimeMs - offsetMs) mod periodMs`, so the same time gives the same board. Phases keep the look and warning of their family's spec (MEC-013, 014, 015, 017, 018, maze).
- **HM-R4 Joining.** At a level-up, new gates and spikes show at once in their harmless state. Every new piece turns harmful only from its next own cycle start, with its normal warning. At a run start this holds for all pieces. A cat or chicken walks its route without a pause, so its warning (1500 ms, whole route lit) comes only before it first enters or returns, just ahead of a cycle start.
- **HM-R5 Faster at stage 5 of biome 6.** The hedges (until 2026-12-29 the storm too) change to the short period together, at the next multiple of the long period (28,800 ms). Both hedge pairs are then down, so they can never be up together. In the data this is `fromStage` with the new `periodMs` (it must divide the first one) and, if needed, `offsetMs`.
- **HM-R15 Taking turns (owner 2026-12-29: too much at once, let the obstacles alternate).** A piece may have `turn: {roundMs, fromMs, toMs}`: only the cycles that start in this part of a round run; `roundMs` is a multiple of its period. A cat or chicken warns before its turn, walks whole trips and leaves from the first cell of its route; held up by the body, it finishes late. Not for hedges, the storm and pieces with `fromStage`. Biome 6 has a round of 28,800 ms: spikes from 0, storm from 5,800, cats from 14,400, bombs at 19,200 and 22,800. The hedge doors go on through all of it.
- **HM-R6 Never on the snake.** A gate, spike or hedge cell does not rise under the snake; it keeps warning until free. Cats and chickens wait for the body and go on later than the beat. That drift was checked: no map gets sealed and no hidden trap appears. A coconut shatters on the body. A bomb that cannot land because of the snake lands late with its full countdown, and skips a cycle that would start before its blast.
- **HM-R7 Shield.** What a Shield breaks is gone until its next cycle and comes back with its normal warning; a cat or chicken comes back one period later. A wall cell stays broken for the level, as today. The storm ring cannot be broken. (Today's "for good" would remove a repeating gate for five levels.)
- **HM-R8 Mango and orbs.** They never land on gate, spike, hedge or bomb cells, inside a bomb's cross, or on a cat or chicken route. Coconut lanes and the storm ring block them only while warning or active; what already lies there follows today's rules of those families. A mango on a cell of a new gate, spike, hedge, bomb, bomb cross or animal route is placed again and an orb there expires, as with new walls.
- **HM-R9 Reachable.** For the way to the mango, a hedge is a wall while up or warning; gates and spikes are not walls, because they open again within one cycle. The storm ring, a landed bomb and an animal's own cell are walls as today. The storm always runs on time (today it waits when the mango would be cut off): it moves a mango off the ring first.
- **HM-R10 Biome change.** All pieces turn harmless at once and crumble with the terrain before the grid grows; then the new biome's clock starts at 0.
- **HM-R11 Limits.** The `maxActive` caps of the random director do not count authored pieces. Per level: rock, fence and timed objects together at most 40 (a cat, chicken, bomb, gate, spike or hedge cell counts as one; of two hedge pairs that are never up together only one counts; the highest is 38).
- **HM-R12 Checks.** The quick checks (grid, overlap, symmetry, start lane, connected when open, limits) run in the parser and the test suite. The full search over time (never sealed, no hidden trap, bots) becomes `tools/terrain/check-maps.mjs`, run when a map or a timing changes. Before the owner plays a new map or obstacle, `tools/qa/frameCheck.mjs` must pass on its levels (owner 2026-12-29).
- **HM-R13 One new thing at a time.** Coconut L16, gate L17, spike L18, cat L21, chicken L23, hedge L26, storm L27, bomb L28. While the director is off, introductions come from the pieces, not from the level table: the first time a family appears, the bar shows its existing message. Cat and chicken share one ("Pets on patrol", L21), so L23 has none. Bombs at L30 would have been new inside the hardest level.
- **HM-R14 Determinism.** Same seed and input give the same run. Pieces run only while the director is off (as shipped). Results of biomes 1-3 stay the same with either setting; biomes 4-6 change, with the director on only through the new walls.

## 6. Order of work
| Slice | Content | Stop |
|---|---|---|
| 1 | Pieces family, clock, coconut + gate + spike, biome 4 | Owner plays L16-20; Redmi 12 fps at L20 |
| 2 | Cat + chicken, biome 5 | Owner plays L21-25; adjust L23 if it is too steep |
| 3 | Hedge + storm + bomb, biome 6 | Owner plays L26-30; Redmi 12 fps at L30 |
| 4 | Real art for the seven new obstacles | Owner approves a mockup first |

Slices 1-3 use the simple shapes the game already draws for these families, so the play can be judged before art is made. The DBG panel starts a run at any level.

## 7. Risks
- **Speed:** up to 38 live objects, drawn as `Graphics` today; the storm ring adds 64 cells. Measured after slices 1 and 3, before art.
- **Too hard:** periods, offsets and stages are data, so a map can be softened without code.
- **`placeMango` touches almost everything (GitNexus: critical):** it stays unchanged; the new family only reports reserved cells.
- **Level-up chain and run start (high):** covered by tests on joining, biome change and starts in the middle of a biome.

## 8. Specs that change with the build
GDD 5.1 and 5.4 (biome themes, fixed timed obstacles); biome blueprints (format, decision 4, BP-R8, BP-R14); MEC-003 (introduction message with the director off); notes in MEC-013, 014, 015, 017 and 018 that authored pieces follow HM-R3..R8.
