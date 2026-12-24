# ART-005 — Challenge Obstacle Animation Brief (6 Hazards)

- **Status:** Owner-ruled (2026-11-27) · Ready for art production on `rock`, `fence`, `spike`, `ice`, `coconut`; **`mud` on hold (Q2)**
- **Scope:** Animation & asset brief for 6 gameplay hazards from owner concept boards:
  - `docs/design/mystic/challenge/challeng-01.webp` (`rock`, `fence`, `mud`)
  - `docs/design/mystic/challenge/challeng-02.webp` (`spike`, `ice`, `coconut`)
- **Authoritative Sources (read-only):** `config/balance.json`, `MEC-004`, `MEC-012`, `MEC-013`, `MEC-014`, `MEC-019`, `docs/design/mango_snake_art_direction_style_tokens.md` (§3, §4)
- **Current Procedural Renderers:** `src/game/render/hazards.ts`, `tiles.ts`, `cycles.ts`, `movers.ts`, `telegraph.ts`, `fixedTerrain.ts`
- **Brief Requirements:** `ANIM-HAZ-R1..R11` (Section 8)

> **Authority (`ANIM-HAZ-R1`) & Visual Fairness (`ANIM-HAZ-R11`):** Every visual state and timing is strictly driven by `SimSnapshot` states and `config/balance.json`. Animations never alter hitboxes, collision order, or rules. **A cell must never look safe while it is lethal, nor look lethal while it is passable.**

---

## 1. Shared Board Readability, Motion & Tech Baseline

### 1.1 Cell Size & Silhouette Budget (`ANIM-HAZ-R2`)
- Board is **17 × 17 cells** (`balance.board.cols/rows = 17`). On mobile portrait (360–430 CSS px), 1 cell ≈ **20–24 CSS px** (`40–72 physical px` at 2×–3× DPR; up to `32–40 CSS px` on tablets).
- **Authoring resolution:** `96 × 96 px` per 1×1 cell (`128 × 128 px` for overhang sprites like raised spikes or rolling coconut), thick tinted outlines (`6–8 px` at 96-unit scale, **no `#000000`**), eyes/brows ≥ 22% cell width.

### 1.2 Contrast Against All 6 Biomes (`ANIM-HAZ-R3`)
| Biome | Levels | Tile Palette (`tile-a` / `tile-b`) | High-Risk Hazards & Mandatory Contrast Safeguards |
|---|---|---|---|
| **1. Aqua Marsh** | L1–5 | `#157F75` / `#1B9387` | `ice` needs crisp white diagonal shine + bright rim vs teal. |
| **2. Berry Jelly** | L6–10 | `#5B217A` / `#6B288F` | **High risk (`rock`, `fence`):** `#240938` outline, bright top specular crescent, `1–2 px` contact shadow. |
| **3. Mint Frost** | L11–15 | `#16688A` / `#1D7A9E` | **High risk (`ice`):** high-luminance `#7DD3FC`/`#E0F7FF` fill, `#FFFFFF` inner bevel, bold 2-band shine. |
| **4. Sunny Pop** | L16–20 | `#B85A1E` / `#C96828` | **High risk (`coconut`, `spike` Raised, chevrons):** `#2B1206` outline, white sclera eyes, dark spike pit ring, dark backing strip under yellow chevrons. |
| **5. Indigo Plaza** | L21–25 | `#312E81` / `#3B3899` | **Moderate (`spike` Flat, `rock`):** `#94A3B8` steel inner rim on Flat pit; vivid `#A855F7` crown highlight on `rock`. |
| **6. Cosmic Fruit** | L26–30 | `#24144D` / `#2E1A61` | **Moderate (`rock`, `spike` Flat):** same specular rim + outline safeguards as Biomes 2 & 5. |

### 1.3 MOT-4 Telegraph, Visual Fairness & Reduce Motion (`ANIM-HAZ-R4`, `ANIM-HAZ-R5`, `ANIM-HAZ-R11`)
- **MOT-4 Telegraph (`telegraph.ts`):** All warnings use `telegraphPulse(remainingMs, warnMs, cfg, reducedMotion)` (`2.0 → 6.0 Hz`, `alphaMin: 0.55`, `scaleAmp: 0.05`, hard-color `telegraphUrgentMs: 300`).
- **Visual Fairness (`ANIM-HAZ-R11`):**
  - Entering a lethal/active state (`solid`, `up`, `move`, `on`): silhouette must immediately read at **≥ 0.90 full height/footprint at `t = 0`** (never start from a tiny/flat safe-looking pose while already lethal).
  - Staying lethal (`solid`, `up`, `move`): hold full danger silhouette for the **entire** lethal window; pre-expiry flicker (`ui.hazardFlickerMs: 1500`) keeps alpha floor `≥ 0.75`.
  - Leaving a lethal/active state (`crumble`, `down`, `fade`, post-removal): transition/retract runs **only after** the cell becomes passable, with immediate passable cue (`alpha <= 0.70` or flat/retract pose at `t = 0`).
- **Reduce Motion (`reducedMotion === true`):** Static pose frames per state, solid non-blinking outlines/icons (`alpha = 1, scale = 1`, `urgent` color preserved), no idle bob/wobble/flicker/trails, linear alpha fade (`juice.reduced.softMs: 400`).

