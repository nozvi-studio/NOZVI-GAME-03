# Marble Machine Layout Study — Reference vs Ours

## Key Findings (Numbers First)
1. **Our pegs are 1.6x–2.3x too small relative to the board.** Reference pegs measure `0.0332 W` (inner metallic disc, 36 px) to `0.0479 W` (with dark outline, 52 px). Ours are `0.0212 W` (14 px).
2. **Our marble/board ratio is already right, so marble/peg is off.** Reference marble is `0.0415–0.0442 W` (45–48 px, `1.25x` inner peg D or `0.92x` outer peg D). Ours is `0.0424 W` (28 px), but `2.00x` peg D because pegs are too small.
3. **Our vertical density is inverted and 2.3x too tight horizontally.** Reference has **22 pegs** across **11 open staggered rows** (adjacent `dx = 0.259 W` median), peaking in the **middle** (`v = 0.50–0.70` holds 9/22 = 41%). Ours has **30 pegs** across **8 rows** (`dx = 0.112 W`), cramming **87% (26/30)** into `v = 0.10–0.60` with an empty dead zone at `v = 0.60–0.70`.
4. **Our bumpers are 23% too small, too high, and have a 13 px pinch-trap.** Reference bumpers are `0.1729 W` (D=188 px) at `v = 0.406`, with `0.044 W` (47 px ≈ 1.0 marble D) clearance to the nearest peg. Ours are `0.1333 W` (D=88 px) at `v = 0.333`, with only `13.1 px` (`0.47` marble D) between Row 3 outer pegs and each bumper — narrower than the marble.
5. **Our launch vector shoots down-right instead of arcing across the arch.** Current `GATE_DIRECTION` (`+130.5° ± 30°`, y-down) fires steeply downward. An entry at `(725, 355)` aimed **`-170°` to `-145°`** (10°–35° above due left) arcs over Row 1 and sweeps `u = 0.15..0.85` like the reference.

## Quantitative Comparison

Playfield normalisation: `u = (x - xmin) / W`, `v = (y - ytop) / H` (`v=0` arch apex, `v=1` top of prize pockets).

| Metric | Reference (`reference.png`) | Ours (`marbleLayout.ts`) | Proposed (`proposed-layout.json`) |
|---|---|---|---|
| Playfield `W × H` (px), `H/W` | `1085 × 1240` (`1.143`) | `660 × 848` (`1.285`) | `660 × 848` (`1.285`) |
| Peg count / rows | `22` pegs / `11` rows | `30` pegs / `8` rows | `25` pegs / `11` rows (+2 mid-low) |
| Pattern | Open diamond (`1-2-3-2-1-2-2-3-2-2-2`) | Dense top hex (`1-5-6-3-6-5-2-2`) | Open diamond (`1-2-3-2-1-2-2-3-2-2-2-1-2`) |
| Peg diameter (`px` / `% W`) | `36` inner (`3.32%`) / `52` outer (`4.79%`) | `14` (`2.12%`) | `24` (`3.64%`, `r = 12 px`) |
| Bumper diameter (`px` / `% W`) | `187.6` (`17.29%`) | `88` (`13.33%`) | `112` (`16.97%`, `r = 56 px`) |
| Bumper centers `(u, v)` | `(0.202, 0.406)`, `(0.813, 0.406)` | `(0.200, 0.333)`, `(0.800, 0.333)` | `(0.194, 0.406)`, `(0.806, 0.406)` |
| Marble diameter (`px` / `% W`) | `45` inner (`4.15%`) / `48` nom (`4.42%`) | `28` (`4.24%`) | `30` (`4.55%`; fallback `28`) |
| Marble D / Peg D | `1.25x` (inner) / `0.92x` (outer) | `2.00x` | `1.25x` (`1.17x` at 28 px) |
| Row spacing `dy` (`% W`, median) | `8.5% W` (`1.78` outer / `2.56` inner peg D) | `10.9% W` (`5.14` peg D) | `8.5% W` (`2.34` peg D) |
| Within-row adj `dx` (`% W`, med) | `25.9% W` (`18.5–33.4% W`) | `11.2% W` (`10.0–12.4% W`) | `25.9% W` (`18.5–33.4% W`) |
| Nearest-neighbor peg dist (`% W`) | `14.5% W` med (`11.8–16.7% W`) | `11.5% W` med (`9.8–17.8% W`) | `15.1% W` med (`12.8–17.3% W`) |
| Wall margin (min edge / center) | `7.1% W` edge (`9.4% W` center) | `13.0% W` edge (`14.1% W` center) | `11.5% W` edge (`13.3% W` center) |
| Vertical span (`v` top .. bottom) | `0.125 .. 0.874` (`12.5%` top/bot) | `0.114 .. 0.840` (`16%` bottom) | `0.125 .. 0.874` (`12.5%` top/bot) |
| 10%-band density (`v=0..1`) | `[0, 3, 3, 2, 1, 4, 5, 2, 2, 0]` | `[0, 6, 6, 3, 6, 5, 0, 2, 2, 0]` | `[0, 3, 3, 2, 1, 4, 5, 4, 3, 0]` |
| Densest band(s) | `v = 0.50–0.70` (9 pegs, 41%) | `v = 0.10–0.30` (12 pegs, 40%) | `v = 0.50–0.70` (9 pegs, 36%) |
| Symmetry (max mirror err) | `0.38% W` (`4.1 px` about `u=0.507`) | `0.00% W` (exact about `u=0.500`) | `0.00% W` (exact about `u=0.500`) |
| Bumper → nearest peg clear | `4.4% W` (`47.4 px`, `0.99` marble D) | `2.0% W` (`13.1 px`, `0.47` marble D) | `7.0% W` (`46.2 px`, `1.54` marble D) |
| Bumper → wall clear | `8.7–10.6% W` (`95–115 px`) | `12.1% W` (`80 px`) | `10.7% W` (`71 px`) |
| Central structures | 2 upper arcs + 1 smile + ring/hole | 2 upper arcs + 1 smile | **Removed** (3 light pegs added) |

