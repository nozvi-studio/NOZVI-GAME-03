# In-run HUD redesign brief (research input)

- **Status:** Superseded by `docs/superpowers/specs/2026-11-30-hud-topbar-merge-design.md` (implemented). Research brief for an AI/designer, 2026-11-30. Not an approved spec: any change to controls (GDD §3 [REQUIRED]) or skill rules (MEC-006/MEC-007) needs owner approval before code.
- **Scope:** everything on the in-run screen **except the board contents** (snake, mangoes, hazards, tiles inside the 17×17 grid). The board frame and its position are in scope.
- **Reference screenshots (360×640, headless):** `tmp/qa/busy/index.html` (level-ups, biome changes, challenge levels, busy late levels). Not committed; regenerate with `tools/qa/shot.mjs` (see `docs/PLAYTEST.md`).
- **Code (for implementers, not needed for research):** layout table `src/game/hud/d3HudLayout.ts`, top bar `hud/HudTop.ts`, bottom group `hud/BottomGroup.ts`, skills `hud/SkillButtons.ts`, banners `hud/banners.ts` + `BannerLayer.ts`, swipe `src/game/input/swipe.ts`, overlays `src/game/dom/overlays/`.

## 1. Owner problems to solve

1. **Too much on screen.** The player cannot focus on the board; during level-ups up to ~8 HUD items change at once (banner, quota bar reset, level pill, chip, skill unlock tooltip, unlock sparks, plus board transitions).
2. **Swipe area conflict.** A swipe must **start inside the board**. If the thumb rests low (near the skill buttons, where it is comfortable) the swipe starts outside the board and is ignored. If the player swipes higher, inside the board, a large thumb covers the part of the board they need to see.
3. **Skill activation.** Skills are two round buttons in the bottom corners. The owner wants a shortcut, e.g. **double-tap** to fire a skill, so the thumb does not leave the steering gesture.
4. **Streamline the UI** in general: fewer elements, less text, clearer hierarchy.

## 2. Canvas and layout

- Portrait, design width **360 px**; height **640–780 px** (taller phones get extra space). All numbers below are design px.
- Vertical stack, top to bottom: top bar → mango (quota) row → banner band → board → bottom group (skills, energy, hint, chip) → debug strip (debug builds only).
- **Board:** square, centred, `y ≈ 148` (+37 on tall screens); size **312 px at 640 tall**, **340 px at 780 tall** (it shrinks so the bottom group fits). Rounded frame (radius 14, 5 px stroke, 4 px lip). One grid cell ≈ 18–20 px.

## 3. Elements (outside the board)

### 3.1 Always visible

| # | Element | Position / size | Content and states | Purpose |
|---|---|---|---|---|
| 1 | **Pause button** | top-left, 48 px circle | pause icon | opens the Pause overlay |
| 2 | **Level pill** | top-centre, 160×40 | `Level N`; `Level N ★` on challenge levels | progress in the 30-level run |
| 3 | **Score pill** | top-right, h 40 | star icon + score | score |
| 4 | **Mango / quota row** | y 70, full width, h 34 | mango icon, bar (h 26, gold fill), label `0/N`; label `Max` at the cap (seen at L30) | mangoes eaten vs needed for level-up |
| 5 | **Skill button ×2** | bottom-left and bottom-right corners, 78 px circles, 22 px from the side | skill icon; cost badge (cyan = affordable, grey = not); charge ring; lock icon when the slot is locked/empty; "nope" shake when tapped without energy | fire skill slot 1 / slot 2 (keys J/Q, K/E) |
| 6 | **Energy bar** | between the skill buttons, x 112–248, h 22 | bolt icon, bar, number | energy for skills (from orbs) |
| 7 | **Status chip** | bottom-centre under the energy bar, h 36 | `Warming up N` (speed ramp after a start/checkpoint) **or** `Next checkpoint at L_` (flag icon) | progress hint |

### 3.2 Transient (appear on events)