### 1.4 Mobile Tech & Tween Budget (`ANIM-HAZ-R6`)
- **No Rigby2D on board hazards:** A 17×17 board holds **15–45+ simultaneous hazard cells**. Spine skeletons per cell break WebGL batching and bloat mobile CPU. Pack all hazards into **1 shared Texture Atlas (`public/art/hazards.png` + `.json`, `1024×1024`)** → 1 batched draw call.
- **Tween budget (`motion.maxTweens: 40`) & Determinism:** With up to ~45 hazard cells on board, **zero Phaser tweens** may be allocated for per-cell idle, breathing, jelly wobble, telegraph pulse, or rolling motion. Compute all continuous per-cell transforms per frame as **pure deterministic functions of `SimSnapshot` sim time (`t`, `leftMs`, `levelTimeMs`, `ageMs`) + cell phase offset** — never wall clock (`Date.now`/`performance.now`). This stays 100% deterministic under **pause** (frozen pose) and **Slow-mo** (sim time).
- **One-shot Phaser tweens & pooled particles (`juice.perf.maxParticles: 300`):** Reserved strictly for low-count transient events (`shieldBroke`, `coconut_hit_shatter`, `rock` landing dust, `mud_splash`).

---

## 2. Obstacle 1: `rock` — Spiky Puff (*Banh Gai Ngủ Gật*)

**Board:** `challeng-01.png` (top) · **Lifecycle:** `TimedCells` (`MEC-004-R5`), breakable (`MEC-004-R6`). Shapes: `single`, `lineH`, `lineV`, `corner`, `block` (`balance.rock.shapes`). Per **Q5**, every multi-cell rock cell and every `fixedTerrain` `'R'` cell (`MEC-019-R9`) renders as its own independent **1×1 Spiky Puff**.

### 2.1 Gameplay State → Visual State Mapping
| Gameplay State / Event | Spec & Balance Citation | Visual State (Board Pose) | Driver / Timing |
|---|---|---|---|
| `warn` (passable) | `MEC-004-R5/R13`; `rock.warnMs` (`1500 ms`) | **Pose 1:** Empty neon-purple dashed circle (`#C084FC`) — no solid body while passable (`ANIM-HAZ-R11`) | `telegraphPulse` (`2.0 → 6.0 Hz`, `urgent` last `300 ms`) |
| `warn` → `solid` (`landed`) | `MEC-004-R5`; `telegraphSnapMs` (`120 ms`), `landDust` (`4`), `landShakePx` (`2`), `landShakeMs` (`120`) | **Pose 3:** Sleepy Spiky Puff snaps in at `≥ 0.90` height + beige dust puffs & gold sparks | Pure math from `ageMs` + pooled dust; `landShakeFamilies.rock = true` |
| `solid` (lethal) | `MEC-004-R5`; `rock.lifeMs` (`6000`) + `lifeRandMs` (`0–4000`) | **Long idle loop (Q4):** Cycles **sleep (Pose 2) → stir → awake/yawn (Pose 4) → back to sleep**, always at **full solid silhouette & `alpha = 1.0`** (`ANIM-HAZ-R11`); final `1500 ms` (`hazardFlickerMs`) adds tremor (`alpha >= 0.75`) | Pure function of sim `t` + per-cell phase `(x*7+y*13) % 4800` |
| `crumble` (passable) | `MEC-004-R5/R6`; `hazard.crumbleMs` (`450 ms`) | **Pose 4:** Immediate swap at `t = 0` (`alpha <= 0.72`) to awake/yawning puff dissolving into lavender bubbles & sparkles | Pure math over `450 ms` + pooled bubbles |
| `shieldBroke` / `died` | `MEC-004-R6`, `MEC-006-R26..28`; `shieldBurstLifeMs` (`480 ms`) | **Pose 4 (Surprised, Q4):** Surprised `rock_awake` flash + bubble/spark pop | Transient VFX (`260 ms`) on `shieldBroke`, hold on `died` |

### 2.2 Clips
| Clip | Mode | Duration | Key Poses & Motion |
|---|---|---|---|
| `rock_telegraph` | Loop (`telegraphPulse`) | `rock.warnMs` (`1500 ms`) | Rotating dashed purple ring (`18°/s` sim time), pulsing alpha `0.55–1.0` & scale `0.95–1.05`; locks bright magenta in last `300 ms`. |
| `rock_land` | One-shot → `rock_idle` | `200 ms` (`ageMs: 0..200`) | `0 ms`: full-footprint squash `(1.12, 0.90)` + 4 dust puffs (`ANIM-HAZ-R11`) → `100 ms`: `(0.96, 1.05)` → `200 ms`: `(1.0, 1.0)`. |
| `rock_idle` | Loop (pure math, Q4) | `4800 ms` (phase-offset per cell) | `0–2800 ms`: Pose 2 sleepy breath (`scaleY 1.0 ↔ 1.04`) → `2800–3400 ms`: stir (`±2°` wiggle) → `3400–4200 ms`: Pose 4 awake/yawn (`scale 1.05`, full solid `alpha = 1.0`, no bubbles) → `4200–4800 ms`: settle back to Pose 2 sleep. |
| `rock_awake_dissolve` | One-shot (pure math) | `hazard.crumbleMs` (`450 ms`) | `0 ms`: Pose 4 at `alpha 0.72, scale 1.08` → `450 ms`: shrink to `0.15` (`terrainCrumbleMinScale`), `alpha 0.0`, 5–6 upward bubbles. |
| `rock_hit_react` | One-shot (transient) | `260 ms` / hold on `died` | Pose 4 (`rock_awake`) pop (`1.15`), `80 ms` white rim flash, bubble/spark burst. |

