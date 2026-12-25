# Brighter in-run screen (RUN-LOOK) - short design

- **Status:** design and mockup approved by the owner 2026-12-25. No game code changed yet.
- **Mockup (source of truth for the look):** `docs/design/mockups/d4/run-look/hud.html`.
- **Why:** the owner finds today's run screen dull, and the skill strip, swipe hint and top row look like parts of different games.
- **Goal:** six bright biomes and one HUD family. **Not in scope:** rules, costs, energy maths, controls, D-pad, overlays, board pieces, economy.

## Requirements
- **RUN-LOOK-R1 Backdrops.** Each biome shows its approved backdrop behind the board; biome 1 keeps `aqua-marsh.webp`. The pictures are shown as approved, not dimmed.
- **RUN-LOOK-R2 Loading.** All backdrops join the run bundle behind the PLAY gate: the five new files are about 80 KB together at 720 px wide. If one fails to load, today's flat biome colour is shown. GPU memory and the biome-change frame are measured on the Redmi 12; only if they are a problem are backdrops freed or loaded one by one.
- **RUN-LOOK-R3 Board.** Brighter floor per biome and a coloured frame per biome as in the mockup. Every colour pair must pass `boardContrast.test.ts` unchanged; where a mockup colour fails, the floor is adjusted, never the test.
- **RUN-LOOK-R4 HUD family.** Pause, level badge + mango bar, star + score, skill sockets, energy rail and energy badge share one recipe: thick dark teal outline, turquoise rim (gold for level and energy), teal glass, hard bottom lip, one highlight. **No leaves.** All drawn in code; no picture files for them.
- **RUN-LOOK-R5 Same behaviour.** Bar messages, level-up sequence, challenge star, score abbreviation, cost, timer and tap areas keep HUD-TOP-R2..R11 and HUD-SKILL-R2..R7. The energy fill rule does not change: each half fills from the centre to its own cost; with one skill the other half stays empty.
- **RUN-LOOK-R6 Skill icons.** New clock, scissors, shield and mango rain (scissors only, no snake tail). They replace the old files everywhere the icons appear (run, Loadout, Skills), so one skill has one picture.
- **RUN-LOOK-R7 Two states.** Not enough energy: teal-grey copy of the same art on a dark socket, muted plate. Enough: full colour on a lit disc with a soft glow. The copy is baked from the art by a script. Cost text and brightness differ too, so colour is never the only signal.
- **RUN-LOOK-R8 Motion.** Ready: one pop, then a slow breath. Cast: press and pop. Running: countdown ring; clock hands turn, mangoes fall, shield breathes. Tail snip: one white slash. Not enough energy: today's "nope" shake. Reduce Motion: no loops, states switch at once.
- **RUN-LOOK-R9 Swipe hint.** White hand 2 with a cyan trail and the text below it, no capsule. Same show / hide rules as HUD-TOP-R12.
- **RUN-LOOK-R10 Layout.** The skill row grows from 48 to 62 px. The board stays 340 px on 640 and 780 canvases, D-pad on or off (needs 162 px under the board; the mockup leaves 166 on 640).
- **RUN-LOOK-R11 Speed.** Static HUD parts are drawn once into textures and reused; only fills, ring and text redraw. The in-run frame rate on the Redmi 12 must not drop against the build before this work (same levels, PLAYTEST).

## Approaches
1. **Pictures for every HUD part** (first mockup round): richest look, but more files, and the owner rejected the top row. Rejected.
2. **Vector HUD baked into textures + pictures only for the four icons, hand and backdrops** (chosen, owner 2026-12-25): one recipe, sharp at every size, little to load.
3. **Vector HUD redrawn every frame:** simplest code, but shape drawing is already the top CPU cost on the Redmi 12 (PLAYTEST 2026-12-19). Rejected.

## Touched code (GitNexus impact, 2026-12-25)
`hud/SkillRow.ts` (24 dependants), `hud/HudTop.ts` (20), `hud/hudIcons.ts` `skillArtKey` (8), `hud/d3HudLayout.ts`, `hud/BottomGroup.ts` (hint), `render/biomePalette.ts`, `assets/bundles.ts`, the run backdrop, the Loadout / Skills icons, `uiTokens`. Reached flows: HudScene settings, RunHud tick, Boot. GitNexus rates the first two CRITICAL because every run passes through them: work in small steps, public methods unchanged.

## Order of work
1. Backdrops + loading. 2. Board floor and frame. 3. HUD recipe + top row. 4. Skill row, icons, two states, motion. 5. Swipe hint. 6. Redmi 12 check, docs (HUD spec, background guide, CODEMAP), masters to `assets/raw/`.

## Calls made by the lead (correct them if wrong)
- New icons also replace the old ones in Loadout and Skills (R6).
- All backdrops load at once, because they are small (R2).
