# SKA port wave 1 - lab skins into the game (SKA-W1)

**Status:** Approved direction (owner, 2026-12-20). **Amends:** [SKIN-ANIM-TIERS](2026-12-13-skin-anim-tiers-design.md) (SKA) sections 4, 5, 6.4, 6.5, 8.1, 8.2, 10. **Source of the assets:** `D:\Working\ASOL\NOZVI\rigby-animal-kit\animation-lab` (lab), handoff rules in its `RIG-HANDOFF.md`.

## 1. Goal

The lab finished 13 skin rigs (owner approved all 13 on 2026-12-19). Wave 1 brings the 10 Common and Rare skins into the shop, plus the new capy rig with `fidget_1`. Wave 2 (separate spec) brings the 3 Epic skins with the Epic pipeline (tail tip, eat-pop, death burst, own SFX) once the tails and WAVs exist.

Owner rulings (2026-12-20): two waves; relax the fidget rule (below); ship the new capy rig now and review `fidget_1` in the game; static fallback heads come from renders of the rig (option A).

## 2. Scope

| id | Tier | Marking | fx.eat | fx.trail | Fidgets in the rig |
|---|---|---|---|---|---|
| duck | Common | none | - | - | 0 |
| frog | Common | spots | - | - | 0 |
| panda | Common | patches (new) | - | - | 0 |
| fox | Common | none | - | - | 0 |
| pig | Common | none | - | - | 0 |
| hamster | Rare | spots | star4 #FF9BA8 | crumb #E8B26A | 1 |
| mangocat | Rare | tabby | star4 #FFB347 | leaf #5BAA3C | 1 |
| axolotl | Rare | spineDots | star4 #7FD6E8 | bubble #7FD6E8 | 3 |
| otter | Rare | none | star4 #5EC8F2 | drop #5EC8F2 | 1 |
| envcat | Rare | none | coin #FFD84A | coin #FFD84A | 1 |
| capy (update) | Rare | spineDots (kept) | star4 (kept) | leaf (kept) | 1 (new `fidget_1`) |

The Common markings are the lead's pick (the lab leaves them to the artist); the owner can change them at the visual review, it is one config value each.

Out of scope (wave 2 or later): koi, sprite, dragon; tail tips; Epic eat-pop, death burst, unlock burst, Epic markings, Epic SFX; dragon fire FX; slowing down older rigs (owner has not decided). `ginger_v2`, `pup_v2`, the hazard and tile rigs are not part of SKA-W1.

## 3. Requirements

### 3.1 Assets
- **SKA-W1-R1** For each wave-1 id, copy the lab files unchanged: `public/rigs/<id>/<id>.json|.atlas|.png` and the head portrait `public/skins/<id>.webp`. Capy's three rig files are replaced by the lab version. The copy is checked with the lab tool `python -I tools/rig_sync_status.py` (all wave-1 ids report `SYNCED`).
- **SKA-W1-R2** Static fallback stills (option A, owner 2026-12-20): for each new id, three 512 px transparent PNG or WebP renders of the rig - `idle` at t = 0, `eat` at the widest mouth, `dead` at its last frame - produced in the lab (`render_sheet.py --still` / the per-skin `stills/build_stills.py`, RIG-PLAYBOOK S10) and shipped as `public/skins/<id>/still-idle|still-eat|still-dead.<ext>`. Stills are lab output; code never draws them.

### 3.2 Data
- **SKA-W1-R3** `config/balance.json` `skins.list` gets one profile per new id with the values of section 2. Price comes from the tier as today.
- **SKA-W1-R4** FX value format (amends SKA-R19): a `fx` slot is `"<shape>"` or `"<shape>:#RRGGBB"`. Without a colour the shape keeps today's token colours (capy stays exactly as it is). Count, life, size and drift still come from `balance.juice.skinFx.eat` / `.trail`. The parser rejects an unknown shape or a malformed colour with the profile path in the message.
- **SKA-W1-R5** Head palette (`SKIN_PALETTES`) and body art (`SKIN_BODY`) entries for every new id, from skins-research section 4 (fill / shade / outline / accent): body = fill, belly from the lighter tone of the concept (fox white belly, otter cream belly, hamster cream), outline = the concept outline, `pattern` = shade or accent so the marking reads on the body. Exact hex values are settled at the visual review; a test asserts every listed id has both entries.
- **SKA-W1-R6** Clip timings: `ui.snakeRig.skins.<id>` per new id with `idleMs, eatMs, deadMs, pokeMs, celebrateMs, deniedMs` and `fidget<n>Ms` for each fidget, equal to the clip lengths in the rig JSON (rounded to ms), and the eat-prop offsets from the lab study (Copy JSON). A test reads each rig JSON and checks the configured durations match the clips.
- **SKA-W1-R7** Names: `skin.<id>.name` and `skin.<id>.perk` in all 10 locales. Vietnamese is written for owner review; the other 9 are AI-provisional, as in I18N-R11, and listed in `docs/i18n/README.md`.