### 2.3 Idle Micro-Motion · 2.4 Readability & Reduce Motion · 2.5 Tech
- **Micro-motion:** Staggered `4800 ms` sleep-stir-yawn cycle keeps multi-cell rocks and `fixedTerrain` `'R'` stones charmingly alive without ever softening their solid silhouette; `±1.5°` tremor in final `1500 ms` (`alpha >= 0.75`).
- **Readability:** Sphere `0.86 × cell` (spikes `0.94 × cell`). Thick `#240938` outline + `#E9D5FF` top gloss + contact shadow for Biomes 2/5/6. **Reduce Motion:** Static solid ring (`warn`), static Pose 2 (`solid`, no yawn cycle/breath/dust/wiggle), linear alpha fade Pose 4 (`crumble`).
- **Tech:** `Graphics` (`rock_telegraph`); **Spritesheet (2 frames) + pure sim-time transform math** (`rock_land/idle/dissolve`); pooled particles (dust/bubbles). Zero persistent tweens; no Rigby2D.

---

## 3. Obstacle 2: `fence` — Blocky Jellies (*Khối Thạch Chặn Đường*)

**Board:** `challeng-01.png` (middle) · **Lifecycle:** `TimedCells` (`MEC-004-R5`), breakable (`MEC-004-R6`). Shapes: `line` (`5–9` cells), `L/T/Z/F/U/plus` (`6–9` cells); reused by `gate` fence (`MEC-014-R4`) and `fixedTerrain` `'F'` (`MEC-019-R9`).

### 3.1 Gameplay State → Visual State Mapping
| Gameplay State / Event | Spec & Balance Citation | Visual State (Board Pose) | Driver / Timing |
|---|---|---|---|
| `warn` (passable) | `MEC-004-R5/R13`; `fence.warnMs` (`2000 ms`) | **Pose 1:** Pink-purple dotted square perimeter — empty interior while passable (`ANIM-HAZ-R11`) | `telegraphPulse` (`2.0 → 6.0 Hz`, `urgent` last `300 ms`) |
| `warn` → `solid` (`landed`) | `MEC-004-R5`; `telegraphSnapMs` (`120 ms`), `landShakeFamilies.fence = false` | **Pose 2/3:** Coral jelly cubes snap in at `≥ 0.90` height with elastic settle | Pure math from `ageMs` (no camera shake) |
| `solid` (lethal) | `MEC-004-R5`; `fence.lifeMs` (`9000`) + `lifeRandMs` (`0–4000`) | **Pose 2/3/4:** Connected glossy cubes (blank + angry + puffed-cheek per approved Q3 face rule); final `1500 ms` adds shiver (`alpha >= 0.75`) | Pure function of sim `t` + `(x+y)*90 ms` phase |
| `crumble` (passable) | `MEC-004-R5/R6`; `hazard.crumbleMs` (`450 ms`) | Immediate `alpha <= 0.70` + downward jelly squish + coral droplets | Pure math over `450 ms` + pooled droplets |
| `shieldBroke` | `MEC-004-R6`, `MEC-006-R26..28`; `ringMs` (`320 ms`) | Broken cell bursts into jelly chunks + white ring; neighbors stay solid | Transient VFX (`320–480 ms`) |

### 3.2 Clips
| Clip | Mode | Duration | Key Poses & Motion |
|---|---|---|---|
| `fence_telegraph` | Loop (`telegraphPulse`) | `fence.warnMs` (`2000 ms`) | 12-dot perimeter pulsing alpha `0.55–1.0` & dot radius `0.9×–1.15×`; bright coral-white in last `300 ms`. |
| `fence_pop_in` | One-shot → `fence_idle` | `220 ms` (`ageMs: 0..220`) | `0 ms`: `(1.08, 0.92)` (`ANIM-HAZ-R11`: immediately solid) → `90 ms`: spring `(0.95, 1.10)` → `220 ms`: `(1.0, 1.0)`. |
| `fence_idle` | Loop (pure math) | `1800 ms` | Elastic jelly sway (`scaleX`/`scaleY` `±2.5%` out of phase) locked to cell bounds. |
| `fence_strain` | Periodic swap (pure math) | `900 ms` every `4000 ms` (sim time) | Puffed-cheek cell(s) swap to `fence_cube_puffed` with `+4%` horizontal bulge, then relax. |
| `fence_crumble` | One-shot (pure math) | `hazard.crumbleMs` (`450 ms`) | `0 ms`: `alpha 0.70`, squish to `(1.18, 0.15)` & `alpha 0.0` by `450 ms` + 3–4 droplets. |

### 3.3 Idle Micro-Motion & Long-Wall Face Rule *(Approved — Q3)*
- **Face placement rule for 5–9+ cell walls:** Dynamic `fence` shapes place faces **only on endpoint cells (degree ≤ 1) and every 3rd cell along the shape's ordered cell list**, capped at **max 3 faced cubes per shape** (min 1); all other cells render as **Blank glossy cubes** (`fence_cube_blank`). At most 1 faced cell uses `fence_cube_puffed`; others use `fence_cube_angry`.
- **`fixedTerrain` `'F'` walls (`MEC-019-R9`):** Use **Blank glossy cubes only** (`fence_cube_blank`) so static map walls stay visually calm and distinct from temporary director fences.
- **Micro-motion:** Linked horizontal phase wave (`(x + y) * 90 ms`) makes the wall brace together as a unit.

