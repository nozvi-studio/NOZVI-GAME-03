# MEC-011 — Skins, coins, shop & Characters screen (P4a)

**Status:** Implemented (P4a; branch `feat/p4a-skins`); SKA S1 implemented (`feat/ska-s1-skin-data`) · **Source design:** `docs/superpowers/specs/2026-11-16-p4a-skins-design.md` · **Mockup:** `docs/design/mockups/d3/skins.html` section A (`png/CharactersA.png`).

## 1. Skin catalogue (P4a batch)

| Id | Name (`text.ts`) | Rarity | Price (`balance.skins`) | Body / head / outline / storm outline (`SKIN_BODY`) | Effects (`skinEffects`, from profile `fx`) |
|---|---|---|---|---|---|
| `snake` | Mango Snake | `default` (listed as `tier: common`, Common rules) | 0 (always owned) | `TOKENS.d3.snake` / `TOKENS.d3.outline.snake` / `TOKENS.d3.outlineStorm.snake` | none |
| `ginger` | Ginger Cat | `common` | 300 | `#F6A04D` / `#FFB866` / `#7A3E12` / `#FFE2BF` | none |
| `pup` | Pup | `common` | 300 | `#E9C48F` / `#F4D9AE` / `#6B4423` / `#FFF3DC` | none |
| `tuxedo` | Tuxedo Cat | `common` | 300 | `#4A5266` / `#59627A` / `#1B1F2A` / `#E8ECF5` | none |
| `capy` | Capybara | `rare` | 800 | `#C79A6B` / `#D6AB7C` / `#4A2E1B` / `#F1DCC0` | `eat: true`, `trail: true` |

## 2. Rules