### 3.3 Fidget rule (amends SKA-R1, SKA-R7, SKA-R16, section 5)
- **SKA-W1-R8** The tier sets a minimum, not an exact count: Common 0, Rare at least 1, Epic at least 2; every tier at most 3. `fidgets` accepts 0..3. Common stays exactly 0.
- **SKA-W1-R9** Clip `fidget_3` joins `fidget_1` / `fidget_2` (same priority, menu only, same rest-pose rule). With 2 or more fidgets the next one is picked at random among the available ones and never repeats the last one; with 1 it is always that one.
- **SKA-W1-R10** The rig-clip validation (SKA-R16) now covers capy: its JSON must contain `fidget_1`.

### 3.4 Themed FX (SKA-R19, wave-1 subset)
- **SKA-W1-R11** Add the shapes `crumb`, `bubble`, `drop`, `coin` to the existing `star4` (today's `spark`) and `leaf`, each at most 3 fill commands per particle, coloured by the slot colour (R4). `eat` slots emit the burst at the mouth, `trail` slots drop behind the tail, both as today. Reduce Motion and the non-WebGL count scale behave as today.

### 3.5 Markings
- **SKA-W1-R12** New simple marking `patches` (panda): one dark rounded blob on alternate beads, colour `pattern`, at most one fill per marked bead, drawn in the existing marking pass. `SIMPLE_MARKINGS` gains `patches`.

### 3.6 Static fallback (option A)
- **SKA-W1-R13** A skin that has stills (R2) and no SVG head layers uses the stills on every static-head path: the board head and the meta hero under Reduce Motion or without WebGL, and the Results / Characters body poses. Expression mapping: `eat_open`, `eat_chew`, `win`, `happy` -> `still-eat`; `dead`, `hurt` -> `still-dead`; every other expression -> `still-idle`. The five existing skins keep their SVG heads.
- **SKA-W1-R14** A missing still falls back to `still-idle`, then to the head portrait `public/skins/<id>.webp`, without a console error (SKA-R16 runtime rule).

### 3.7 Characters shelf
- **SKA-W1-R15** The 3x2 grid becomes a horizontal pager: 6 tiles per page, arrows on both sides, swipe left / right, page dots under the grid; no vertical scroll. The "Coming soon" tile stays as the last tile. With 15 skins + the soon tile there are 3 pages. Opening the screen shows the page that holds the equipped skin. Arrow, swipe and dot taps are covered by interaction tests (happy-dom) before the owner sees it.

## 4. Acceptance
- All wave-1 skins can be previewed, bought (Common 300, Rare 800) and equipped; the marble machine can award the Rare ones as today; none awards an Epic.
- In a run each new skin shows its rig head, its body colours and marking, and (Rare) its themed eat and trail FX.
- Capy plays `fidget_1` on the meta hero; axolotl plays its three fidgets without immediate repeats.
- Tests + typecheck green; no console errors; independent visual review on real game frames (360x640 and 360x780) of the shelf pages and of each new skin in a run, before the owner sees it.
- Device check on the Redmi 12: Characters page swipes and a run with a Rare wave-1 skin, frame rate not worse than capy at the same level.

## 5. Delivery
One task branch from `version/v0.5`: plan -> worker implementation with TDD -> lead verification -> visual review -> owner review -> merge. After the merge, update the lab's `RIG-HANDOFF.md` sections 2, 3 and 5 (lab repo, owner decides when to commit it).
