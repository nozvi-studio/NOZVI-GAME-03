# SKA port wave 1 - skin packages + lab skins into the game (SKA-W1)

**Status:** Approved direction (owner, 2026-12-20; technical design delegated to the lead: "cover it so nothing breaks, keep skins in one clean shared format"). **Amends:** [SKIN-ANIM-TIERS](2026-12-13-skin-anim-tiers-design.md) (SKA) sections 4, 5, 6.4, 6.5, 8.1, 8.2, 10. **Asset source:** `D:\Working\ASOL\NOZVI\rigby-animal-kit\animation-lab` (lab), handoff rules in its `RIG-HANDOFF.md`.

## 1. Goal

1. **One format per skin.** Today one skin is spread over six places: `skins.list` and `ui.snakeRig.skins` in `config/balance.json`, `SKIN_PALETTES` / `SKIN_BODY` in `src/game/art/skins.ts`, `SKIN_HALO` in `charactersScreen.ts`, and assets split between `public/rigs/<id>/` and `public/skins/<id>.webp`. After this change a skin is **one `skins.list` entry + one asset folder** (plus its translated name), validated by one parser, and a new lab skin is added with one command.
2. **Wave 1 content.** The 10 Common / Rare skins the owner approved in the lab on 2026-12-19, plus the new capy rig with `fidget_1`. Wave 2 (separate spec) brings koi, sprite and dragon with the Epic pipeline (tail tip, eat-pop, death burst, own SFX) once those assets exist.

Owner rulings (2026-12-20): two waves; fidget count is a tier minimum; capy's new rig ships now and is reviewed in the game; static fallback heads of new skins are rig renders (option A).

## 2. Wave-1 roster

| id | Tier | Marking | fx.eat | fx.trail | Fidgets in the rig |
|---|---|---|---|---|---|
| duck | Common | none | - | - | 0 |
| frog | Common | spots | - | - | 0 |
| panda | Common | patches (new) | - | - | 0 |
| fox | Common | none | - | - | 0 |
| pig | Common | none | - | - | 0 |
| hamster | Rare | spots | star4:#FF9BA8 | crumb:#E8B26A | 1 |
| mangocat | Rare | tabby | star4:#FFB347 | leaf:#5BAA3C | 1 |
| axolotl | Rare | spineDots | star4:#7FD6E8 | bubble:#7FD6E8 | 3 |
| otter | Rare | none | star4:#5EC8F2 | drop:#5EC8F2 | 1 |
| envcat | Rare | none | coin:#FFD84A | coin:#FFD84A | 1 |
| capy (update) | Rare | spineDots (kept) | star4 (kept) | leaf (kept) | 1 (new `fidget_1`) |

Shop order: the five existing skins, then the table order. Common markings are the lead's pick (the lab leaves them to the artist); each is one catalogue value, changeable at the visual review.