| Rule | Text | Code / test |
|---|---|---|
| **MEC-011-R1** | A skin is an id, display name, one-line perk text, rarity (`default`, `common`, `rare`, `epic`), price, head drawn on the shared rig (ART-001 anchors, ART-003 steps), body colour and outline colour. Skins never change gameplay, hit boxes or head size (`ui.capy.headCellScale`, D3-R12). | `src/game/art/skins.ts` (`SKIN_IDS`, `SKIN_PALETTES`, `SKIN_BODY`), `tests/game/skins.test.ts` |
| **MEC-011-R2** | Each skin's profile (id, tier, rig, marking, fx, sfx, fidgets) lives in `config/balance.json` `skins.list` in shop order; prices per tier in `skins.prices` (`common` 300, `rare` 800, `epic` 2000), never per skin; names and perk lines live in the i18n catalogues. No number in code. | `src/core/skinProfiles.ts` (`parseSkinList`, `skinTierProblems`), `src/core/balance.ts` (`SPEC.skins`), `src/meta/skins.ts` (`skinRarity`, `skinPrice`, `skinIds`), `tests/core/skinProfiles.test.ts`, `tests/meta/skins.test.ts`, `tests/core/balance.test.ts` |
| **MEC-011-R3** | Each new head (`ginger`, `pup`, `tuxedo`) follows ART-003: fixed layers, shared eye and mouth variants, expression set A (`idle`, `idle_blink`, `eat_open`, `eat_chew`, `dead`) and the 12 shared capy expressions. Owner approves each head on `?debug=1&artPreview=1`. | `src/game/art/capyRig.ts` (`earsAndHead`, `petMuzzleAndNose`), `tests/game/skins.test.ts`, `tests/game/capyRig.test.ts` |
| **MEC-011-R4** | In the run, snake body and outline use the equipped skin's colours. Outline passes the board contrast rule (D3-R2) on all 6 biomes; each skin defines `outlineStorm` for the dark storm biome. | `src/game/render/biomePalette.ts` (`boardLook`), `src/game/art/skins.ts` (`SKIN_BODY`), `tests/game/biomePalette.test.ts`, `tests/game/boardContrast.test.ts` |
| **MEC-011-R5** | State: `coins` (integer >= 0), `ownedSkins` (always contains `snake`), `equippedSkin` (an owned id). Default state: 0 coins, `['snake']`, `'snake'`. | `src/meta/skins.ts` (`defaultSkinState`), `src/session/session.ts` (`skinsModel`), `tests/meta/skins.test.ts`, `tests/session/skins.test.ts` |
| **MEC-011-R6** | `buySkin(state, id, cfg)`: allowed only when `id` exists, is not owned and `coins >= price`. Subtracts price, adds skin and equips it in one step; otherwise state is unchanged with reason `owned` / `coins` / `unknown`. | `src/meta/skins.ts` (`buySkin`), `src/session/session.ts` (`buySkin`), `tests/meta/skins.test.ts`, `tests/session/skins.test.ts`, `tests/game/charactersScene.test.ts` |
| **MEC-011-R7** | `equipSkin(state, id)`: allowed only for an owned id. Equipping the already-equipped skin is a no-op. | `src/meta/skins.ts` (`equipSkin`), `src/session/session.ts` (`equipSkin`), `tests/meta/skins.test.ts`, `tests/session/skins.test.ts`, `tests/game/charactersScene.test.ts` |
| **MEC-011-R8** | No confirm dialog on buy: coins are earned only by play and there is no real money (GDD §9). | `src/game/scenes/CharactersScene.ts` (`act`), `tests/game/charactersScene.test.ts` |
| **MEC-011-R9** | The equipped skin is applied at boot and on buy/equip (`setActiveSkin`), and read when a run starts. Changing it never affects a run in progress (Characters is unreachable from a run). | `src/game/art/skins.ts` (`activeSkin`, `setActiveSkin`), `src/game/scenes/BootScene.ts`, `src/game/scenes/GameScene.ts`, `tests/game/boot.test.ts` |
| **MEC-011-R10** | `?debug=1` only: a `+{debugGrant}` control on Characters adds coins (`balance.skins.debugGrant`). Without `debug=1` no code path adds coins in P4a. | `src/meta/skins.ts` (`addCoins`), `src/session/session.ts` (`debugAddCoins`), `src/game/scenes/CharactersScene.ts`, `tests/meta/skins.test.ts`, `tests/session/skins.test.ts`, `tests/game/charactersScene.test.ts` |
| **MEC-011-R11** | Save version 4 adds `coins`, `ownedSkins`, `equippedSkin`. Migration 3 to 4 sets 0 coins, `['snake']`, `'snake'`. Existing newer-save guard and one-time backup rules stay. | `src/meta/save.ts` (`SAVE_VERSION = 4`, `MIGRATIONS[3]`), `tests/meta/save.test.ts` |
| **MEC-011-R12** | Load sanitises: unknown skin ids are dropped, `snake` is always owned (first, `skins.list` order), unowned `equippedSkin` falls back to `snake`, `coins` is clamped to integer >= 0. | `src/meta/skins.ts` (`sanitizeSkins`), `src/meta/save.ts` (`validated`), `tests/meta/skins.test.ts`, `tests/meta/save.test.ts` |
| **MEC-011-R13** | Every buy and equip persists to storage immediately. | `src/session/session.ts` (`buySkin`, `equipSkin`), `tests/session/skins.test.ts` |
| **MEC-011-R14** | Characters top row: Back, title, coin chip. Stage: previewed skin (head on short tube body in skin colour) on podium, name ribbon, rarity chip, perk line. Shelf panel: one row of round tokens + one disabled "Soon" token. One action button in the lower 45%. | `src/game/flow/charactersView.ts`, `src/game/flow/charactersLayout.ts`, `src/game/scenes/CharactersScene.ts`, `tests/game/charactersView.test.ts`, `tests/game/charactersLayout.test.ts` |
| **MEC-011-R15** | Tapping a token previews that skin on the stage without changing the save. On entry the equipped skin is previewed. | `src/game/flow/charactersView.ts`, `src/game/scenes/CharactersScene.ts` (`select`), `tests/game/charactersView.test.ts`, `tests/game/charactersScene.test.ts` |
| **MEC-011-R16** | Token states: equipped (check badge, "Equipped"), owned ("Owned"), locked (lock badge, price). Previewed token shows the selection ring (D3-R21) and lift. | `src/game/flow/charactersView.ts`, `src/game/scenes/CharactersScene.ts`, `tests/game/charactersView.test.ts` |
| **MEC-011-R17** | Action button by previewed state: equipped → "Equipped" (`off`); owned → "EQUIP" (`primary`); locked & affordable → "BUY {n}" (`primary`); locked & unaffordable → "Need {n} more" (`off`), tap plays denied shake + nope and changes nothing. | `src/game/flow/charactersView.ts`, `src/game/scenes/CharactersScene.ts` (`act`, `denied`), `tests/game/charactersView.test.ts`, `tests/game/charactersScene.test.ts` |
| **MEC-011-R18** | After a buy: coin chip updates, token switches to equipped, stage plays celebration (hero pop, tap burst, fanfare). Reduced motion: fade only. | `src/game/scenes/CharactersScene.ts` (`celebrate`), `tests/game/charactersScene.test.ts` |
| **MEC-011-R19** | Stage character idles (head bob/tilt tween when motion is on). Reduced motion: still pose. | `src/game/scenes/CharactersScene.ts` (`build`) |
| **MEC-011-R20** | Entry via Characters round icon button (`face` icon) on Home, left of Settings. Home hero tube and head use the equipped skin. Back returns to Home. | `src/game/scenes/HomeScene.ts`, `src/game/ui/menuLayout.ts` (`homeRects`), `src/game/ui/icons.ts` (`face`), `tests/game/menuLayout.test.ts`, `tests/game/icons.test.ts`, `tests/game/navGuard.test.ts`, `tests/game/charactersScene.test.ts` |
| **MEC-011-R21** | Shelf row fits 6 tokens (5 skins + Soon) at 360 mock px with tap targets >= 48 mock px. Scrolling for > 6 skins is out of scope for P4a. | `src/game/flow/charactersLayout.ts`, `tests/game/charactersLayout.test.ts`, `tests/game/uiMinHit.test.ts` |
| **MEC-011-R22** | Rare eat effect: `count` gold 4-point star sparks fly out from the mouth on `'ate'` and fade over `lifeMs`, on top of normal eat feedback. | `src/game/render/skinFxModel.ts` (`skinFxEat`), `src/game/render/skinFx.ts` (`drawSkinFx`), `src/game/scenes/GameScene.ts`, `tests/game/skinFxModel.test.ts` |
| **MEC-011-R23** | Rare trail: one leaf ellipse per `everyMs` behind the tail while moving (`flow.status === 'playing'`), capped at `max` live leaves (oldest dropped). | `src/game/render/skinFxModel.ts` (`skinFxTrail`), `src/game/render/skinFx.ts` (`drawSkinFx`), `src/game/scenes/GameScene.ts`, `tests/game/skinFxModel.test.ts` |
| **MEC-011-R24** | Both effects are cosmetic: drawn on `layers.skinFx` directly above `ground` and below `terrain` and `hazards` (never over a hazard or warning); off with Reduced motion; numbers in `balance.juice.skinFx`. | `src/game/render/skinFxModel.ts`, `src/game/scenes/GameScene.ts`, `tests/game/skinFxModel.test.ts` |
| **MEC-011-R25** | Effect flags derive from the profile `fx` (`skinEffects(id)`: `eat` / `trail` are true when `fx.eat` / `fx.trail` is set). Common and default skins have neither. | `src/game/art/skins.ts` (`skinEffects`), `tests/game/skins.test.ts`, `tests/game/skinFxModel.test.ts` |