| # | Element | Where | When | Content |
|---|---|---|---|---|
| 8 | **Banner band** | 30 px strip between the mango row and the board | level-up, biome change, skill unlock, challenge level | e.g. `Level 6 · Fresh start!`, biome name card, unlock line; queued (max several) |
| 9 | **Active-skill pills** | banner band | while a skill is active | `{skill} · N s left` |
| 10 | **Tips** | banner band | first orb, first checkpoint | `Energy orb! Fuel for skills`, first-checkpoint tip |
| 11 | **Skill unlock tooltip** | speech bubble above the left skill button, overlaps the board edge | skill unlocked (L3, L6, L11, L16) | `New skill: Tail Snip` |
| 12 | **Steer hint + finger glyph** | bottom group, under the energy bar | before the first input of a run/level | `Swipe to steer!` / `Press an arrow to go!` and an animated finger |
| 13 | **Unlock / skill VFX** | over HUD and board | skill unlock, skill cast | sparks from board centre to the energy bar, icon pop, coloured tint, flash |
| 14 | **Level-up / biome juice** | whole screen | level-up, biome change | gold glow, palette sweep, screen shake on death |

### 3.3 Overlays (block the board)

| # | Overlay | Content |
|---|---|---|
| 15 | **Countdown** | big `3-2-1-GO!`, optional card `Starting at L_ / Speed ramps up over N mangoes` |
| 16 | **Pause** | `Paused`, `Level N · biome`, checkpoint chip, Resume / Settings / Quit run |
| 17 | **Game Over card** | title, hero, `Play again`, `Continue` (countdown, placeholder) |

### 3.4 Optional / debug

| # | Element | Notes |
|---|---|---|
| 18 | **On-screen D-pad** (setting) | 4 keys of 50 px in the bottom group; skills move outward; hint hidden; chip moves right |
| 19 | Debug only | `+1` / `Key ▶` buttons on the bottom edge; `fps · rigs` readout on the board corner. Not shipped. |

## 4. Input model today

- **Steer:** swipe. The touch must **start on the board** (a Phaser zone the size of the board); after that the finger may leave the board. A turn fires once the finger moves `max(18 px, 5% of board)` from the anchor; the anchor resets after each turn, so one long drag can chain turns. Up to 3 buffered turns, no instant reverse. Keyboard: arrows/WASD.
- **Skills:** tap a skill button (or J/Q, K/E). Rules (MEC-006/007): 2 slots, each skill has an energy cost; tapping without energy → shake + sound; some skills cannot be re-cast while active.
- **Pause:** button, P/Esc/Space, auto on blur.

## 5. Observed clutter (from the screenshots)

- Level-up frame (`up-L5-to-L6…-a`, `up-L19-to-L20…-a`): banner + quota reset + level pill + chip + unlock tooltip + unlock sparks + old layout crumbling + new layout warning, all at once.
- Text everywhere: `Level N`, `0/N`, `Warming up 5`, `Next checkpoint at L10`, `Swipe to steer!`, cost badges, tooltip, banner lines.
- Bottom group (146 px tall) holds 5 kinds of items (2 skills, energy, hint, chip) in the thumb zone, which is also where the player wants to swipe.
- Possible bug: the chip shows `Next checkpoint at L10` at L11/L20 in `?debug=1&level=` runs (to verify).

## 6. Owner goals and constraints for the redesign

- **Goals:** fewer visible elements and less text; the board as the focus; a steering gesture that works from a comfortable low thumb position without covering the board; a skill shortcut (owner idea: double-tap).
- **Keep:** portrait, one-thumb play; readable at 360 px wide; Reduce Motion support; warnings never rely on colour alone; no change to game rules or balance (only presentation and input) unless the owner approves.
- **Must stay reachable somewhere:** pause, level, quota progress, energy, both skills (state + cost + lock), checkpoint/ramp info (can move to Pause or be shown only at key moments).

## 7. Questions the research should answer

1. **Swipe zone:** can the gesture start anywhere below the top bar (board + bottom area), or use a dedicated low "swipe pad"? How to avoid conflicts with skill taps?
2. **Double-tap for skills:** with two slots, what does a double-tap fire? Options to compare: (a) double-tap = slot 1, two-finger tap = slot 2; (b) double-tap fires the only affordable/ready skill, falls back to slot 1; (c) one equipped "active" skill chosen at Loadout + double-tap; (d) double-tap on the left/right half = slot 1/2. Consider accidental fires from fast swipes (tap-vs-swipe threshold, timing window ~250–300 ms) and whether the skill buttons stay as a visible fallback.
3. **What to merge or hide:** e.g. quota bar into the level pill; energy into the skill buttons (ring); chip text only at level start; tips/tooltip into the banner band; score only at Results.
4. **Event pacing:** how to stagger level-up information so at most 1–2 things change at once.
5. Layout proposals for 360×640 and 360×780, with and without the D-pad setting.