### 3.4 Readability & Reduce Motion · 3.5 Tech
- **Readability:** `0.94 × cell` with `0.06` inner seam; `#5C0A24` outline + `#FFD6E0` top bevel gloss for Biomes 2 & 4. **Reduce Motion:** Solid dot + guide box (`warn`), static frames (`solid`, no sway/strain/flicker), linear alpha fade (`crumble`).
- **Tech:** `Graphics` (`fence_telegraph`); **Spritesheet (3 frames) + pure sim-time math** (`fence_pop_in/idle/strain/crumble`); pooled particles (`shieldBroke`). Zero persistent tweens; no Rigby2D.

---

## 4. Obstacle 3: `mud` — Sticky Goo (*Vũng Thạch Dính*)

> **Status: Concept under review — do not produce art yet (Q2 OPEN).** The owner is not satisfied with the Sticky Goo concept itself. The mapping below is retained as a **cosmetic placeholder only** until a new mud concept is approved.

**Board:** `challeng-01.png` (bottom) · **Lifecycle:** `GroundTiles` (`MEC-004-R5`, `MEC-012-R2`), **non-lethal**, `breakable: false`. Shapes: `pair`, `line3`, `square`, `plus`. Half speed (`mud.tickFactor: 2`) while `headTile === 'mud'` (`MEC-012-R6`).

### 4.1 Gameplay State → Visual State Mapping *(Placeholder)*
| Gameplay State / Event | Spec & Balance Citation | Visual State (Placeholder) | Driver / Timing |
|---|---|---|---|
| `warn` (inactive) | `MEC-012-R2`, `MEC-004-R13`; `mud.warnMs` (`1500 ms`) | Dashed outline + droplet icon — no fill while inactive (`ANIM-HAZ-R11`) | `telegraphPulse` (`2.0 → 6.0 Hz`, `urgent` last `300 ms`) |
| `active` (`on === true`) | `MEC-012-R2`; `mud.lifeMs` (`9000`) + `lifeRandMs` (`0–3000`) | Flat puddle with bubbling domes (snaps in at `≥ 0.90` scale at `t = 0`) | Pure math from sim `t` |
| `headTile === 'mud'` | `MEC-012-R6`, `MEC-012 §8` | Puddle splash + cosmetic foam/goo strand placeholder while `headTile === 'mud'` (no rule change) | One-shot splash + procedural strands |
| `fade` (`on === false`) | `MEC-012-R2`; `hazard.crumbleMs` (`450 ms`) | Immediate `alpha <= 0.65` step + inward shrink to `0.0` (`ANIM-HAZ-R11`) | Pure math over `450 ms` |

### 4.2 Clips *(Placeholder — On Hold)*
- `mud_telegraph` (`1500 ms`, MOT-4), `mud_spread_in` (`180 ms`, `scale 0.90 → 1.0`), `mud_idle` (`2000 ms`, bubble loop), `mud_splash` (`240 ms`, entry droplets), `mud_goo_strand` (cosmetic Bezier strand placeholder while `headTile === 'mud'`), `mud_fade` (`450 ms`, `alpha 0.65 → 0.0`).
- **Readability & Tech (when redesigned):** Flat on floor layer beneath snake; Reduce Motion = static puddle + static head drip badge; shared atlas + Graphics Bezier/pooled droplets.

---

## 5. Obstacle 4: `spike` — Pop-Up Spike Trap (*Bẫy Gai Bật*)

**Board:** `challeng-02.png` (top) · **Scope (Q1 approved):** Applies **ONLY to `MEC-014` `spike`**; `terrain` keeps its own rules and its own art (Pop-up Cubes).
**Lifecycle:** `CycleCells` (`MEC-004-R5`, `MEC-014-R5..R8`), breakable when `up`. Global beat (`s.levelTimeMs`): `downMs: 1800`, `warnMs: 900`, `upMs: 900` (`3600 ms` beat); new groups stay `down` for `showMs: 1500`; despawn on `down` after `lifeMs` (`12000 + rand 0–4000`).

### 5.1 Gameplay State → Visual State Mapping
| Gameplay State / Event | Spec & Balance Citation | Visual State (Board Pose) | Driver / Timing |
|---|---|---|---|
| `showMs` grace & `vis === 'down'` (passable) | `MEC-014-R6`; `showMs` (`1500`), `downMs` (`1800`) | **First `100 ms` of `down` (after `up`):** `spike_retract` snaps down into **Pose 1 `(1) Flat`** (`ANIM-HAZ-R11`); remaining `1700 ms`: recessed circular metallic pit | Pure math from `levelTimeMs` beat |
| `vis === 'warn'` (passable — or held under snake) | `MEC-014-R6/R7`, `MEC-004-R13`; `spike.warnMs` (`900 ms`) | **Pose 2 `(2) Warn`:** Crimson rim glow (`#EF4444`), glowing yellow-orange spike tips + **two wide white eyes peeking out** and trembling | `telegraphPulse(warnLeftMs, 900)` |
| `vis === 'up'` (lethal / solid) | `MEC-014-R6/R7`; `spike.upMs` (`900 ms`) | **Pose 3 `(3) Raised`:** Full fiery orange-red spiky crown with angry brows held for the **entire `900 ms`** (`ANIM-HAZ-R11`: starts `≥ 0.90` height at `t = 0`, never retracts early) | Pure math from beat `up` elapsed time |
| `ending` → despawn on `down` | `MEC-014-R6`; after `lifeMs` (`12000–16000`) | Clean `220 ms` alpha fade from Pose 1 Flat (never mid-`up`) | Pure math / transient fade |
| `shieldBroke` (when `up`) | `MEC-014-R8`, `MEC-006-R26..28` | Raised crown shatters into orange shards & sparks; cell removed | Transient VFX (`320–480 ms`) |

