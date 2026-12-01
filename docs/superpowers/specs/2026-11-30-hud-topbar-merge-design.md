# In-run HUD: merged top bar (HUD-TOP) — design

- **Status:** Implemented (pending owner device check). Approved by owner 2026-11-30 (agy proposal, variant `g`). Top bar part is presentation only. Amendment HUD-SKILL-R1..R8 (skill row above the board, double-tap halves) is an owner-approved control change.
- **Mockup (source of truth for look):** `docs/design/mockups/d4/hud-topbar-merge.html` (frames a–g + live level-up loop). Variant **g** ("LV 11" cap flush in the bar) is the chosen badge; variant b is rejected.
- **Background:** `docs/design/hud-redesign-brief.md` (inventory, owner problems). Controls (swipe, skill buttons, D-pad setting) are **out of scope** (owner 2026-11-30: the `?pad=1` prototype did not improve the UI; controls are parked).
- **Code today (historical, before this work; banners.ts, BannerLayer.ts, SkillButtons.ts were replaced, see CODEMAP):** layout `src/game/hud/d3HudLayout.ts`, top bar `hud/HudTop.ts`, banner strip `hud/banners.ts` + `hud/BannerLayer.ts`, bottom group `hud/BottomGroup.ts`, skills `hud/SkillButtons.ts`, HUD model `hud/hudModel.ts`.

## 1. Goal
One top row `[Pause] [merged level/progress bar] [Score]`; the banner band and the bottom status chip are removed; the freed height makes the board 340 px on 360×640 too. At most one HUD place changes at a level-up.

## 2. Requirements