## Re-Authored Layout Recommendation (`1019 × 1544` Canvas)
Full pixel coordinates are in [proposed-layout.json](file:///D:/Working/ASOL/NOZVI/NOZVI-GAME-03/docs/design/marble-machine/v1/layout-study/proposed-layout.json) and visualised in [compare.png](file:///D:/Working/ASOL/NOZVI/NOZVI-GAME-03/docs/design/marble-machine/v1/layout-study/compare.png).
- **Sizes:** `pegRadius = 12 px` (`D = 24 px`), `bumperRadius = 56 px` (`D = 112 px`), `marbleDiameter = 30 px` (`r = 15 px`, `1.25x` peg D; fits the `34.5–41.2 px` painted lane with `+2.25 px` min/side; `28 px` remains a safe `+3.25 px`/side fallback).
- **Bumpers (only mango + coconut, no bars):** mango `[296, 582]`, coconut `[700, 582]` (`v = 0.406`, `±202 px` from `x = 498`).
- **Pegs (25 total, exact mirror about `x = 498`):** reproduces all 22 reference positions scaled to our window plus 3 light central pegs (`[422, 870]`, `[574, 870]`, `[498, 933]`) where the central bars were removed so the center pocket is not a 37%-height free-fall. Every peg-to-peg gap is `≥ 60.9 px` (`2.03` marble D), bumper-to-peg gap is `≥ 46.2 px` (`1.54` marble D), and wall edge clearance is `≥ 76.0 px`.
- **Entry point & angle range:** spawn at **`[725, 355]`** (`u = 0.844, v = 0.138`, `15.0 px` inside `WINDOW_OUTLINE` vs `8.1 px` at `[733, 349]`), firing at **`-170°` to `-145°`** (canvas coords, `-180°` = due left) with `speed = 14..24 px/step` at `g = 1.4`. Ballistic check confirms apex stays below `y = 276` (38 px clear of arch apex `y = 238`) and crosses Row 2 across `u = 0.18..0.67`.

## Measurement Uncertainties & Notes
- **Reference peg & marble outline thickness:** the hand-drawn cartoon outline adds `~7–8 px` radius around pegs (`18 px` metallic core vs `26 px` outer outline) and `~4 px` around the marble (`45 px` glossy interior vs `53 px` outer outline, inside a `~57 px` chevron lane). We report both inner and outer bounds and target the clean core ratio (`1.25x`).
- **Reference bumper ovality & axis offset:** the painted progress rings are slightly wider than tall (`rx ≈ 98 px, ry ≈ 89 px`; mean `93.8 px`), and the obstacle group's symmetry axis (`x = 768.2`) sits `8.2 px` (`0.75% W`) right of the marquee midpoint (`x = 760.0`). Proposed layout is strictly circular and symmetric about `x = 498`.
- **Aspect ratio difference:** our window (`H/W = 1.285`) is `12.4%` taller than the reference (`1.143`), so preserving `v` spacing yields slightly larger vertical pixel gaps relative to `W` (beneficial for bumper clearance).
