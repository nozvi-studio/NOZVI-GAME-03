# Skin animation tiers - state machine per rarity (SKA)

Status: Approved direction (owner 2026-12-13). v2: rewritten as an implementation handoff for an external team after an outsider review.
**Amended 2026-12-20 by [SKA-W1](2026-12-20-ska-port-wave1-design.md):** delivery is now two waves (wave 1 = the 10 Common / Rare lab skins + capy `fidget_1`, wave 2 = koi, sprite, dragon with the Epic pipeline); pumpkin is dropped; envcat ships in wave 1 without a seasonal window; the fidget count is a tier minimum (Common 0, Rare >= 1, Epic >= 2, max 3, new clip `fidget_3`); fx slots may carry a colour (`"<shape>:#RRGGBB"`); static fallback heads of new skins are rig renders, not SVG layers. Where they differ, SKA-W1 wins.

**Amended 2026-12-22 by [SKV](2026-12-22-skin-voices-design.md):** every tier may have one menu voice (`audio.cueSamples`); own `eat` / `death` sounds stay Epic-only.

Process: lead proposal, two rounds of independent critique (Claude Sonnet + Gemini Neon via agy, both "accept with changes"), then an outsider-implementer review. Decision record: `docs/DECISIONS.md` (2026-12-13, skin animation tiers).

## 0. Handoff - read first

**Read before coding (in order):** `AGENTS.md` (repo rules: branching, TDD, no magic numbers, requirement IDs in test names, docs updated in the same change), this spec, [ART-004](../../specs/art/ART-004-pup-animation-brief.md) (rig art contract, the template for every per-skin art brief), [MEC-011](../../specs/mechanics/MEC-011-skins.md) (skin rules), [`docs/design/skins-research.md`](../../design/skins-research.md) section 4 (the 14 approved concepts with palettes).
**Commands:** `npm install`, `npm run dev -- --port 5182 --strictPort` (never port 5173), `npm test`, `npm run typecheck`.
**Where this spec and older docs differ on skin animation, this spec wins.** MEC-011 receives the final rules when each slice is implemented.

## 1. Goal and principle

Every rarity tier must feel worth its price (Common 300 / Rare 800 / Epic 2000 coins) without changing gameplay (MEC-011-R1).

**Put the value where the player looks.** In a run the head is 24-40 px and always moving, so the player reads the body, tail, trail, eat pop and death. Extra head clips cannot be seen there. In menus the head is large (Home, Characters = the purchase decision, Loadout, Marble reveal, death card), so head clips pay off there.

## 2. Glossary

| Term | Meaning | Code home |
|---|---|---|
| Rigby2D | Vendored runtime that plays Spine 4.2 JSON skeletons in Phaser | `src/game/vendor/rigby2d/rigby2d-phaser-0.5.1.mjs`, wrapper `src/game/art/snakeRig.ts` (`SnakeRig`) |
| Rig | One skin's head skeleton: `public/rigs/<id>/<id>.json` + `.atlas` + `.png` | `SKIN_RIG_REGISTRY` in `src/game/art/snakeRigModel.ts` |
| Clip | A named animation inside a rig. Base clips: `idle, eat, dead, poke, celebrate, denied` | `SNAKE_RIG_ANIMS` |
| State machine | Pure (no Phaser) model that decides which clip plays and its time; `SnakeRig` applies it with an external clock and `mix = 0` | `playSnakeRig`, `stepSnakeRig` |
| Fidget | Short one-shot menu clip (`fidget_1`, `fidget_2`) that plays now and then while the hero rests in a menu | new |
| Context | Where a rig instance is used: `menu`, `run` or `reveal`. Set by the code that owns the rig instance | new |
| Template | Authoring base for new Common/Rare rigs (bone layout + pivots), see section 8.1. Not a runtime object | art |
| Marking | Procedural body decoration drawn per body bead every frame (`none`, `tabby`, `spots`, `spineDots` today) | `SKIN_BODY[*].marking`, `drawSnake` in `src/game/render/snake.ts` |
| Skin FX | Code-drawn particles on `layers.skinFx`: eat sparks and trail today | `src/game/render/skinFxModel.ts`, `skinFx.ts` |
| Tail tip | Epic-only sprite attached to the last body bead | new |