## 2b. Skin data and tiers (SKA S1)

Source: `docs/superpowers/specs/2026-12-13-skin-anim-tiers-design.md` section 6.4. Plan: `docs/superpowers/plans/2026-12-13-ska-s1-skin-data.md`.

| Rule | Text | Code / test |
|---|---|---|
| **SKA-R15** | The skin list is data. No hardcoded skin-id union: `SKIN_IDS` / `SkinId`, `RIGGED_SKINS` / `RiggedSkinId` / `SKIN_RIG_REGISTRY` derive from `skins.list` (`rig: true` -> `public/rigs/<id>/<id>.*`); `SKIN_PALETTES`, `SKIN_BODY` and the effect flags are lookups keyed by string id (`skinPalette`, `skinBody`, `skinEffects`; unknown ids fall back to `snake`). Per skin: `{ id, tier, rig, marking, fx: { eat?, trail?, death?, eatPop?, unlock? }, tailTip?: { sizeCells, swayDeg, swayHz, flickDeg, flickMs, droopDeg, droopMs }, sfx: { eat?, death? }, fidgets: 0 \| 1 \| 2 }`; no price field (price comes from the tier). Head palettes and body colours stay in code tables keyed by id. `src/meta` keeps its own `SkinTier` (it imports only itself); a test keeps it equal to the core list. | `src/core/skinProfiles.ts` (`parseSkinList`), `src/core/balance.ts`, `src/meta/skins.ts` (`SkinTier`, `skinIds`), `src/game/art/skins.ts` (`SKIN_PROFILES`, `skinProfile`, `skinPalette`, `skinBody`, `skinEffects`), `src/game/art/snakeRigModel.ts` (`RIGGED_SKINS`, `rigEntryFor`, `SKIN_RIG_REGISTRY`), `tests/core/skinProfiles.test.ts`, `tests/meta/skins.test.ts`, `tests/game/skins.test.ts`, `tests/game/snakeRigModel.test.ts`, `tests/game/skinProfiles.test.ts` |
| **SKA-R16** | Tier rules (spec section 5 ladder), enforced by `parseBalance` (a bad profile stops boot) and tested on the real config: Common has no fx, tail tip, Epic marking, own sfx or fidgets; Rare has `fx.eat`, `fx.trail`, exactly 1 fidget, and no tail tip, Epic marking, own sfx, `fx.death`, `fx.eatPop` or `fx.unlock`; Epic has all five fx, `tailTip`, an Epic marking, both sfx and exactly 2 fidgets. Every rigged skin's JSON has the 6 base clips plus its fidgets (capy's `fidget_1` check is enabled in S3). | `src/core/skinProfiles.ts` (`skinTierProblems`, `TIER_FIDGETS`), `tests/core/skinProfiles.test.ts`, `tests/game/skinProfiles.test.ts` |
| **SKA-R17** | No state or clip is named `hurt` (it means the KO face in `heroStage`). | `src/game/art/snakeRigModel.ts` (`SNAKE_RIG_ANIMS`), `tests/game/skinProfiles.test.ts` |
| **SKA-R18** | `skins.prices.epic` = 2000. `marbleMachine.rarityWeights` and `duplicateCoins` stay `common` / `rare` only. The marble machine never awards an Epic skin, the debug force "Mystery: new skin" included. | `config/balance.json`, `src/meta/marbleMachine.ts` (`unownedOf`), `tests/core/skinProfiles.test.ts`, `tests/meta/marbleMachine.test.ts` |