Out of scope: koi, sprite, dragon; tail tips; Epic eat-pop / death / unlock bursts; Epic markings; Epic SFX; dragon fire FX; slowing older rigs (owner 2026-12-20: today's rig speed stays); `pup_v2`; hazard, pickup and tile rigs (they stay in `public/rigs/`).

## 3. Requirements

### 3.1 Skin package format
- **SKA-W1-R1 Catalogue.** `config/balance.json` `skins.list` is the single source for per-skin data: one entry per skin, in shop order. Entry fields:
  - `id`, `tier`, `marking`, `fx`, `sfx`, `fidgets`, `tailTip?` - the SKA profile, unchanged meaning (amended by R8, R10);
  - `rig`: `null` (no rig) or `{ "clips": { idleMs, eatMs, deadMs, pokeMs, celebrateMs, deniedMs, fidget1Ms?, fidget2Ms?, fidget3Ms? }, "eatProp"?: { partial eat-prop overrides } }` (replaces the boolean `rig` and `ui.snakeRig.skins`);
  - `head`: `{ "kind": "svg", "palette": { ...SkinPalette } }` for the five existing skins, or `{ "kind": "stills" }` for skins whose static head comes from rig renders (R13);
  - `body`: the jelly body art (`body, bodyB, head, belly, tip, pattern, stripe, outline, outlineStorm, wagFreq, wagAmpFrac, tipBelly`);
  - `halo`: the Characters stage halo (a `var(--d4-*)` token reference).
  Prices stay in `skins.prices`. `ui.snakeRig` keeps only the shared rig tuning (`designHeight`, `metaHeadFrac`, `metaFeetFrac`, `deathDimColor`, `deathDimAlpha`, default `eatProp`); the default skin `snake` has a full entry like every other skin (its clip times move out of the top level of `ui.snakeRig`). The list stays in `balance.json` (not a separate file) because `parseBalance` already owns it and is called from 4 runtime sites and ~90 test sites; a second file would need plumbing through all of them.
- **SKA-W1-R2 One parser.** The pure skin parser in `src/core/skinProfiles.ts` (no Phaser, no DOM) validates every entry and fails with the entry path (`skins.list[3].body.pattern ...`): unknown or missing fields, id pattern, unique ids, tier rules (SKA-R16 as amended by R8), colour format `#RRGGBB`, positive integer clip times, eat-prop window against the skin's `eatMs` (today's check), fidget times present for exactly `fidgets` clips, `head.kind: "svg"` requires a full palette. Every consumer reads skins through the parsed list; `ui.snakeRig.skins` and the literal code tables `SKIN_PALETTES`, `SKIN_BODY`, `SKIN_HALO` are removed (read-only records derived from the list may stay exported for existing callers) and their lookups (`skinProfile`, `skinPalette`, `skinBody`, `skinHalo`, `resolveSkinRigConfig`, the rig registry) keep their names and signatures but read the entry. Lookups keep today's fallback to the default skin for unknown ids.
- **SKA-W1-R3 Asset folder.** Every file of a skin lives in `public/skins/<id>/`: `<id>.json`, `<id>.atlas`, `<id>.png` (rig, lab names kept), `portrait.webp` (today's `public/skins/<id>.webp`), and for `head.kind: "stills"` `still-idle.webp`, `still-eat.webp`, `still-dead.webp`. Wave 2 adds `tail.png` and the Epic sounds to the same folder. The five existing skins move there (`public/rigs/{snake,ginger,tuxedo,pup,capy}/` and `public/skins/<id>.webp` are removed); one helper builds every skin asset URL.
- **SKA-W1-R4 Names.** `skin.<id>.name` and `skin.<id>.perk` stay in the 10 locale files (translation source). A test fails when a catalogue id lacks either key in any locale. Vietnamese is written for owner review; the other 9 are AI-provisional (I18N-R11) and listed in `docs/i18n/README.md`.
- **SKA-W1-R5 Package check.** One test walks the catalogue and checks each skin package on disk: the folder exists; the rig files exist when `rig` is set; the rig JSON contains the 6 base clips plus `fidget_1..fidget_<fidgets>`, no clip named `hurt` (SKA-R17), and every configured clip time equals the JSON clip length (rounded ms, the lab is the source); the atlas is one 1024x1024 page; `portrait.webp` exists; the stills exist for `head.kind: "stills"`; no folder in `public/skins/` lacks a catalogue entry.
- **SKA-W1-R6 Import command.** `npm run skins:import -- <id> [--from <lab path>]` (Node script in `tools/skins/`, default lab path `../rigby-animal-kit/animation-lab`): copies the lab rig files, the head portrait and the three stills into `public/skins/<id>/` without changing them, prints their sha256, and prints a catalogue entry skeleton with the clip times read from the rig JSON; it never edits the catalogue or the locales itself. With `--check` it only compares hashes (the in-game counterpart of the lab's `rig_sync_status.py`).
- **SKA-W1-R7 Save compatibility.** Saved skin ids (owned, equipped, marble pity) are unchanged; no save version bump. A save that names an id missing from the catalogue keeps today's repair to the default skin.

### 3.2 Fidget rule (amends SKA-R1, SKA-R7, SKA-R16, section 5)
- **SKA-W1-R8** The tier sets a minimum, not an exact count: Common exactly 0, Rare at least 1, Epic at least 2; at most 3 for every tier.
- **SKA-W1-R9** Clip `fidget_3` joins `fidget_1` / `fidget_2` (same priority, menu only, same rest-pose rule). With 2 or more fidgets the next one is random among the available ones and never repeats the last one; with 1 it is always that one.

### 3.3 Themed FX (SKA-R19, wave-1 subset)
- **SKA-W1-R10** A `fx` slot is `"<shape>"` or `"<shape>:#RRGGBB"`. Without a colour the shape keeps today's token colours (capy is unchanged). Count, life, size and drift still come from `balance.juice.skinFx.eat` / `.trail`. The parser accepts the full SKA-R19 shape set (`star4, leaf, crumb, bubble, drop, ring, glowDot, coin, spark, bat, petal`); unknown shapes and malformed colours fail the parse. Shapes not drawn yet (Epic, wave 2) draw as `star4`.
- **SKA-W1-R11** Add the shapes `crumb`, `bubble`, `drop`, `coin` next to `star4` (today's spark) and `leaf`, each at most 3 fill commands per particle, in the slot colour. `eat` bursts at the mouth and `trail` drops behind the tail as today; Reduce Motion and the non-WebGL count scale behave as today.

### 3.4 Markings
- **SKA-W1-R12** New simple marking `patches` (panda): one dark rounded blob on alternate beads in the `body.pattern` colour, at most one fill per marked bead, in the existing marking pass.

### 3.5 Static fallback (option A)
- **SKA-W1-R13** For `head.kind: "stills"` every static-head path (board head and meta hero under Reduce Motion or without WebGL, body poses on Results / Characters) uses the stills. Expression map: `eat_open`, `eat_chew`, `win`, `happy` -> `still-eat`; `dead`, `hurt` -> `still-dead`; every other expression -> `still-idle`. `head.kind: "svg"` skins keep their SVG heads.
- **SKA-W1-R14** A missing still falls back to `still-idle`, then to `portrait.webp`, without a console error (SKA-R16 runtime rule). The stills are lab renders (`render_sheet.py --still` / per-skin `stills/build_stills.py`, RIG-PLAYBOOK S10), 512 px, transparent; code never draws them.

### 3.6 Characters shelf
- **SKA-W1-R15** The 3x2 grid becomes a horizontal pager: 6 tiles per page, arrows on both sides, swipe left / right, page dots under the grid, no vertical scroll. The "Coming soon" tile stays last (15 skins + soon = 3 pages). The screen opens on the page that holds the equipped skin. Arrows, swipe and dots are covered by happy-dom interaction tests before the owner sees it.

### 3.7 Ginger rig replacement
- **SKA-W1-R16** (owner 2026-12-20) The lab rig `ginger_v2` replaces the `ginger` rig under the id `ginger` (saves and the shop keep `ginger`). Its three files are imported renamed to `ginger.json|.atlas|.png` with the atlas page line rewritten to `ginger.png` (the only edit; the import command does it with `--as ginger`). Clip times come from its JSON; the SVG head (`head.kind: "svg"`) and the portrait stay as they are.

## 4. Safety net (nothing breaks)
- The refactor (R1-R3, R7) lands first with **no visible change**: the five existing skins render, sell, equip and win from the marble machine exactly as before; the current skin tests are kept and re-pointed, not deleted.
- Every asset path in code goes through the one helper (R3); a test greps `src/` for the old `rigs/<skin>` and `/skins/<id>.webp` patterns.
- Rig loading (SKA-R11..R14 LRU loader), Reduce Motion x WebGL matrix and the memory gate are re-run after the move.
- The marble machine never awards an Epic (SKA-R18 test stays).
- Lab side: `rig_sync_status.py` and `RIG-HANDOFF.md` in the lab still point at `public/rigs/<id>/`; they are updated to `public/skins/<id>/` in the lab repo (the owner decides when that is committed). Until then `npm run skins:import -- <id> --check` is the hash check.

## 5. Acceptance
- All wave-1 skins can be previewed, bought (Common 300, Rare 800) and equipped; the marble machine can award the Rare ones; none awards an Epic.
- In a run each new skin shows its rig head, body colours and marking, and (Rare) its themed eat and trail FX.
- Capy plays `fidget_1` on the meta hero; axolotl plays its three fidgets without immediate repeats.
- Adding a skin = `skins:import` + one catalogue entry + 10 locale lines; the package check (R5) catches anything missing.
- `npm test` + `npm run typecheck` green; no console errors; independent visual review on real frames (360x640, 360x780) of the shelf pages and each new skin in a run before the owner sees it; Redmi 12 check of the Characters pager and a run with a Rare wave-1 skin (frame rate not worse than capy at the same level).

## 6. Delivery
Two task branches from `version/v0.5`, merged in order: (1) `refactor/skin-packages` - R1-R7 with the five existing skins, no visible change; (2) `feat/ska-wave1` - R8-R15 and the 10 new skins + capy. Each: plan -> worker implementation with TDD -> lead verification -> review -> merge; visual review and owner review on (2).

## Amendments at Part B start (2026-12-21, lead)
- **SKA-W1-R15 (Characters pager) is superseded** by the owner-approved two-row carousel tray (META3-R28..R31 in `docs/superpowers/specs/2026-12-20-meta-r3-design.md`): the tray scrolls sideways and already holds 15+ skins, so no pager is built (plan Task B5 dropped).
- **Stills source (R13 / plan Task B6):** the lab already ships the rig-render head stills as `animation-lab/public/rigs/<id>/<id>-head-{idle,eat,dead}.webp` (512 px RGBA, owner-approved lab commit `2e8f196`); no new render job runs. `tools/skins/import.mjs` reads them from there (falling back to `qa/ska/rigs/<id>/stills/{idle,eat,dead}.webp`) and writes `still-{idle,eat,dead}.webp` as before.
- **Meta hero static path:** every DOM hero uses portrait mode, so the meta static image stays `portrait.webp` (unchanged); the stills are used by the Phaser board head (`capyHead.ts`) when the live rig is not drawn.