## 3. As-is system (verified 2026-12-13)

- **Menus use two layers at once.** `heroStage` (`src/game/dom/heroStage.ts`) is a DOM SVG/WebP hero with CSS reactions (`HeroReaction = 'poke' | 'celebrate' | 'denied' | 'hurt'`, where `hurt` shows the KO face). On WebGL with Reduce Motion off, `MetaBgScene` (`src/game/scenes/MetaBgScene.ts`) draws the skin's Rigby2D rig over the DOM slot. Screens call both: `hero.react(kind)` and `bridge.metaHero?.play(kind)` (Home, Characters, Loadout via `setSlot`; Marble via `marbleScreen.ts:219-221`).
- **In a run** `GameScene` plays `eat` on `ate` and `dead` on `died`. **Death card**: `HudScene.showDeathHero` creates its own overlay rig and plays `dead` (`HudScene.ts:166-176`).
- **Looping `celebrate` has no caller today.** The Results screen B has no mascot. (ART-004's "loops on Results new-best" note is out of date.)
- **Loading:** `SnakeRig.preload` (`snakeRig.ts:68-77`) loads every rig in `RIGGED_SKINS`; it is called from `MetaBgScene.preload` and `GameScene`. `MetaBgScene.initSnakeHeroOverlay` then creates one overlay rig per loaded skin. Each atlas is 1024x1024 (~4 MB GPU).
- **Body:** every skin's body is drawn with Graphics per bead every frame. Common skins already have markings (ginger `tabby`, pup `spots`) and a per-skin tail-tip colour and wag (`SKIN_BODY` in `src/game/art/skins.ts:73-97`). "Single-colour body" in older docs means "simple marking, no Epic pattern".
- **Skin FX:** only `capy` (Rare) has FX: gold 4-point star sparks on eat + leaf trail, both code-drawn (`SKIN_EFFECTS`, `balance.juice.skinFx`). Off with Reduce Motion (MEC-011-R24).
- **Skin data:** `SKIN_IDS` is a hardcoded union of 5 ids; `config/balance.json` `skins` has `rare: ["capy"]` and prices for common/rare only. `marbleMachine.rarityWeights` / `duplicateCoins` have common/rare only.
- **SFX:** sample SFX are WAV files in `public/audio/sfx/`, named in the `SfxName` union (`src/game/audio/synth.ts`), mixed per the audio v1 spec (`docs/superpowers/specs/2026-12-13-audio-v1-design.md`).

## 4. Roster and tiers

Epic skins are **shop-only** in this scope: the marble machine odds stay unchanged (skins-research section 1 recommendation, approved in section 0).

| id | Tier | Batch | Rig source | Marking | Rare/Epic FX (eat / trail / death) | Fidgets |
|---|---|---|---|---|---|---|
| snake | default (Common rules) | existing | existing rig | none | - | 0 |
| ginger, tuxedo, pup | Common | existing | existing rigs | tabby / none / spots | - | 0 |
| capy | Rare | existing | existing rig | spineDots | star4 gold / leaf (today's FX) | 1 (new, batch 1) |
| duck, frog, panda, fox, pig | Common | 1 | template (8.1) | per concept, from the marking set | - | 0 |
| hamster | Rare | 1 | template: round | spots | star4 #FF9BA8 / crumb #E8B26A | 1 |
| mangocat | Rare | 1 | template: cat (from ginger) | tabby | star4 #FFB347 / leaf #5BAA3C | 1 |
| axolotl | Rare | 2 | template: round | spineDots | star4 #7FD6E8 / bubble #7FD6E8 | 1 |
| otter | Rare | 2 | template: round | none | star4 #5EC8F2 / drop #5EC8F2 | 1 |
| koi (Aqua Koi) | Epic | 2 | bespoke | Epic `koiPatches` | star4 #FF7A3D / ring #FFFFFF / petals #E5384B | 2 |
| sprite (Firefly Sprite) | Epic | 2 | bespoke | Epic `glowDots` | star4 #FFF27A / glowDot #FFF27A / fireflies #FFF27A | 2 |
| dragon (Lunar Dragonlet) | Epic | 3 | bespoke | Epic `goldScales` | star4 #FFD84A / star4 #FFC93C / firework #FFD84A | 2 |
| envcat | Rare (seasonal) | 3 | template: cat (from ginger) | none | coin #FFD84A / coin #FFD84A | 1 |
| pumpkin | Rare (seasonal) | 3 | template: pup | tabby | spark #9BE35A / bat #6B3FA0 | 1 |

Palettes for heads and bodies: skins-research section 4 table. Marking per new Common skin: the artist picks from the marking set in section 8.4.

## 5. Tier ladder

| Layer | Common | Rare | Epic |
|---|---|---|---|
| 6 base clips | Required, simple (2-4 keys per clip) | Required, own personality | Required, polished; signature flourish inside `idle` (koi ripple, sprite pulse, dragon smoke puff) |
| Fidgets (menus only) | 0 | exactly 1 | exactly 2 |
| Head clips in a run | `idle`, `eat`, `dead` | same | same |
| In-run FX | none | themed eat sparks + themed trail | Rare FX + Epic eat-pop + custom death burst |
| Body | simple marking | simple marking | Epic marking (richer, section 8.4) |
| Tail | plain bead tip (existing) | same | + tail-tip sprite |
| Sound | shared | shared | own eat + death SFX |
| Buy moment (Characters BUY) | existing confetti + `celebrate` | same | + Epic unlock burst (death-burst shape, at the hero) |

**Cut for every tier:** in-run head reaction states (`alert`, `hurt`, `levelUp`, `skill`) and the menu `bored` state. `alert` on `hazardIncoming` would warn Epic owners early (breaks MEC-011-R1); the others cannot be read at head size.

## 6. Requirements

### 6.1 State machine (pure, extend `src/game/art/snakeRigModel.ts`)
- **SKA-R1** One state machine for every skin; tier only changes the profile data it reads. All 6 base clips are mandatory for every rigged skin. Fidget clips are `fidget_1` (Rare, Epic) and `fidget_2` (Epic), in the same skeleton JSON.
- **SKA-R2** Every rig instance has a context: `MetaBgScene` hero = `menu`, `GameScene` head = `run`, `HudScene` death rig = `menu` (no fidgets: see R7), Marble reveal celebrate = `reveal` (set by `marbleScreen` around the reveal sequence, back to `menu` after). Default `menu`. `run` never starts fidgets. `reveal` ignores `poke` and `denied`.
- **SKA-R3** Priority, high to low: `dead` > `celebrate` > `eat` > `poke` / `denied` > fidget > `idle`. A request with priority >= the current clip's interrupts it immediately (`mix = 0`, like today). A lower-priority request during a higher one-shot is dropped, never queued. `dead` interrupts everything, including `celebrate`.
- **SKA-R4** `dead` is sticky: it holds its last frame; only `reset()` leaves it (new run, skin swap, scene exit, death card closed).
- **SKA-R5** A request for the clip that is already playing restarts it at t = 0 (today's behaviour for `eat`, keeps the mango prop in sync). Clip lengths are unchanged.
- **SKA-R6** Every one-shot returns to `idle`. Looping `celebrate` stays supported in code but has no caller; this spec adds none.
- **SKA-R7** Fidgets: only in context `menu`, only in the `MetaBgScene` hero (not the death rig), only while `idle` plays. After a random whole number of full idle loops in `[balance.skinAnim.fidget.minIdleLoops, maxIdleLoops]`, play one fidget, then reset the counter. With 2 fidgets, never the same one twice in a row; with 1, always that one. Any other request interrupts a fidget (cut, `mix = 0`, as for every clip today; this is why ART-004 requires every clip to key every slot at t = 0).
- **SKA-R8** The Rare double celebrate on the Marble reveal stays a sequence in `marbleReveal.ts` (two one-shot `celebrate` calls `celebrateGapMs` apart, under context `reveal`); per R5 the second call restarts the clip.

### 6.2 Fallbacks
- **SKA-R9** Reduce Motion (always wins, also on non-WebGL): static head + existing code tweens; all skin FX off (MEC-011-R24); tail tip shown static (no sway, flick or droop); Epic marking shown static (no animated alpha, like `spineDots` today); SFX unchanged; no Epic unlock burst.
- **SKA-R10** Non-WebGL, Reduce Motion off: static head; tail-tip tweens on; FX particle counts multiplied by `balance.skinAnim.fx.nonWebglCountScale`.

### 6.3 Loading (Redmi 12 GPU memory)
- **SKA-R11** Rigs load on demand. Resident set = the equipped skin (pinned, never evicted) + at most `balance.skinAnim.load.lruExtra` (= 2) others. Eviction destroys the `MetaBgScene` overlay rig for that skin, removes the Rigby2D cache entry (`scene.cache.custom` key from `SKIN_RIG_REGISTRY`) and removes the Phaser texture of the atlas page.
- **SKA-R12** Boot loads the equipped rig only. `GameScene` uses the equipped rig; if it is not loaded yet, the static head is used for that run (`shouldUseSkinRig` already checks `rigLoaded`). Equipping a skin re-pins it; the old pin becomes a normal LRU entry.
- **SKA-R12b** A new rig loader module (pure LRU model + thin Phaser adapter, one instance shared by `MetaBgScene` and `GameScene`) owns loading and eviction and emits `rigReady(id)`. `MetaBgScene` stops creating all overlay rigs in `initSnakeHeroOverlay`; it creates the overlay rig for a skin on `rigReady(id)` (or at once if already loaded) and destroys it on eviction. If the hero slot shows that skin when `rigReady` fires, `MetaBgScene.setHeroSlot` swaps the static head for the rig, starting at `idle` t = 0.
- **SKA-R13** Characters loads only the focused skin, after `balance.skinAnim.load.previewDebounceMs` with no further taps; `rigReady` for a skin that is no longer focused only fills the LRU, it never changes the slot. The static head shows until the rig is ready (R12b swaps it in).
- **SKA-R14** Marble: the won skin is known when the shot is committed (outcome-first `rollShot`). Start loading its rig then. If it is not ready when the reveal begins, the reveal uses the static head for the whole reveal (no swap mid-reveal).

### 6.4 Data and validation
- **SKA-R15** The skin list becomes data. Remove every hardcoded skin-id union: `SKIN_IDS` / `SkinId` (`src/game/art/skins.ts`), `RIGGED_SKINS` / `RiggedSkinId` / `SKIN_RIG_REGISTRY` (`src/game/art/snakeRigModel.ts`, the registry is derived from the list: `rig: true` -> `public/rigs/<id>/<id>.*`), and the per-skin records `SKIN_PALETTES`, `SKIN_BODY`, `SKIN_EFFECTS`, which become lookups keyed by string id and validated against the list. Per skin in `config/balance.json` `skins.list`: `{ id, tier, rig, marking, fx: { eat?, trail?, death?, eatPop?, unlock? }, tailTip?: { sizeCells, swayDeg, swayHz, flickDeg, flickMs, droopDeg, droopMs }, sfx: { eat?, death? }, fidgets: 0 | 1 | 2 }`. Price comes from the tier (`skins.prices`, single source); the list has no price field. Names and perk lines stay in `src/game/text.ts` / i18n. Head palettes and body colours stay in code tables keyed by id (art data, not tuning).
- **SKA-R16** Validation tests per tier, run on the real config: Common has no FX, tail tip, Epic marking, own SFX or fidgets; Rare has `fx.eat`, `fx.trail` and exactly 1 fidget; Epic has `fx.eat`, `fx.trail`, `fx.death`, `fx.eatPop`, `fx.unlock`, `tailTip`, an Epic marking, both SFX and exactly 2 fidgets; every rigged skin's JSON contains the 6 base clips plus its fidgets (test reads the JSON; for capy the fidget check is enabled in S3). A missing optional asset at runtime falls back to base behaviour without a crash or console error.
- **SKA-R17** No state or clip is named `hurt` (it means the KO face in `heroStage`). A test asserts the clip list.
- **SKA-R18** Economy keys: add `epic` to `skins.prices` (2000, GDD 8.3). Do not add `epic` to `marbleMachine.rarityWeights` or `duplicateCoins` (Epic odds and duplicate value are owner decisions for a later scope). The marble roll must never return an Epic skin (test).

### 6.5 FX, tail tip, marking, sound
- **SKA-R19** Themed FX are code-drawn on `layers.skinFx` (Graphics, like today) from a shape set, each at most 3 fill commands: `star4` (today's spark), `leaf` (today's leaf), `crumb` (small rounded square), `bubble` (circle outline + highlight dot), `drop` (circle + triangle top), `ring` (circle outline growing), `glowDot` (2 concentric circles, outer at low alpha), `coin` (circle + darker inner circle), `spark` (2 crossed thin rounded rects), `bat` (body ellipse + 2 wing triangles), `petal` (rotated ellipse). Section 4 names map: `petals` = `petal`, `fireflies` = `glowDot`, `firework` = `spark`. Each FX id = `{ shape, colour, count, lifeMs, sizeCells, spreadCells | driftCells }`, defaults in `balance.juice.skinFx` (today's `eat` / `trail` numbers are the defaults). Capy's existing FX become `star4` gold + `leaf`.
- **SKA-R20** Epic eat-pop: on `ate`, a two-tone ring (skin accent + white) scales from 0.4 to 1.2 head radius over `eatPop.ms` at the mouth, in addition to the sparks. Epic death burst: on `died`, `death.count` particles (cap `balance.skinAnim.fx.maxBurst` = 16) of the skin's death shape from the head; pooled, no allocation per frame. Unlock burst: same shape at the Characters hero after BUY.
- **SKA-R21** Tail tip (Epic): one sprite drawn on the snake layer above the last bead, below the head. Pivot at the attach end; it points from the second-last bead to the last bead (authored pointing up, -Y, the head heading convention of ANIM-SNAKE-R6). Size = `tailTip.sizeCells` x cell. Motion: sine sway `swayDeg` at `swayHz` while moving, flick (+`flickDeg`, back over `flickMs`) on `ate`, droop (-`droopDeg` over `droopMs`, then hold) on `died`. Hidden when the snake has fewer than 2 body beads.
- **SKA-R22** Epic markings (`koiPatches`, `glowDots`, `goldScales`) extend `SkinMarking` and are drawn in the existing marking pass of `drawSnake`: at most 2 extra fill commands per marked bead, on alternate beads at most. This revises the earlier lead note "patterns from pre-baked textures": per-bead texture stamps cannot interleave with the bead draw order (overlapping beads would show stamps on top), and the procedural path is how Common markings already work. The device gate (section 9) decides; if it fails, reduce to one fill per marked bead.
- **SKA-R23** Epic SFX: `skin<Id>Eat`, `skin<Id>Death` added to `SfxName`, WAV in `public/audio/sfx/`, same format and loudness as the existing samples; eat <= 400 ms, death <= 1500 ms. They replace the shared `eat` / `die` sound for that skin only; ducking and volume follow audio v1.

## 7. Config: new `balance.skinAnim` block (defaults)

| Key | Default | Used by |
|---|---|---|
| `fidget.minIdleLoops` / `maxIdleLoops` | 2 / 4 | R7 |
| `load.lruExtra` | 2 | R11 |
| `load.previewDebounceMs` | 150 | R13 |
| `fx.maxBurst` | 16 | R20 |
| `fx.nonWebglCountScale` | 0.5 | R10 |
| `eatPop.ms` | 220 | R20 |
| per-skin `tailTip` in `skins.list` `{ sizeCells, swayDeg, swayHz, flickDeg, flickMs, droopDeg, droopMs }` | `{ 0.6, 8, 1.2, 18, 150, 35, 300 }` | R21 |
| existing `marbleReveal` `celebrateGapMs` (unchanged) | as today | R8 |

Per-skin FX ids and clip durations go in `skins.list` and `ui.snakeRig.skins.<id>` (existing pattern). No number in code (AGENTS.md section 6).

## 8. Asset delivery contract

### 8.1 Rigs (every rigged skin)
- Follow ART-004 exactly: Spine 4.2.0 JSON, single 1024x1024 atlas page (`filter:Linear,Linear`), files `public/rigs/<id>/<id>.json|.atlas|.png`, the 6 base clip names verbatim, every clip keys every mutable slot at t = 0, eat-prop landmarks per ART-004 section 4, ART-001 anchors.
- Write one short brief per skin from the ART-004 template (personality, clip breakdown, durations).
- Templates for new Common/Rare rigs (authoring bases; import the existing JSON into Spine 4.2): **cat** = ginger rig (mangocat, envcat, fox), **pup** = pup rig (pumpkin), **round** = capy rig (panda, hamster, axolotl, otter, frog), **snout-bill** = new, made once (duck, pig). A concept that does not fit a template gets a bespoke rig, counted as Rare effort. Epic rigs are bespoke.
- Common clips: 2-4 keys per clip; Rare/Epic: free. Durations within ART-004's reference ranges; `idle` loop 2.0-4.5 s (fidget cadence counts idle loops, R7).
- Per-skin delivery checklist: `<id>.json` (6 base clips + fidgets per tier), `<id>.atlas`, `<id>.png` (1024x1024), eat-prop landmark values for `ui.snakeRig.skins.<id>`, clip durations, the static head SVG layers for the fallback path (`headLayersSvg` in `src/game/art/capyRig.ts`), and for Epic `<id>-tail.png` + 2 WAV.
- Who authors: rigs, fidgets (including capy `fidget_1` in S3), tail PNGs and audio are art/audio deliverables; code never draws or keys them.

### 8.2 Fidgets
- `fidget_1` / `fidget_2`, one-shot, 1.0-2.5 s, start and end on the `idle` rest pose, key every slot at t = 0. Examples: hamster cheek stuff, otter whisker wash, koi fin flutter, sprite antenna spark.

### 8.3 Tail tip (Epic)
- Single PNG `public/rigs/<id>/<id>-tail.png` (not an atlas page; ~64 KB GPU), 128x128, transparent, pointing up, attach point at bottom centre, same outline weight as the head (ART-001). Koi = fan fin, Sprite = glowing bulb, Dragon = pointed tip with gold tufts.

### 8.4 Markings
- Common/Rare set: `none, tabby, spots, spineDots` + new simple ones if a concept needs it (one fill per marked bead), e.g. `patches` for panda. Epic: `koiPatches`, `glowDots`, `goldScales` (R22). Colours from the skin's `SKIN_BODY` `pattern` / `stripe`.

### 8.5 Particles
- All code-drawn (R19), no sprite deliverable.

### 8.6 Audio (Epic)
- 2 WAV per Epic skin (R23). Prompts in the style of `docs/sound/sound-effects/README.md`: koi water plop / bell, sprite chime / descending twinkle, dragon drum tap / gong.

## 9. Acceptance

**Tests** (Vitest; requirement ID in each test name, e.g. `SKA-R3 dead interrupts celebrate`):

| Area | Requirement IDs | Where |
|---|---|---|
| Priority, drop, sticky dead, restart, return to idle | R3-R6 | `tests/game/snakeRigModel.test.ts` |
| Context gating, fidget cadence and no-repeat | R2, R7, R8 | `tests/game/snakeRigModel.test.ts` |
| Fallback matrix (Reduce Motion x WebGL) | R9, R10 | new `tests/game/skinAnimFallback.test.ts` |
| LRU pin, eviction order, texture removal, stale callbacks | R11-R14 | new `tests/game/skinRigLoader.test.ts` |
| Profile validation on real config + rig JSON clip lists | R15-R18 | new `tests/game/skinProfiles.test.ts` |
| FX shapes, caps, pooling; tail-tip pose; markings command count | R19-R22 | `tests/game/skinFxModel.test.ts`, new `tests/game/tailTipModel.test.ts` |
| UI interaction (happy-dom): Characters rapid taps load only the last focus; Marble reveal of an unloaded skin keeps the static head | R13, R14 | `tests/game/dom/` |

**Device gate** (Redmi 12, method as in `docs/PLAYTEST.md` entry "2026-12-03 Lab rigs slice 1 device gate": production build over `adb reverse`, in-page bot, frame deltas from `requestAnimationFrame`, 60 s): with an Epic skin vs the same level with `snake`, p95 frame time <= +10 %; menus with 3 rigs resident: no long task > 100 ms on a preview switch; skin rig textures resident <= 3 atlas pages (~12 MB) after browsing all skins in Characters (check `game.textures` keys). Teams without the device run the same scenario in headless Chrome with 6x CPU throttle as a proxy and say so; the lead runs the real gate before merge.

**Definition of done per slice:** tests above pass, `npm test` + `npm run typecheck` pass, game starts with no console errors, MEC-011 updated with the implemented SKA rules, `docs/CODEMAP.md` updated for new modules, CHANGELOG line, independent visual review of real frames (Home, Characters, run, death card) before the owner sees it.

## 10. Delivery order

| Slice | Content | Done when |
|---|---|---|
| S1 | Data-driven skin list and rig registry, profiles, validation, economy keys (R15-R18) | Existing 5 skins run from data; tests green; no visible change. Capy's profile says `fidgets: 1` but validation of rig clips for existing skins is skipped until S3 delivers capy `fidget_1` |
| S2 | State machine extension (R1-R8), fallbacks (R9-R10), rig loader (R11-R14) | Existing skins behave as today; fidget code covered by tests with a fake clip list; memory gate passes |
| S3 | Themed FX shapes (R19) + batch 1 (duck, frog, panda, fox, pig, hamster, mangocat) + capy `fidget_1` | 5 + 7 = 12 skins in the shop; visual review passed |
| S4 | Epic pipeline (R20-R23) + batch 2 (axolotl, otter, koi, sprite) | 16 skins; device gate passes with koi and sprite |
| S5 | Batch 3 (dragon, envcat, pumpkin) | 19 skins; owner approves the seasonal timing (parking-lot item) |

## 11. Out of scope
Epic skins in the marble machine; Epic gold-egg art; in-run head reaction states; changes to `heroStage` CSS reactions; new skins beyond the 14; scrollable Characters shelf changes (MEC-011 out of scope list) unless needed to show 19 skins, in which case it is a separate task.

## 12. Rejected options
- Separate state machine per tier: 3 code paths and drift.
- Same 6 clips with no tier layers: Epic would move like Common, against the owner's Epic decision.
- In-run reaction states: `alert` is unfair; none can be read at head size.
- Rare body gradient: owner keeps Rare to a simple body.
- Eat clip capped at 220 ms: forces a redo of 5 rigs and their mango-pull sync (eat clips are 740-1300 ms).
- Constant head shimmer for Epic in a run: CPU and noise; the eat-pop gives the accent.
- One shared runtime skeleton for all Common skins: different jaw/ear pivots.
- Per-bead pattern texture stamps for Epic: draw-order artefacts on overlapping beads (R22).
- 80 ms blend when a fidget is cut: `SnakeRig` drives clips with an external clock and `mix = 0`; every clip already keys every slot at t = 0, so a cut matches every other interrupt.
- `restingAnim` / looping celebrate on Results: no mascot on Results B.