## 3. Balance keys & tokens

- `config/balance.json`:
  - `skins`: `{ list: [ {id, tier, rig, marking, fx, sfx, fidgets, tailTip?} x5 ], prices: { common: 300, rare: 800, epic: 2000 }, debugGrant: 500 }`
  - `juice.skinFx`: `{ eat: { count: 6, lifeMs: 420, spreadCells: 0.9, sizeCells: 0.22 }, trail: { everyMs: 140, lifeMs: 700, max: 10, sizeCells: 0.2, driftCells: 0.25 } }`
- `src/game/uiTokens.ts`:
  - `TOKENS.d3.skinFx`: `{ spark: '#FFE36B', leaf: '#6FBF4A', leafEdge: '#2F7A2A' }`

## 4. Out of scope (P4b)

- Earning marbles after a run (MEC-009)
- Marble machine and wheel (MEC-010)
- Duplicate skin to coin conversion, pity counter, Epic skins in the marble machine (SKA-R18: shop-only), scrollable shelf for > 6 tokens
- Per-tier animation (fidgets, themed Rare FX, Epic tail tip / pattern / death burst / SFX, lazy rig loading) is designed in `docs/superpowers/specs/2026-12-13-skin-anim-tiers-design.md` (SKA-R1..R23); its rules move into this spec when implemented (S1: SKA-R15..R18 in section 2b).