### 5.2 Clips
| Clip | Mode | Duration | Key Poses & Motion |
|---|---|---|---|
| `spike_retract` | One-shot → `spike_flat` | First `100 ms` of `down` (`0..100 ms` after `up` ends) | `0 ms`: Pose 3 drops (`1.06, 0.65`) → `100 ms`: locks into Pose 1 Flat + subtle dust puff. Runs **strictly in `down`** (`ANIM-HAZ-R11`). |
| `spike_flat` | Loop / Static (pure math) | Remainder of `downMs` (`1700 ms`) / `showMs` (`1500 ms`) | Pose 1 recessed circular pit with subtle metallic rim sheen once per `down` phase. |
| `spike_warn` | Loop (`telegraphPulse`) | `spike.warnMs` (`900 ms`, extends under snake) | `0–600 ms`: Pose 2 crimson rim pulse (`2.0 → 6.0 Hz`), peeking eyes dart slightly → `600–900 ms` (`urgent`): bright `#FF3B30` rim, `±1.5 px` jitter, hot-yellow tips. |
| `spike_pop_up` | One-shot → `spike_raised_hold` | First `100 ms` of `upMs` (`0..100 ms`) | `0 ms`: **Pose 3 already at `(1.06, 0.92)`** (`ANIM-HAZ-R11`) → `45 ms`: overshoot `(0.94, 1.16)` + motion smear + 4 gold sparks → `100 ms`: `(1.0, 1.0)`. |
| `spike_raised_hold` | Loop (pure math) | Remaining `800 ms` of `upMs` (`100..900 ms`) | Full Pose 3 silhouette held to `900 ms` end with crisp threat micro-pulse (`scale 1.0 ↔ 1.03` at `10 Hz` sim time). |

### 5.3 Idle Micro-Motion · 5.4 Readability & Reduce Motion · 5.5 Tech
- **Micro-motion:** Peeking eyes glance slightly left/right during `warn`; synchronized global beat (`s.levelTimeMs`) makes all active groups pop in unison.
- **Readability:** Pit base `0.86 × cell`; Raised crown overhangs top by `+14%`. **Biome 4 (Sunny Pop):** `#3B1A08` outline, dark slate ring, white angry eyes, `#FFF3B0` tips. **Biomes 5/6:** `#94A3B8` bright steel inner rim on Flat pit. **Reduce Motion:** Static Pose 1 (`down`), static Pose 2 + solid crimson rim (`warn`), static Pose 3 (`up`, no overshoot/smear/vibration).
- **Tech:** **Spritesheet (3 core frames + 1 smear overlay) + pure sim-time math**; pooled sparks (`spike_pop_up`, `shieldBroke`). Zero persistent tweens; no Rigby2D.

---

## 6. Obstacle 5: `ice` — Frost Tiles (*Ô Băng Bóng*)

**Board:** `challeng-02.png` (middle — **STRICTLY TOP-DOWN, NO WOODEN LOG**) · **Scope (Q7):** Normal + Sparkle only (impact gust dropped).
**Lifecycle:** `GroundTiles` (`MEC-004-R5`, `MEC-012-R2`), **non-lethal**, `breakable: false`. Shapes: `line2/3/4`, `square`. Locks straight movement while `headTile === 'ice'` (`MEC-012-R9`).

### 6.1 Gameplay State → Visual State Mapping
| Gameplay State / Event | Spec & Balance Citation | Visual State (Board Pose) | Driver / Timing |
|---|---|---|---|
| `warn` (inactive) | `MEC-012-R2/§8`, `MEC-004-R13`; `ice.warnMs` (`1500 ms`) | Dashed pale-cyan outline + snowflake icon — no frost fill while inactive (`ANIM-HAZ-R11`) | `telegraphPulse` (`2.0 → 6.0 Hz`, `urgent` last `300 ms`) |
| `active` (`on === true`) | `MEC-012-R2`; `ice.lifeMs` (`10000`) + `lifeRandMs` (`0–4000`) | **Pose 1 `(1) Normal`** cross-fading periodically with **Pose 2 `(2) Sparkle`** (existing `drawIceArrow` handles slide/queued-turn feedback) | Pure math from sim `t`; snaps in at `≥ 0.90` scale at `t = 0` |
| `fade` (`on === false`) | `MEC-012-R2`; `hazard.crumbleMs` (`450 ms`) | Immediate `alpha <= 0.65` step + thaw fade to `0.0` (`ANIM-HAZ-R11`) | Pure math over `450 ms` |

### 6.2 Clips
| Clip | Mode | Duration | Key Poses & Motion |
|---|---|---|---|
| `ice_telegraph` | Loop (`telegraphPulse`) | `ice.warnMs` (`1500 ms`) | Dashed cyan outline + 6-point snowflake pulsing per `telegraphPulse`. |
| `ice_freeze_in` | One-shot → `ice_idle_sparkle` | `180 ms` | `0 ms`: Pose 1 at `scale 0.92` + brief white frost glint → `180 ms`: `1.0`. |
| `ice_idle_sparkle` | Loop (pure math) | `2800 ms` (staggered per cell) | `0–2000 ms`: Pose 1 Normal → `2000–2800 ms`: smooth alpha blend to Pose 2 Sparkle (corner snowflakes + rim star glints) → Pose 1. |
| `ice_melt` | One-shot (pure math) | `hazard.crumbleMs` (`450 ms`) | `0 ms`: `alpha 0.65` → `450 ms`: `scale 0.88, alpha 0.0`. |