### Top row
- **HUD-TOP-R1 Top row.** Pause (48 px, left), merged bar (centre, ~190 px wide, 40 px tall, same pill lip/border as today's pills), Score pill (right). The old Level pill and the mango quota row are removed.
- **HUD-TOP-R2 Level cap.** The bar's left end is a flush cap reading `LV` (small) + level number (large). Challenge levels: gold cap with a ★ pip. Text contrast ≥ 4.5:1 in every state.
- **HUD-TOP-R3 Progress state (default).** Gold fill = mangoes eaten / quota; label `n/N` with a mini mango icon on a dark scrim pill at the right end, so the label stays ≥ 4.5:1 at any fill. Never white text on the gold fill. Level 30 cap reached: bar full, text `MAX` (dark gold ink), cap gold ★.
- **HUD-TOP-R4 Score pill.** Fixed width (fits 4 digits, ~84 px); 10,000 and above shows an abbreviation (`12.4k`). The bar width never changes with the score.

### Bar messages (replace the banner band)
- **HUD-TOP-R5 Message state.** The bar can temporarily show a message instead of progress: icon + one short line, centred, ≥ 14 px. The cap may hide during a message to give the full width. Messages are queued and shown one at a time.
- **HUD-TOP-R6 Level-up sequence.** On `levelUp`: (1) bar fills to N/N and glows (~0.45 s), (2) message `Level 12!` (gold, ~1.0 s), (3) only if the biome changed: biome name (cyan, ~1.0 s), (4) cap shows the new level and the bar drains to `0/N` (~0.35 s). Durations live in the balance config. The `Fresh start!` subtitle is dropped.
- **HUD-TOP-R7 Eat cancels a message.** If the player eats a mango while a level-up/biome/other message is showing, the message queue is cleared at once and the bar shows the new progress (`1/N`). Feedback on eating wins over announcements.
- **HUD-TOP-R8 Other band jobs move to the bar** as short messages, each with its own icon (warnings never rely on colour alone): challenge level title, checkpoint reached (flag), hazard "incoming" warning (warn icon + warn tone), first-time tips (e.g. energy orb). Every message must fit the bar at ≥ 14 px; texts that do not fit get a new short string (provisional, owner batch), e.g. `⚡ Orb = skill fuel!`. No ellipsis.
- **HUD-TOP-R9 Level-up noticeability.** With the level-up message, the board frame pulses gold once (~300 ms), in addition to the existing level sound. Reduce Motion: no bounce, no pulse; messages swap text instantly.

### Skills (presentation only)
- **HUD-TOP-R10 Skill unlock.** The `New skill: …` speech bubble over the board is removed. The unlocked skill button glows and shows a `NEW` tag (≥ 4.5:1) until the first cast or the end of the next level.
- **HUD-TOP-R11 Active skill.** The active-skill pills (`Shield · 3 s left`) are removed; the active skill button shows a countdown ring + seconds badge (`3s`).

### Removed / layout
- **HUD-TOP-R12 Status chip removed.** The bottom chip (`Warming up N` / `Next checkpoint at L_`) is removed in both D-pad modes. Ramp info stays on the Countdown card; next checkpoint stays in Pause. The steer hint (`Swipe to steer!` + finger) is unchanged.
- **HUD-TOP-R13 Layout.** The banner band and mango row are removed from `d3HudLayout`. The board is 340×340 on 360×640 and 360×780 (D-pad on or off). Skills and energy live in the skill row above the board (HUD-SKILL-R1, supersedes the bottom group); free height per HUD-SKILL-R8.

### Skill row above the board (amendment, owner-approved 2026-11-30; mockup `docs/design/mockups/d4/hud-skillrow-top.html`)
Supersedes the bottom skill buttons + energy bar. DECISIONS 2026-11-30 "Skills move above the board".
- **HUD-SKILL-R1 Row.** Between the top bar and the board: slot 1 icon tile left, slot 2 right (48 px tiles, cost chip), energy bar between them with the energy number in a centre chip. Row height 48 px; the board moves down by the row (340×340 kept at 640 and 780). The bottom area holds only the steer hint and, if enabled, the D-pad.
- **HUD-SKILL-R2 Centre-out energy.** The bar fills from the centre outward; each half = `min(1, energy / cost of that side's skill)`. Energy pool rule unchanged (MEC-006, max 100); the cap is display-only.
- **HUD-SKILL-R3 Ready / not ready.** A full half lights its tile (bright icon, cyan rim, solid cost chip); otherwise dim icon, hollow (outline) cost chip, grey. Never colour alone.
- **HUD-SKILL-R4 Firing & swipe start.** Swipes start anywhere in the play area (board + empty area below the board; excluding Pause, the top rows and D-pad keys; owner-approved 2026-12-01), with the steer trail skipping points outside the board. Double-tap on the left / right half of the same play area fires slot 1 / slot 2. A touch that moves more than the tap slop (~12 px, balance config) is a swipe and never counts as a tap; double-tap window ~280 ms (balance config). Tapping a tile also fires (fallback). Keys J/Q, K/E unchanged. Rejected casts keep today's "nope" feedback on the tile. **GDD §3 control change, owner-approved.**
- **HUD-SKILL-R5 One skill.** Layout fixed: the empty side shows a faint locked socket with its unlock level (`L6`); only the equipped half fills; double-tap on either side fires the single skill.
- **HUD-SKILL-R6 No skill.** L1: the row is hidden but its space is kept (no board jump). From L2 (orbs exist): bar + two locked sockets.
- **HUD-SKILL-R7 Teach.** First skill unlock: top-bar message `Double-tap = skill` (HUD-TOP-R8; provisional short text, Ruling 2 — fits the bar lane) + NEW tag (HUD-TOP-R10). Active skill countdown ring (HUD-TOP-R11) is drawn around the tile.
- **HUD-SKILL-R8 Free space.** Lead ruling: on tall screens the free height is not all left below the board; the top-bar + skill-row + board group is shifted down so the board sits closer to the thumb (exact split = layout constant, checked on 640/780 screenshots).

## 3. Out of scope
D-pad redesign, Pause/Countdown/Game Over overlays (except keeping the ramp and checkpoint info they already show), board contents. (Swipe start below the board was added by owner approval 2026-12-01 under HUD-SKILL-R4.)

## 4. Docs updated with the implementation
Done 2026-11-30: MEC-001, MEC-003 §8, MEC-006/MEC-007/MEC-008 presentation notes, GDD §3/§3b/§10, hud-redesign-brief status, CODEMAP.

## 5. Verification
Pure layout/model unit tests tagged `HUD-TOP-R<n>` (layout rects, bar state machine incl. eat-cancels, score abbreviation, message fit list); headless Chrome screenshots at 360×640 and 360×780 for: normal play, level-up frames, biome change, challenge, L30 Max, skill unlock, active skill, D-pad on.
