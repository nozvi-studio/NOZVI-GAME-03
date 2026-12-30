# GDD — Mango & Snake

> Casual-game GDD. Sections marked **[REQUIRED]** must be filled (no `TBD`) before any gameplay code.
> This GDD is intentionally longer than a typical casual GDD because it is the **master overview** from which per-phase specs (`docs/specs/mechanics/MEC-xxx.md`) and plans are generated with Superpowers. The GDD owns intent, scope and phases; exact rules and edge cases belong in MEC specs and win over this file once written.
> Numbers below are **starting values**. They move to `config/balance.json` in Phase 0 and are tuned there; after that, the config is the source of truth and this file links to it.
> **Version:** 0.3 · **Updated:** 2026-11-28 (UI sections synced to the implemented D4 + Mystic UI) · **Owner:** Quốc Khánh Nguyễn
>
> **OPEN (owner)** = proposal waiting for the owner's decision; it blocks gameplay code for that section (AGENTS §5).
> **ASSUMPTION** = the agent's interpretation of the owner's description; confirm or correct before the relevant phase starts.

## 1. Pitch [REQUIRED]
- **One sentence:** A reinvented Snake: climb 30 levels across 6 biomes while the board fights back with ever-smarter obstacles, collect energy to fire off skills at the right moment, and cash every run in for marbles to shoot in a lucky marble machine that drops cute chibi pet skins.
- **Hook (3 seconds in a store/feed):** a familiar Snake board that visibly transforms (rocks landing, ground rising, coconuts rolling) + a chibi capybara/cat/dog "snake" + a juicy marble machine.
- **Reference games and what we take / avoid:**
  - Classic Snake — take: instant readability, one-thumb control. Avoid: static board, no personality, no reason to return.
  - Casual mobile games with a pachinko / marble-drop reward screen (e.g. the owner's reference screenshot, 2026-11-03) — take: the *feel* of a chunky, glowing reward machine and visible odds. Avoid: copying any specific game's layout, icons or art; real-money gacha.
  - Further references: **OPEN (owner)**, optional.
- **Target player (hypothesis, to validate in playtests; age 13+, owner 2026-12-29):** casual mobile players who already know Snake; short sessions (3–10 min), phone in portrait, often sound off; enjoy collecting cosmetics.

## 2. Core loop [REQUIRED]
### 2.1 In-run loop (every 5–30 s)
    Steer to a mango (or an energy orb) → eat → bar fills / energy fills
    → obstacles warn and land, speed rises with level
    → spend energy on a skill to escape or to farm
    → bar full = level up (snake shrinks back to start length) · crash = run over (next run can start at an unlocked checkpoint, §6.4)
### 2.2 Session loop (every 3–10 min)
    Home → pick 2 skills → run (levels 1…30) → results: score + marbles → marble machine → skins / coins → equip skin → next run
- **Core verbs (max 2):** steer; fire a skill.
- **What makes one attempt different:** random mango, energy and obstacle placement (seeded RNG), weighted obstacle director, golden mangoes, skill loadout and timing, checkpoint state.
- **Key decision the player makes every few seconds:** mango (progress) vs. energy orb (future escape) vs. safety (stay away from warnings).
- **Tone:** silly and cheeky ("bựa"). Humor lives in reactions, sounds and pet skins, never in hidden rules. Every death must feel like the player's fault.

## 2b. Mechanics index [REQUIRED]
Each row gets its own spec before its phase is implemented. Status: Implemented / Proposed / Parked.
| ID | Mechanic | Player-facing purpose | Phase | Spec | Status |
|---|---|---|---|---|---|
| MEC-001 | Snake movement, growth, self-collision, **length reset on level up** | Core steering challenge | P0 (port), P1 (reset) | `docs/specs/mechanics/MEC-001-snake.md` | Implemented (P1) |
| MEC-002 | Mangoes: rot timer, golden mango, rotten mango → temporary obstacle | Time pressure, risk/reward | P0, P1, P2 | `docs/specs/mechanics/MEC-002-mango.md` | Implemented (P1) |
| MEC-003 | Level & biome progression: 30 levels, 6 biomes × 5 levels, quotas, speed curve, level up | Short-term goal, escalation, sense of travel | P1 | `docs/specs/mechanics/MEC-003-levels-biomes.md` | Implemented (P1) |
| MEC-012 | Ground tiles: mud (slows the head) and ice (slide until off) patches from L7 and L13 | Readable terrain variety without lethal cost | P2a | `docs/specs/mechanics/MEC-012-ground-tiles.md` | Implemented (P2a) |
| MEC-013 | Rolling coconuts: a telegraphed lane, then a coconut rolls across it (L16) | Reading lanes | P2b | `docs/specs/mechanics/MEC-013-rolling-coconuts.md` | Implemented (fixed lanes in the maps, HARD-MAPS) |
| MEC-014 | Gates that open/close on a rhythm (L17) and spike traps on a global beat (L18) | Pathing + timing | P2b | `docs/specs/mechanics/MEC-014-gates-spikes.md` | Implemented (fixed places in the maps, HARD-MAPS) |
| MEC-015 | Two patrol monsters on a visible back-and-forth route (L21): the one-eyed jelly (slow) and the peeking pot (fast) | Timing | P2b | `docs/specs/mechanics/MEC-015-patrol-npcs.md` | Implemented (authored maps) |
| MEC-016 | Mango-thief bird: shadow on the mango, steals it if not eaten in time (L22) | Time pressure, never lethal | P2b | `docs/specs/mechanics/MEC-016-mango-thief-bird.md` | In the code, not used by any map (random director off) |
| MEC-017 | Timed bombs: countdown, then a plus-shaped blast for one tick (L23) | Area avoidance | P2b | `docs/specs/mechanics/MEC-017-timed-bombs.md` | Implemented (fixed places in the maps, HARD-MAPS) |
| MEC-019 | Fixed terrain: hand-drawn rock and fence maps per level segment, Shield breach, short invulnerability | Pathing | P3 | `docs/specs/mechanics/MEC-019-terrain.md` | Implemented |
| MEC-004 | Obstacle families + director + fairness rules (warn → solid → crumble, never on snake, always a path) | Escalating, readable danger | P0 (port), P2 (new families) | `docs/specs/mechanics/MEC-004-obstacles-director-fairness.md` | Implemented; the random director is off, maps are authored |
| MEC-006 | Energy orbs, energy bar, 4 skills with energy cost and side effects | Clever escapes and farming at a cost | P1 | `docs/specs/mechanics/MEC-006-energy-skills.md` | Implemented (P1) |
| MEC-007 | Skill loadout: pick 2 of the unlocked skills before a run | Strategy before the run; uncluttered phone controls | P1 | `docs/specs/mechanics/MEC-007-loadout.md` | Implemented (P1) |
| MEC-008 | Checkpoints: milestone levels unlock a later start level for new runs, speed ramp, partial energy carry-over | No full reset after a death; makes energy farming meaningful | P1 | `docs/specs/mechanics/MEC-008-checkpoints.md` | Implemented (P1) |
| MEC-009 | Run results & marble reward formula | Every run pays out | P4 | [`MEC-009-marble-payout.md`](specs/mechanics/MEC-009-marble-payout.md) | Approved |
| MEC-010 | Marble machine (pachinko): pegs, bumpers, prize slots, PUSH, public odds, guaranteed egg | Juicy reward moment; collection driver | P4 | `docs/specs/features/2026-12-10-marble-machine-design.md`; prizes: `docs/specs/features/2026-12-29-economy-v2-design.md` | Implemented |
| MEC-011 | Skins, coins, shards, shop, equip | Long-term goal; self-expression | P4 | `docs/specs/mechanics/MEC-011-skins.md` | Implemented |
| MEC-005 | Wrap zones (edge segments the snake passes through) | Escape routes | — | — | Parked (not in the owner's 2026-11-03 design; see Parking lot) |

## 3. Controls & input [REQUIRED]
- **Touch (primary):** swipe anywhere on the board or the empty area below it to turn (excluding HUD buttons and D-pad keys; HUD-SKILL-R4); optional on-screen D-pad (setting): press a key, or keep the finger down and slide to another key to turn again (DPAD-R1..R4). Up to 3 buffered turns; no instant reverse.
- **Skills:** 2 skill pods welded to a segmented centre-out energy conduit above the board (left = slot 1, right = slot 2). Cast by tapping a pod or by double-tapping the left/right half of the play area (the board + the area below it; HUD-SKILL-R4; ignored while the row is hidden at L1; same gating as a pod tap). Each pod shows its icon and an energy-cost pill (bright pale cyan = affordable, dark recessed teal = not). A skill that is not affordable gives a short "nope" shake + sound when tapped.
- **Keyboard (desktop web):** arrows / WASD to steer; `J` / `K` (also `Q` / `E`) for skill slots 1 / 2; `P` / `Esc` / `Space` pause; `M` toggles sound; on Home, `Enter` / `Space` starts a run. The game auto-pauses when the window loses focus or the tab is hidden.
- **Launch to first input:** ≤ 5 s on a mid-range phone. The Home centre PLAY coin starts a run directly with the last saved loadout (no loadout step; the loadout is edited from the Skill tab, §10.3) → 3-2-1-GO countdown → the snake waits for the first direction input (MEC-001-R2).
- **Accessibility:** reduced-motion setting disables shake and big flashes; warnings never rely on color alone (blink + icon + shape).

## 3b. First-time user experience (first 60 s) [REQUIRED]
- **Second 0–5:** Home shows the animated hero (default skin) and the centre PLAY coin of the bottom dock (bottom navigation, owner 2026-12-20, supersedes the 2026-11-23 "Home = PLAY only" ruling).
- **Teaching steering:** Level 1 = rocks only, quota 4 mangoes; the first mango spawns within reach and never next to the head.
- **First success:** first mango within ~5 s; level 1 cleared within ~30 s; the level-up shrink is shown by the top bar sequence (fill, "Level N!", challenge, biome, shrink, checkpoint, first-checkpoint tip, hazard intro, drain; HUD-TOP-R6).
- **First failure and retry:** crash → shake → Game Over card (Results names the cause) → "Play again" (1 tap) or Results. The first Results screen shows a one-line tip ("Fill the bar with mangoes to level up…"). Pointing to the marble machine is deferred to P4b (no machine screen yet).
- **Staged unlocks (first time only):** energy orbs appear from level 2 · first skill (Slow-mo) unlocks on reaching level 3 with a bar message (`Double-tap = skill`) · second slot + Tail Snip on reaching level 6 · Shield on level 11 · Mango Rain on level 16 · marble machine after the first run · checkpoint explained the first time it unlocks.

## 4. Win / lose & session [REQUIRED]
- **Fail (death):** head hits the board edge, the snake's own body, or any solid obstacle (unless a skill prevents it, §6.3).
- **After a death:** a Game Over card appears over the board (hero portrait, "Play again", and a "Continue" button with a seconds countdown that turns into "Result" when it runs out; Continue is a placeholder for a future revive and does nothing yet). Input is locked briefly so a stray tap cannot skip it. Then the run is over (Results). The next run starts at the highest unlocked checkpoint by default, or at L1 by choice (MEC-008, §6.4).
- **Run win:** clear level 30. The full clear shows a celebration and a big marble bonus.
- **Target session length:** typical run 3–8 min; full 30-level clear ~12–18 min (owner confirmed 2026-11-07; measure in playtests).
- **Restart cost:** ≤ 1 tap, ≤ 1 s (plus the 1.5 s countdown).

## 5. Run structure, levels & difficulty [REQUIRED]
### 5.1 Levels and biomes (MEC-003)
**All six biomes and the 30 maps are final (owner 2026-12-28, DECISIONS "All six biomes are final"); see them move in `docs/design/mockups/d4/biomes/`. Changes need the owner's approval.**
30 levels in 6 biomes of 5 levels. Each biome introduces 1–3 obstacle families (biomes 4–5 have 3, one new family per level; owner 2026-11-04) and has its own palette; its 5th level is a **challenge level** (denser director, mixes the biome's families). Only one big terrain event (maze or rising ground) is active at a time.
| Biome | Levels | Palette idea | New obstacle families (details §5.4) | Challenge level |
|---|---|---|---|---|
| 1. Aqua Marsh | 1–5 | green / mango yellow | Falling pebbles & rocks | L5 "Rock rain" |
| 2. Berry Jelly | 6–10 | light green / straw | Simple fences (straight → L-shape), mud tiles | L10 "Fence field" |
| 3. Mint Frost | 11–15 | ice blue / white | Rise-and-sink stone tiles, ice tiles, rotten mangoes turn into rocks | L15 "Thin ice" |
| 4. Sunny Pop | 16–20 | sand / brown | Rolling coconuts, complex fences (U-traps, gates), spike traps | L20 "Avalanche" |
| 5. Indigo Plaza | 21–25 | warm orange / brick | Patrol monsters: one-eyed jelly & peeking pot | L25 "They are watching" |
| 6. Cosmic Fruit | 26–30 | dark violet / neon | Hedge mazes, shrinking board, mixes of all families | L30 "Final storm" |

### 5.2 Per-level rules
- **Quota:** mangoes needed to clear level *n* (1-based) = `4 + floor((n − 1) / 3)` → L1 = 4, L30 = 13; 255 mangoes for a full clear.
- **Speed:** tick = `140 ms − 2 ms × (n − 1)` → L1 = 140 ms, L30 = 82 ms. (Replaces the prototype's 10-level curve whose minimum was never reached.)
- **Length reset on level up (owner decision A):** when the bar fills, the snake shrinks to its start length (4 segments) keeping head position and direction; growth restarts from there. Golden mangoes still grow +1.
- **Level up (no freeze):** the snake keeps moving and random hazards keep their own lifetimes when the director is on; blueprints follow BP-R5/R6; from the higher levels a short slowdown eases back to the new speed (owner 2026-11-04). Exact rules → MEC-003-R7..R9 and R22.
- **Obstacles:** authored biome blueprints build up and clear per biome; the random director ships off (`director.enabled: false`). When enabled: spawn interval `max(1.6 s, 5 s − 0.12 s × n)`; small-hazard cap `min(10, 2 + floor(n / 3))`; challenge interval × 0.8, cap +2. Exact placement and switch rules: [BP-R1..R14](specs/features/2026-12-01-biome-blueprints-design.md).

### 5.3 Fairness rules (apply to every obstacle family, MEC-004)
1. Every obstacle shows a warning (color + blink + icon) before it becomes solid; warn time ≥ 0.9 s and ≥ 4 ticks at the base tick (`speed.startMs`; owner 2026-11-04 — slow effects such as mud or Slow-mo only add margin).
2. Nothing ever lands on or appears inside the snake, or in the 3 cells in front of the head.
3. After any spawn, the head must still be able to reach the current mango (BFS reachability); otherwise the spawn is rejected.
4. Moving obstacles telegraph their whole path (lane highlight) before moving.
5. A new family is introduced alone (no other new family in the same level) with a bar message the first time.

### 5.4 Obstacle catalogue
The catalogue retains director-on behavior. With the director off, the blueprints place everything: rock, fence, ice and mud cells ([BP-R7/R8](specs/features/2026-12-01-biome-blueprints-design.md)) and, on levels 16-30, timed pieces that repeat at fixed places ([HM-R1..R14](specs/features/2026-12-26-hard-maps-design.md); biomes 4-6 are built).
| Family | Behavior | Tests the player's… | Biome | Prototype? |
|---|---|---|---|---|
| Pebbles & rocks | Warn → land → solid → crumble after a while | Pathing | 1+ | Yes |
| Fences, simple | 2–4 straight cells, then L-shapes | Pathing | 2+ | Yes |
| Mud tiles | Not deadly; the snake moves at half speed while its head is on mud | Rhythm, timing | 2+ | No |
| Rise-and-sink stone tiles | Cells cycle flat → warn → raised (solid) → flat | Timing | 3+ | Yes (rising ground) |
| Ice tiles | On ice the snake cannot turn; it slides straight until it leaves the ice | Planning ahead | 3+ | No |
| Rotten mangoes → rocks | A mango not eaten in time turns into a rock for a short time (owner design) | Time pressure | 3+ | Yes (prototype: always on; v0.2: from biome 3) |
| Rolling coconuts | A lane (row/column) is highlighted, then a coconut rolls across it | Reading lanes | 4+ | No |
| Fences, complex | U-traps, gates that open/close on a rhythm | Pathing + timing | 4+ | No |
| Spike traps | Cells that pop up on a fixed beat | Timing | 4+ | No |
| Patrol monsters (one-eyed jelly, peeking pot) | NPC walks a fixed, visible back-and-forth route | Timing | 5+ | No |
| Mango-thief bird | Shadow appears on the mango; if not eaten in time the bird takes it (mango respawns elsewhere, no rock) | Time pressure | 5+ | No |
| Timed bombs | 3-2-1 countdown then a plus-shaped blast (1 turn of danger) | Area avoidance | 5+ | No |
| Hedge mazes | Large maze grows from warned cells | Pathing under pressure | 6 | Yes |
| Shrinking board | Border closes in by one ring for a few seconds, then reopens | Space pressure | 6 | No |

Fixed terrain (all biomes): one staged blueprint per biome, with placeholder content in S2; see [MEC-019](specs/mechanics/MEC-019-terrain.md) and [BP-R1..R14](specs/features/2026-12-01-biome-blueprints-design.md).

**Never use:** reversed controls, wind that pushes the snake, fog that hides the board, unwarned instant hazards. They take control away and make deaths feel unfair.

### 5.5 Difficulty targets
- A first-time player should first die after ~30–60 s (biome 1) and feel it was their fault.
- Each biome should feel harder than the previous one even after the checkpoint speed reset (obstacle complexity is the second difficulty axis).
- Death cause distribution: no single cause > 40% (measured from P1 playtests).

## 6. Energy, skills & checkpoint [REQUIRED for P1]
### 6.1 Energy (MEC-006)
- **Energy orbs** spawn scattered on free cells, separate from mangoes: one every 6 s, max 2 on the board, each disappears after 8 s (blinks the last 2 s). Eating an orb: +15 energy, does **not** grow the snake or fill the level bar.
- Golden mango: +10 energy in addition to its normal reward.
- **Start energy:** a run starts with the energy carried over from the previous run (§6.4), otherwise 0.
- **Energy bar:** max 100. No passive regeneration (energy only comes from playing well).
- Energy is **kept between levels** within a run; part of it carries into the next run (§6.4).

### 6.2 Skill rules
- Skills cost energy; **no cooldowns** (owner decision, 2026-11-03). A skill can be fired whenever its cost is affordable and no other skill effect of the same skill is active.
- The player takes **2 skills** into a run (MEC-007), chosen on the loadout screen before the run from the skills unlocked so far.
- Every skill removes a source of difficulty, so every skill has a **real cost and a side effect**.

### 6.3 Skill list
| Skill | Cost | Effect | Side effect (the price) |
|---|---|---|---|
| **Slow-mo** | 40 | Snake tick × 1.6 (slower) for 4 s | Mango rot timers and obstacle timers keep running in real time, so they feel faster |
| **Tail Snip** | 30 | Removes the back half of the snake (min length 3) | The cut segments become a temporary rock wall for 3 s |
| **Shield (Headbutt)** | 50 | For 5 s, the first hit on a breakable obstacle destroys it and the snake survives | Does not protect from the board edge or the snake's own body; a short bonk pause follows the break, no rubble is left (owner 2026-11-06) |
| **Mango Rain** | 80 | For 6 s, 6–10 mangoes rain onto safe cells | Each mango still grows the snake (long snake risk); Rain mangoes fill at most 50% of the level bar per cast; extra ones give score and marbles only |

Owner decision (2026-11-03): the "many-food farming event" is the 4th skill (Mango Rain), not a random board event.

### 6.4 Checkpoints (MEC-008)
Owner intent (clarified 2026-11-03): once a player has reached a milestone level, a death no longer sends them back to level 1. The run ends normally, and the **next run** starts at a checkpoint at level-1 speed but with that level's obstacles, keeping part of their energy, so farming energy pays off later.
- **Milestones (owner decision: fixed milestones, every 5 levels):**

  | Reach (best ever) | Unlocks start at | ≈ |
  |---|---|---|
  | L10 | L4 | 40% |
  | L15 | L6 | 40% |
  | L20 | L8 | 40% |
  | L25 | L10 | 40% |
  | L30 (full clear) | L12 | 40% |
- **Permanent:** a checkpoint stays unlocked once reached (saved with the best level). The HUD shows the next milestone ("Next checkpoint at L15").
- **Start choice:** Home offers "Play from checkpoint L__" (default: highest unlocked) and "Play from L1" (for players who want to farm energy and marbles from the start).
- **Energy carry-over:** 50% of the energy held at the moment of death, max 50, becomes the next run's start energy (whatever level it starts at). It is saved, so it survives closing the game.
- **Speed ramp:** the tick starts at L1 speed (140 ms) and moves linearly to the start level's normal tick over the first 5 mangoes eaten (owner decision b). Later levels use their normal speed.
- **Rewards:** marbles count only the levels cleared in this run (§8.1), so a checkpoint start does not pay for skipped levels.
- **Skill unlocks** (§3b) depend on the best level ever reached, so a checkpoint start always has the skills the player has earned.
- **Risk to test in P1:** a checkpoint start pairs slow speed with a later biome's obstacles (e.g. L8 = biome 2 fences). Playtest whether this feels fair or like being "dropped mid-fight".

## 7. Balance parameters [REQUIRED]
Starting values; they move to `config/balance.json` in P0 and are tuned there.
| Key | Value | Notes |
|---|---|---|
| Board | 11 / 13 / 13 / 15 / 15 / 17 square by biome (grows at a biome change) | `board.sizeByBiome`; GRID-R1..R8 in `docs/specs/features/2026-12-01-biome-blueprints-design.md` |
| Levels / biomes | 30 / 6 × 5 | §5.1 |
| Start length | 4 | Reset on level up |
| Quota per level | `4 + floor((n−1)/3)` | 255 total |
| Tick | `140 − 2 × (n−1)` ms | 82 ms at L30 |
| Mango rot time | `max(4 s, 8 s − 0.15 s × eaten in level)` | golden × 0.5; rotten → rock only from biome 3 |
| Golden mango | 15% after 3 eaten in the run; +3 score, +2 bar, +10 energy | |
| Spawn interval / small-hazard cap | `max(1.6 s, 5 − 0.12 n)` / `min(10, 2 + floor(n/3))` | challenge levels × 0.8 / +2 |
| Warn times | rock 1.5 s · fence 2 s · maze 2.6 s · ground 0.9 s · coconut lane 1.5 s · bomb 3 s | all ≥ 4 base ticks |
| Energy | orb +15 · every 6 s · max 2 · life 8 s · bar max 100 | |
| Skill costs | Slow-mo 40 · Tail Snip 30 · Shield 50 · Mango Rain 80 | §6.3 |
| Checkpoints | reach L10/15/20/25/30 → start at L4/6/8/10/12 · carry 50% energy (max 50) · ramp over 5 mangoes | §6.4 |
| Marbles | 2 mangoes eaten = 1 marble; the odd one is kept for the next run (ECO-R1). A new player starts with 15 marbles, close to the guaranteed egg (ECO-R2) | §8.1, [economy v2](specs/features/2026-12-29-economy-v2-design.md) |
| Skin prices | A Common 800 coins; a Rare 80 shards, an Epic 200; one pack of 10 shards per tier and day for 600 / 1,200 coins | §8.3, `economy` in the config |

## 8. Progression & meta [P4]
All meta currency is earned by playing. **No real-money purchases** (owner decision, 2026-11-03).
### 8.1 Run results (MEC-009)
- Results screen (implemented): title `GAME OVER` / `NEW BEST!` / `VICTORY!`, outcome bubble (death cause or "New record!"), best chip, stats SCORE · LEVEL · EATEN · BIOME, checkpoint lines ("Next run starts at L_!", "Energy saved", next-checkpoint chip), gold confetti on a new best. Footer: "Play again", "Home", and a "Skills" orb that opens Loadout (shown once a skill is unlocked). Top corners: Characters and Settings.
- Planned for P4b: marbles earned with a count-up animation and a "Marble machine" button.
- Marble formula in §7 (rewards mangoes, not survival time, so stalling never pays).
- Target: a new player wins the **first skin with the welcome marbles, after the first run** (ECO-R2, R3).
- The first run of a day that ends by death or full clear also brings the daily gift (§8.3).

### 8.2 Marble machine (MEC-010)
- A vertical pachinko board in the art style of §10: pegs, 2 round bumpers, a curved guide, and **5 prize slots** at the bottom, e.g. `10 coins · 25 coins · ★ Mystery egg · 25 coins · 10 coins`.
- **PUSH** button shoots 1 marble (hold for auto-fire; ×10 button after 50 marbles owned). Marble count and coin count always visible.
- **Outcome is decided first** by a weighted table (seeded RNG), then the physics animation is guided into that slot. This keeps the published odds exact. The motion must still look natural.
- Starting odds: 10 coins 30% × 2, 25 coins 17.5% × 2, Mystery egg 5%.
- **Egg colours:** green 70, purple 25, gold 5 by weight; a colour without a skin in the game is left out (ECO-R4). Green = a new Common, purple = 10 shards of a Rare, gold = 10 shards of an Epic.
- **Public odds:** an "i" button shows the full odds table, always in sync with the config (tested).
- **Guarantee:** an egg comes within 40 marbles.
- **Nothing twice:** an egg never gives a skin the player owns. A complete colour pays coins (green) or "?" shards, which can be exchanged for shards of any skin (ECO-R5, R6, R13).

### 8.3 Skins & coins (MEC-011)
- **Skin = chibi head icon + body made of same-colored blocks** that grows like the snake (cheap to produce: one head drawing per skin + a color). First batch (owner 2026-11-16, P4a): Snake (default), Ginger Cat, Pup, Tuxedo Cat (Common), Capybara (Rare). Later batches: e.g. Duck, Frog, Panda, Fox, Pig, Axolotl, Hamster, Mango-cat.
- Rarity shows in presentation, not power (skins never change gameplay): Common = head + color · Rare = + eat effect / trail particles · Epic = + animated head, **its own tail tip** and a patterned body, custom death reaction and sound (owner 2026-12-13; Rare and below keep the plain tail). Every skin of every tier also has one signature call, heard when the player gets it and when they tap it in a menu, never in a run ([skin voices](specs/features/2026-12-22-skin-voices-design.md), SKV, owner 2026-12-22). Every rigged skin has the 6 base clips (Common: simple motion); higher tiers add menu-only fidgets and visuals, never in-run head reaction states: [skin animation tiers spec](specs/features/2026-12-13-skin-anim-tiers-design.md) (SKA, owner 2026-12-13). Skin concepts approved 2026-12-13: [`docs/design/skins-research.md`](design/skins-research.md) (14 concepts, 3 batches).
- **Coins** buy a Common whole, and a pack of shards a day for the Rare or Epic the player wants, so there is always a sure way to every skin. The last pack unlocks the skin. Rules and prices: [economy v2](specs/features/2026-12-29-economy-v2-design.md), section 3.
- Equip from the Characters screen (implemented): preview hero with name + rarity chip and a perk line, coin pill, tile shelf "TAP TO PREVIEW · n/total OWNED" plus a "?" Soon tile; one action button by state: `Equipped` / `EQUIP` / `BUY n` (confetti + celebrate) / `Need n more` (denied reaction). The dock's Skin tab shows a red dot when a Common or a pack of today can be bought (ECO-R32). The equipped skin is shown on Home. Buying a skin equips it at once, with no confirm dialog (MEC-011). Exact rules: `docs/specs/mechanics/MEC-011-skins.md`.
- **Reason to come back tomorrow:** the daily gift (ECO-R14..R18): the first run of a day gives coins or marbles in turns, the seventh gift is an egg. A missed day loses nothing; no countdown, no notification; a switch turns it off. Also one pack of shards per tier and day.

### 8.4 Save data (local)
Best level, best score, unlocked checkpoints, carried energy, marbles, the odd mango, coins, owned skins, equipped skin, shards per skin, chosen skins, "?" shards, day of the last packs, daily gift (step, day, waiting eggs), guarantee counter, unlocked skills, last loadout, settings (sound, haptics, D-pad, reduced motion, daily gift). Versioned save format with migration.

## 9. Monetization [P5 — optional]
- **No real money in the current plan.** Marbles, coins and skins are earned only by playing.
- If monetization is ever added (e.g. opt-in rewarded ads for extra marbles), it requires a DECISIONS entry approved by the owner and a fresh legal check: buying marbles with real money would make the marble machine a loot box (banned or regulated in some countries; app stores require disclosed odds).

## 10. Art, audio & UI direction [REQUIRED]
### 10.1 Style (owner decision, 2026-11-03: hybrid)
- **UI, characters, marble machine:** chunky cartoon — thick dark outlines, saturated colors, glossy rounded buttons, big readable numbers, Nunito (UI) and Lilita One (titles), self-hosted (D2 mockups, owner 2026-11-07). This is where the "wow" is (marble machine, skins, results).
- **Current implementation:** "D4 Duolingo Modern" tokens (`src/game/dom/styles/tokens.css`) with the **Mystic / Aqua Marsh** art direction (`mystic.css`) on Home, Settings, Characters, Loadout, Results and the Game Over card; style tokens in `docs/design/mango_snake_art_direction_style_tokens.md`.
- **Game board:** flat and low-detail so play stays readable. Plain ground with a subtle checker, high-contrast obstacles with outlines, warnings use color + blink + icon.
- **Biomes:** each biome has its own palette and ground tile (§5.1) — the cheapest way to show progress.
- **Inspiration, not copying:** take the chunky-cartoon *feel* from reference screenshots, but design our own layout, icons and characters.
- Light and dark themes for the board; UI stays in its cartoon style.
- **First art task:** a **style tile** (board + snake + 3 obstacles + 1 chibi skin + 1 button + marble machine corner), checked on a real 5" phone before producing assets at scale. Can run in parallel with P1 (P1 uses greybox).
- If AI image generation is used for assets: keep one style guide + palette, check license terms of the tool, and redraw/clean up for consistency.

### 10.2 Audio
- Synth SFX as in the prototype (eat chirp, golden double chirp, level-up arpeggio, death drop) + new: energy pickup, skill cast (one per skill), checkpoint unlocked, marble peg ticks, slot win, skin unlock fanfare.
- No death lines (owner 2026-12-24): Results names the cause in plain words.

### 10.3 Screens
Implemented flow (D4 hybrid UI, DECISIONS 2026-11-23: meta screens and overlays are DOM, board and HUD are Phaser):

    Boot (Loading… n%) → Home ─PLAY→ Game + HUD ─death→ Game Over card ─→ Results
    Dock tabs (Home, Shop, Skin, Skill, Settings) → any other tab; centre coin = PLAY on Home, house → Home elsewhere
    Results → Play again | Home | Characters | Settings | Marble | Skills → Loadout (from Results: own PLAY, Back → Home)
    HUD pause → Pause overlay → Resume | Settings (sheet) | Quit run → Results

- **Bottom navigation (NAV-R1..R16, `docs/specs/features/2026-12-20-bottom-nav-design.md`):** a persistent dock on the menu screens: Shop (Marble machine, locked until the first run ends) · Skin (Characters) · centre coin (PLAY on Home, house elsewhere) · Skill (Loadout, no PLAY) · Settings. Hidden in a run, overlays, Results and while the Marble machine shoots.
- **Home:** logo, animated hero (tap = poke reaction), the shared coins + marbles row; PLAY is the dock centre coin (no top-right buttons, no PLAY bar).
- **Loadout:** "LOADOUT" title, SLOT 1 / SLOT 2 orbs, 2×2 skill cards (Slow-mo, Tail Snip, Shield, Mango Rain) with energy-cost pills; locked cards show a lock and `L{n}`; footer PLAY.
- **Game HUD (HUD-TOP-R1..R13, HUD-SKILL-R1..R8):** one top row = pause button (left), merged level/progress bar (centre: "LV n" cap, mango progress, "Max" at the cap; it also plays the timed bar messages for level-up, biome, challenge, shrink, checkpoint, tips, hazard intros), fixed score (right). Below it the Direction A Unified Conduit Pill skill row (hidden at L1): two skill pods welded to a segmented centre-out energy conduit and anchored centre medallion, above the board (sizes: HUD-TOP-R13 and `d3HudLayout`). Bottom = Direction A stacked swipe-rail steer hint ("Swipe to steer!", static hand on Reduce Motion) only. There is no banner band, status chip, NEW tag, pills or tooltip; ramp info is on the Countdown card, next checkpoint in Pause.
- **Overlays on the board:** countdown (3-2-1-GO, optional "Starting at L_" card), Pause ("Paused", "Level n · biome", checkpoint chip), Game Over card (§4).
- **Settings** (full screen, or a sheet from Pause): Sound, Haptics, On-screen D-pad, Reduced motion (follows the OS until set); "Changes save automatically".
- **Animated hero:** a persistent `MetaBgScene` draws the Aqua Marsh background loop and a Rigby2D rig aligned to the DOM hero slot; falls back to a static portrait on Reduced motion, non-WebGL, or unrigged skins. Reactions: idle, poke, celebrate, denied, hurt.
- **Not built yet:** Marble machine screen (P4b, blocked on slot odds, §8.2); Continue/revive on the Game Over card.

### 10.4 Feedback & juice [REQUIRED for P3]
| Event | Visual | Sound | Haptic |
|---|---|---|---|
| Eat mango | gulp scale, particles, "+1" float, bar bump | triangle chirp (golden: double) | 12 ms |
| Eat energy orb | spark burst toward the energy bar | soft zap | 8 ms |
| Skill cast | skill-colored flash, icon pops from the button, effect overlay (blue tint for Slow-mo…) | per-skill sound | 20 ms |
| Level up | snake shrink "pop", gold board glow, banner | 4-note arpeggio | 15-40-15 ms |
| Biome change | palette sweep + biome name card | longer jingle | 30 ms |
| Checkpoint unlocked | flag plants on the level bar, "Next run starts at L6!" banner | fanfare | 40 ms |
| Death | screen shake, red flash, X eyes | sawtooth drop | 90 ms |
| Shield breaks | shield-blue burst and expanding ring, short shake, board tint ends, shield icon pops | shield break | none |
| Skill unlocked | skill icon pops bigger, sparks fly from the board centre to the energy bar | unlock | none |
| Run won | long gold glow, gold bursts at the head and the four corners, gold flash, snake pop | biome jingle | none |
| Hazard lands | dust per landed cell, tiny shake for heavy rocks | land | none |
| Ramp ends (GO) | soft food-coloured flash, snake pop, level bar bump | go | none |
| Mango appears | pops in from 85% with a small overshoot, tiny puff (none for golden) | none | none |
| Snake turns | capy face tilts about 10 degrees toward the turn, first body segment swells, 140 ms | none | none |
| Golden mango waits | a gold 4-point star twinkles on its ring about every 0.7 s | none | none |
| Marble machine | peg ticks, bumper glow, slot light-up, coin burst / skin reveal | ticks + win jingle | light per bump |

Status: implemented in P3a; 60 fps exit pending a device check (2026-11-07): every row except Marble machine (P4); numbers in `balance.juice` (MOT-3 run-event rows: `balance.juice.events`).

## 11. Scope & phases [REQUIRED]
Big phases; each phase gets **one spec set + one plan** (Superpowers `brainstorming` → `writing-plans`), and the plan is executed as **small tasks, one PR each** (AGENTS §6). The owner approves at two gates per phase: the spec and the exit criteria. Do not start a phase before the previous phase's exit criteria pass.
| Phase | Milestone | In scope | Exit criteria | Out of scope |
|---|---|---|---|---|
| **P0 Foundation** | M1 | Phaser 3 + TypeScript + Vite project; pure TS core (`src/core/`, no Phaser imports) with Vitest; seeded RNG; `config/balance.json`; port MEC-001…004 from the prototype; greybox rendering; local save skeleton | Parity with the prototype's core loop; tests + typecheck pass; no console errors; runs on a phone browser | new mechanics, art |
| **P1 New core loop** | M1 | MEC-001 length reset, MEC-003 30-level/biome structure (using existing obstacle families only), MEC-006 energy + 4 skills, MEC-007 loadout, MEC-008 checkpoint; death causes logged locally | **Playtest:** 5 testers, ≥ 3 of them replay ≥ 3 times unprompted; skills used in ≥ 50% of runs. If it fails, iterate P1 — do not move on | new obstacle families, art, meta |
| **P2 Content** | M1 | New obstacle families of §5.4, challenge levels, fairness checks per family, director tuning per biome | All 30 levels playable to the end; no death cause > 40%; fairness tests pass | art, meta |
| **P3 Juice & art** | M2 | Style tile → asset production, §10.4 table, biome palettes, UI screens | Feedback table done; readable on a 5" phone; 60 fps on a mid-range phone | meta |
| **P4 Meta** | M3 | In two parts (owner 2026-11-16): **P4a** MEC-011 skins + coins + shop, save migration (coins only from a debug grant until P4b); **P4b** MEC-009 results + marbles, MEC-010 marble machine (Matter.js physics) | Run → marbles → machine → skin loop complete; measured drop rates match published odds (test); first skin within 2–3 runs in playtest | monetization |
| **P5 Ship** | M4 | Performance, analytics events (§12), web build for portals (and optional app wrapper), store/portal assets | Ships on the chosen platform; no blocker bugs | new mechanics |

## 12. Success metrics & playtest [REQUIRED]
- **Hypotheses:** (1) the escalating-board loop with length reset is fun for 5+ minutes; (2) skills add decisions, not just power; (3) checkpoints make a death feel like progress, and energy carry-over makes players farm energy on purpose; (4) the marble machine makes players start another run.
- **Metrics:** first-session length, runs per session, level reached, death cause distribution (no cause > 40%), skill use per run, checkpoint usage, runs started from the results screen vs. from Home, D1 retention (when live).
- **Analytics events (P5, local log from P1):** `run_start` (start level, start energy, loadout), `level_up` (level, time), `skill_used` (skill, level, energy before), `checkpoint_unlocked` (level), `run_end` (level, score, cause, duration, marbles), `marble_shot` (slot), `skin_unlocked` (skin, source).
- Playtest log → `docs/PLAYTEST.md` (created at the first playtest).

## 13. Technical constraints [REQUIRED]
- **Stack (owner decision, 2026-11-03):** Phaser 3 + TypeScript + Vite; unit tests with Vitest; Matter.js (bundled with Phaser) for the marble machine. Exact versions are verified and pinned in P0 (do not assume from memory).
- **Architecture:** `src/core/` pure simulation (tick-based, deterministic, seeded RNG, no Phaser) · `src/meta/` pure economy, odds and save logic · `src/game/` Phaser scenes for rendering, input and audio · `config/balance.json` for all tuning. Details go to `docs/ARCHITECTURE.md` in P0.
- **Platform (owner decision, 2026-11-03): web-first**, portrait, modern mobile and desktop browsers; an Android APK (Capacitor) will ship as well (owner, 2026-12-22; replaces "an app wrapper is optional in P5"). **Publish target (owner decision, 2026-11-04): GitHub Pages** for now (static Vite build; set Vite `base` to the repo path). Other portals (itch.io, Poki, CrazyGames) may be added later, each with its own SDK and size rules.
- **Performance:** 60 fps; ≤ 3 s to first input on a mid-range phone; initial download budget ≤ 5 MB (proposal).
- **Offline:** playable after first load; save data local (§8.4).
- The current `prototype/mango-snake-hard.html` remains as a reference until P0 reaches parity, then it is frozen.

## Parking lot (ideas not in scope)
- Random director families, random patrol NPCs, mango-thief bird and rotten-mango rocks are parked while `director.enabled` is false (BP-R8); dynamic blueprint placement is S4.
- **Marble machine wheel (2026-11-19):** the D2/D3 mockups show a WHEEL slot with a multiplier; owner chose GDD 8.2 slots without a wheel for P4b. Revisit after P4b playtest.
- **Owner wants (2026-11-07), after core gameplay + UI are done:** leaderboard and play streak (daily streak) as the reason to come back (§8). Not scheduled; needs brainstorming + a GDD change when picked up.
- **Owner wants (2026-12-21):** skill levels (upgrade a skill; higher level = stronger) shown as level bars in the middle of each Skills-tab card, plus an Upgrade button next to EQUIP (META3-R23 keeps the space empty). Needs brainstorming + a MEC-007 change when picked up.
- Wrap zones (MEC-005), teleport portals, one-way arrow tiles, rival AI snake competing for mangoes, fake mango with a learnable tell, banana peel, lawnmower sweep.
- Endless mode after L30, daily seeded run, online leaderboard, seasonal skin sets, Vietnamese localization.