### 6.3 Idle Micro-Motion · 6.4 Readability & Reduce Motion · 6.5 Tech
- **Micro-motion:** Synchronized diagonal shimmer sweeps across connected ice tiles every `2.8 s` (sim time). Flush on floor layer beneath snake.
- **Readability:** `0.94 × cell` rounded tile. **Biome 3 (Mint Frost `#16688A`/`#1D7A9E`):** high-luminance `#7DD3FC`/`#BAE6FD` fill, `#FFFFFF` (`85%`) rim border, bold 2-band diagonal white shine (`MEC-012 §8`). **Reduce Motion:** Solid cyan border + snowflake (`warn`), static Pose 1 (`active`), `drawIceArrow` on slide, linear fade (`fade`).
- **Tech:** `Graphics` (`ice_telegraph`, `drawIceArrow`); **Spritesheet (2 tile frames: Normal + Sparkle) + pure sim-time alpha math**. Zero tweens or particles.

---

## 7. Obstacle 6: `coconut` — Rolling Puffball (*Banh Gai Lăn*)

**Board:** `challeng-02.png` (bottom) · **Lifecycle:** `Mover` (`MEC-004-R5`, `MEC-013-R1..R6`), breakable (`MEC-013-R5`). Full 17-cell row/col; `warnMs: 1500` (`pos = -1`), then `cellMs: 90` (`1530 ms` crossing, sim time). Shatters on body/solid (`MEC-013-R4`); kills head or breaks on Shield (`MEC-013-R5`). `maxActive: 2`.

### 7.1 Gameplay State → Visual State Mapping
| Gameplay State / Event | Spec & Balance Citation | Visual State (Board Pose) | Driver / Timing |
|---|---|---|---|
| `warn` (`pos === -1`, passable) | `MEC-013-R2`, `MEC-004-R13/R14`; `coconut.warnMs` (`1500 ms`) | **Pose 2:** Neon-yellow chevrons (`>>>>>`) along all 17 cells; **Pose 1 (Q6):** Idle puffball staged strictly **outside** board rim at entry (`ANIM-HAZ-R11`) | `telegraphPulse(warnMs - t, 1500)` |
| `move` (`pos = 0..16`, lethal head-hit) | `MEC-013-R3`; `coconut.cellMs` (`90 ms/cell`, sim time) | **Pose 3:** Full-size (`0.90 × cell`) spinning spiky shell + **upright** shocked `* *` face decal + motion streaks & bottom friction sparks | Position & rotation derived purely from `pos + interp` (`t / cellMs`) |
| Shatter / `shieldBroke` / `moverHit` (`died`) | `MEC-013-R4/R5`, `MEC-004-R8` | **Pose 4 (Q6):** Immediate `alpha <= 0.65` recoil flash (squinting glare) + golden spark scatter (`ANIM-HAZ-R11`; hold frame on `died`) | Client VFX (`220 ms`) after sim removal |

### 7.2 Clips
| Clip | Mode | Duration | Key Poses & Motion |
|---|---|---|---|
| `coconut_lane_telegraph` | Loop (`telegraphPulse`) | `coconut.warnMs` (`1500 ms`) | Dark-backed neon-yellow chevrons cascading along 17 cells (`motion.d3.chevronMs: 160` wave in sim time); locks bright gold-white in last `300 ms`. |
| `coconut_idle_rev` | Loop (outside board rim, Q6) | `coconut.warnMs` (`1500 ms`) | Pose 1 brown puffball bobbing slightly outside cell 0 (sim time), pulling back `3 px` in last `300 ms` (`urgent`). |
| `coconut_roll` | Distance-driven (pure math) | Distance-locked (`cellMs: 90`) | **Body rotation derives strictly from travelled distance** (`d = pos + clamp(t / cellMs, 0, 1)`): `angleRad = dirSign * (d / 2.83) * 2π` (no clock-based spin). **Face decal (`coconut_face_shock`) stays upright** (flipped horizontally for left travel, never spun). Trails horizontal blur streaks + pooled orange-yellow friction sparks. |
| `coconut_hit_shatter` | One-shot (transient, Q6) | `220 ms` / hold on `died` | `0 ms`: Pose 4 angry glare (`alpha 0.65`, `scale 1.15, 0.88`) + golden spark burst → `220 ms`: fade to `0.0`. |

### 7.3 Idle Micro-Motion · 7.4 Readability & Reduce Motion · 7.5 Tech
- **Micro-motion:** Rim puffball kicks 1–2 sparks in final `500 ms` of `warn` to telegraph launch end; upright shocked face over distance-rolled shell reads clearly at `11.1 cells/sec`.
- **Readability:** `0.90 × cell`; renders **above** ground tiles & pickups (`MEC-013-R7`). **Biome 4 (Sunny Pop):** thick `#2B1206` outline, `#FFFFFF` sclera, and dark lane backing (`rgba(30,12,4,0.42)`) behind yellow chevrons. **Reduce Motion:** Static solid lane + static chevrons (`warn`), Pose 1 static at rim; Pose 3 translates cleanly with **no shell spin, no blur/sparks** (`move`); static `180 ms` Pose 4 alpha fade (`hit`).
- **Tech:** `Graphics` (`coconut_lane_telegraph`); **Spritesheet (1 spinning shell + 2 upright face decals) + pure distance-driven math** + pooled sparks (`maxActive: 2`). No Rigby2D on board.

---

## 8. Requirement Summary (`ANIM-HAZ-R1..R11`)

| ID | Requirement |
|---|---|
| **ANIM-HAZ-R1** | All visuals and timings are strictly driven by `SimSnapshot` states and `config/balance.json`; animations never alter gameplay rules, hitboxes, or fairness timings. |
| **ANIM-HAZ-R2** | All hazard silhouettes, outlines (`6–8 px` at `96×96`, no `#000000`), and faces (≥ 22% cell width) remain legible at `20–24 CSS px` on 17×17 mobile boards. |
| **ANIM-HAZ-R3** | Every hazard maintains figure-ground contrast across all 6 biomes using the outline/rim/backing safeguards in §1.2. |
| **ANIM-HAZ-R4** | Every warning clip is driven deterministically by `telegraphPulse` (`MOT-4`, `2.0 → 6.0 Hz`, `urgent` last `300 ms`). |
| **ANIM-HAZ-R5** | Every hazard has a complete **Reduce Motion** fallback: static pose frames, solid non-blinking telegraphs, no idle micro-motion, no particle trails/flicker. |
| **ANIM-HAZ-R6** | *(Amended 2026-11-28, §11: `rock` and `fence` use Rigby2D rigs.)* Board hazards share 1 **Hazard Texture Atlas** (`public/art/hazards.png` + `.json`, no Rigby2D on board). Per-cell idle/breath/wobble/roll transforms are computed per frame from **sim time** (zero Phaser tweens, deterministic under pause & Slow-mo); Phaser tweens/particles are used only for low-count one-shot events (within `motion.maxTweens: 40` and `maxParticles: 300`). |
| **ANIM-HAZ-R7** | Ground tiles (`mud`, `ice`) remain visually flat beneath the snake; `ice` is strictly top-down (Normal + Sparkle only, **no wooden log**, no impact gust). |
| **ANIM-HAZ-R8** | `spike` art applies only to `MEC-014` `spike` (Q1); groups sync to `s.levelTimeMs` (`MEC-014-R6`) and hold Pose 1 Flat during `spike.showMs` (`1500 ms`). |
| **ANIM-HAZ-R9** | `coconut` renders above ground tiles/pickups (`MEC-013-R7`), telegraphs all 17 cells for `warnMs` (`1500 ms`), and drives shell rotation strictly from travelled distance (`pos + interp`) with an upright face decal. |
| **ANIM-HAZ-R10** | Open concept items (Section 9, **Q2 `mud`**) remain gated from art production until owner sign-off. |
| **ANIM-HAZ-R11** | **Visual Fairness:** A cell must never look safe while lethal (solid/up/move starts `≥ 0.90` full height at `t = 0`, holds full danger silhouette for the entire lethal window including `rock` mid-idle yawn, pre-expiry flicker `alpha >= 0.75`), nor look lethal while passable (warn stays outline/icon/off-board only; spike retract runs in first `100 ms` of `down`; crumble/fade/hit-shatter drops `alpha <= 0.70` immediately at `t = 0`). |

---

## 9. Owner Rulings (2026-11-27)

| ID | Topic | Status | Ruling |
|---|---|---|---|
| **Q1** | `spike` vs `terrain` | **Closed (Owner)** | **(a)** Pop-up spike art applies **ONLY** to `MEC-014` `spike`. `terrain` keeps its own rules and its own art (Pop-up Cubes). |
| **Q2** | `mud` Sticky Goo concept & body strand | **OPEN (Owner)** | Owner is not happy with the Sticky Goo mud concept itself. **Do not produce `mud` art yet.** Goo strand kept as cosmetic placeholder only until a new concept is approved. |
| **Q3** | `fence` cube count & long walls | **Closed (Owner)** | Board is a modular sample; real fence walls stay 5–9+ cells. Approved face rule: faces on endpoints + every 3rd cell (max 3 faces/shape, max 1 puffed); `fixedTerrain` `'F'` uses blank cubes only. **Amended 2026-12-01 (owner):** blank cubes read as their backs, so no cube is blank: every non-angry cube (fixed `F` and the non-face cells of timed walls) shows a calm face (`face_look_l` / `face_look_r` / `face_sigh`, picked per cell). |
| **Q4** | `rock` Pose 4 trigger | **Closed (Owner)** | Mid-solid lifetime loops `sleep → stir → awake/yawn → sleep` (phase-offset per cell, full solid silhouette per `ANIM-HAZ-R11`); land at start and flicker/dissolve at end unchanged; `shieldBroke` uses surprised `rock_awake` frame. |
| **Q5** | `rock` multi-cell & `fixedTerrain` `'R'` | **Closed (Owner)** | Every multi-cell `rock` cell and every `fixedTerrain` `'R'` cell renders as its own independent **1×1 Spiky Puff**. |
| **Q6** | `coconut` idle rim & shatter VFX | **Closed (Lead)** | Stage Pose 1 idle puffball just outside board rim during `warn` (presentation only) AND play `220 ms` `coconut_hit_shatter` VFX after removal; owner may revisit after playtest. |
| **Q7** | `ice` impact gust | **Closed (Owner)** | **Dropped.** Remove `ice_impact_gust` clip and frames; `ice` keeps Normal + Sparkle only. |

---

## 10. Artist Asset List (Shared Atlas: `public/art/hazards.png` + `.json`, `1024×1024`)

All frames exported with transparent background, `2 px` atlas padding, `96 px = 1.0 cell` (centered pivot `(0.5, 0.5)` unless noted).

| Obstacle | Frame Name | Size (px) | Notes |
|---|---|---|---|
| **`rock`** | `rock_sleepy` | `96×96` | Pose 2: sleepy closed-eye Spiky Puff (`rock_land` & sleep phase) |
| | `rock_awake` | `96×96` | Pose 4: yawning/surprised Spiky Puff (mid-idle yawn, `crumble`, `shieldBroke`) |
| **`fence`** | `fence_cube_blank` | `96×96` | Glossy coral-pink cube, no face (filler & `fixedTerrain` `'F'` walls) |
| | `fence_cube_angry` | `96×96` | Glossy coral-pink cube, furrowed angry brows & frown |
| | `fence_cube_puffed` | `96×96` | Glossy coral-pink cube, extra-grumpy puffed cheeks |
| **`mud`** *(ON HOLD — Q2)* | *(Do not produce yet)* | — | Held pending new mud concept from owner (`Q2`). |
| **`spike`** | `spike_flat` | `96×96` | Pose 1: top-down recessed metallic circular pit with dull tips |
| | `spike_warn` | `96×96` | Pose 2: red-glowing rim + peeking wide white eyes + warm tips |
| | `spike_raised` | `128×128` | Pose 3: fiery orange-red spiky crown + angry eyes (`+14%` top overhang; pivot `(0.5, 0.56)`) |
| | `spike_smear` | `128×128` | Curved white/orange pop-up motion smear overlay |
| **`ice`** | `ice_normal` | `96×96` | Pose 1: top-down cyan frost tile, 2 diagonal white shines, tiny bubbles (NO log) |
| | `ice_sparkle` | `96×96` | Pose 2: bright frost tile + corner snowflakes + rim star glints |
| **`coconut`** | `coconut_shell` | `128×128` | Round brown spiky puffball shell (no face; rotated by distance) |
| | `coconut_face_shock` | `64×64` | Pose 3: upright wide white `* *` eyes + tiny `"o"` mouth decal |
| | `coconut_face_angry` | `64×64` | Pose 4: upright squinting angry/glaring hit-reaction face decal |
| **Shared FX** | `fx_dust_puff`, `fx_bubble`, `fx_spark_4pt`, `fx_jelly_drop` | `32×32` | Pooled particle sprites shared across ready hazards |

---

## 11. Amendment 2026-11-28 — Rigby2D `rock` and `fence` (owner option A)

See DECISIONS 2026-11-28. Rigs: `public/rigs/{rock,fence}/`. Requirements `ANIM-HAZ-RIG-R1..R7`:

| ID | Requirement |
|---|---|
| **ANIM-HAZ-RIG-R1** | `rock` and `fence` timed hazards (MEC-004) render with Rigby2D on WebGL when the rig is loaded and Reduce Motion is off; otherwise the procedural art is drawn. Maze hedges and every other hazard are unchanged. |
| **ANIM-HAZ-RIG-R2** | Pose = pure function of the hazard snapshot: `warn` loops the rig warn clip (rock lock-on ring + dot, fence corner brackets) at `warnAlpha` and **replaces** the procedural MOT-4 telegraph for rock and fence, timed and fixed (owner 2026-11-30; ANIM-HAZ-R4 no longer applies to them); a solid cell younger than the land window plays `land` (rock) / `rise` (fence) from `landStartMs`; then `idle` loops with a per-cell phase offset; `crumble` is time-scaled to `hazard.crumbleMs`. |
| **ANIM-HAZ-RIG-R3** | Visual fairness (R11): crumble alpha <= 0.70 from t = 0; break overlay alpha <= 0.70; the expiry flicker alpha is shared with the procedural art. |
| **ANIM-HAZ-RIG-R4** | `shieldBroke` on a rock or fence cell (timed or fixed) plays a one-shot `break_<side>` overlay; side = the side the head came from (heading +x → `left`). |
| **ANIM-HAZ-RIG-R5** | At most `balance.ui.hazardRig.maxLive` rigs animate (289 = whole 17×17 board, i.e. no cap, while the owner measures FPS); priority break > land/rise/crumble/warn > idle; the rest show a frozen idle frame. |
| **ANIM-HAZ-RIG-R6** | Fixed terrain `R`/`F` cells play the rig warn clip, loop `idle` from sim time with a per-cell phase (owner 2026-11-30, measurement build), and animate crumble and break. Timed fence angry faces follow Q3 (endpoints + every 3rd cell, max 3 faces, max 1 puffed); every other fence cube, including all `F` cubes, shows a calm face per cell (`calmFenceFace`, owner 2026-12-01; never blank). |
| **ANIM-HAZ-RIG-R8** | *(Owner 2026-11-30.)* When the snake dies on a rock/fence rig cell (timed `rock`/`fence`, or fixed terrain `terrain`), that cell plays its `break_<side>` clip at full alpha on the real clock (the sim is frozen after death) and stays hidden afterwards; the Game Over card waits an extra `balance.ui.hazardRig.deathHoldMs` (1800) so the hit plays first. Other deaths are unchanged. |
| **ANIM-HAZ-RIG-R7** | A rig stands with its feet on the cell's bottom edge, scaled `cellPx / designHeight` (200). |
