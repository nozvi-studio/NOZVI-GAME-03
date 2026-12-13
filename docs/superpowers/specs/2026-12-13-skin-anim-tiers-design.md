# Skin animation tiers - state machine per rarity (SKA)

Status: Approved direction (owner 2026-12-13). Spec for owner review before the implementation plan.
Inputs: [`docs/design/skins-research.md`](../../design/skins-research.md) (14 approved concepts, Epic decisions in section 0), [MEC-011](../../specs/mechanics/MEC-011-skins.md), [ART-004](../../specs/art/ART-004-pup-animation-brief.md) (6-clip rig contract), `src/game/art/snakeRigModel.ts` (current state machine).
Process: lead proposal, then two rounds of independent critique by Claude Sonnet and Gemini Neon (agy). Both returned "accept with changes" in round 2. The decision record is in `docs/DECISIONS.md` (2026-12-13, skin animation tiers).

## 1. Goal and principle

Every rarity tier must feel worth its price (Common 300 / Rare 800 / Epic 2000 coins) without changing gameplay (MEC-011-R1).

**Put the value where the player looks.** In a run the head is 24-40 px and always moving, so the player reads the body, tail, trail, eat pop and death. Extra head clips cannot be seen there. In menus the head is large, so head clips pay off there: Home hero, Characters preview (where the player decides to buy), the Marble reveal and the death hero.

## 2. Affected code (GitNexus, 2026-12-13)

| Area | Symbols / files |
|---|---|
| Rig state machine (pure) | `SNAKE_RIG_ANIMS`, `playSnakeRig`, `stepSnakeRig`, `evalEatProps`, `shouldUseSkinRig` in `src/game/art/snakeRigModel.ts` |
| Rig runtime + loading | `SnakeRig.preload` / `isLoaded` in `src/game/art/snakeRig.ts` (preloads every rig today) |
| Skin data | `SKIN_IDS`, `SKIN_EFFECTS` in `src/game/art/skins.ts`; `skins` in `config/balance.json` |
| Skin FX | `src/game/render/skinFxModel.ts`, `src/game/render/skinFx.ts` (MEC-011-R22..R25) |
| Menu callers | `src/game/dom/heroStage.ts` (`HeroReaction`, where `hurt` = KO face), `homeScreen.ts`, `charactersScreen.ts`, `marbleScreen.ts` |
| In-run callers | `GameScene` (`eat` on `ate`, `dead` on `died`), `HudScene.showDeathHero` |

## 3. Tier ladder

| Layer | Common | Rare | Epic |
|---|---|---|---|
| 6 base clips (`idle, eat, dead, poke, celebrate, denied`) | Required. Simple motion (2-4 keys per clip). Authored from 2-3 templates (round head / pointy ear / snout-bill); each skin exports its own skeleton JSON + atlas | Required, own personality | Required, polished. A signature flourish is part of `idle` (Aqua Koi ripple, Firefly Sprite pulse, Lunar Dragonlet smoke puff) |
| Menu fidgets (menus only) | none | 1 | 2 |
| Head states in a run | `idle`, `eat`, `dead` | same | same |
| In-run FX (code-drawn, from skin data) | none | Eat sparks + trail themed per skin (seed crumbs, bubbles, water drops, leaves...) | Rare FX + an Epic eat-pop variant + a custom death burst (pooled, at most 16 particles) |
| Tail | plain | plain | One tail-tip sprite on the last segment, moved by code: sine sway while moving, ~150 ms flick on `ate`, droop tween on `died` |
| Body | single colour | single colour | Pre-baked pattern texture |
| Sound | shared | shared | Own eat + death SFX |
| Buy / unlock moment | shared | shared | Own burst that reuses the death-burst particles |

**Cut, for every tier:** in-run head reaction states `alert`, `hurt`, `levelUp`, `skill`, and the menu `bored` state. `alert` on `hazardIncoming` would warn Epic owners of hazards early, which breaks MEC-011-R1. The other three cannot be read at in-run head size.

Clip budget for the 14 new skins: 14 x 6 = 84 base clips + 6 Rare fidgets + 6 Epic fidgets = 96 clips. The 5 existing skins keep their rigs. Their fidgets come later, by tier.

## 4. Requirements

### State machine (pure, extends `snakeRigModel.ts`)
- **SKA-R1** The state machine is the same for every skin. Tier only changes the data it reads: which fidgets exist, FX ids, tail tip, pattern and SFX. A missing optional layer is skipped. All 6 base clips are mandatory for every rigged skin.
- **SKA-R2** Context flag `menu | run | reveal`, set by the caller. `run` never starts fidgets. `menu` and `reveal` never receive in-run events. `reveal` ignores `poke` and `denied`.
- **SKA-R3** Priority, high to low: `dead` > `celebrate` (one-shot) > `eat` > `poke` / `denied` > fidget > resting state. A looping `celebrate` used as `restingAnim` (SKA-R6) ranks as the resting state. A request at or above the current priority interrupts the current clip. A lower-priority request that arrives during a higher one-shot is dropped, never queued.
- **SKA-R4** `dead` is sticky. Only `reset()` leaves it, called on a new run, a skin swap or a scene exit.
- **SKA-R5** Re-entering the same clip restarts it at t = 0. This applies to `eat` (the eat prop stays in sync with the newest mango; today's behaviour) and to `celebrate`. Clip lengths are unchanged.
- **SKA-R6** Resting state: `restingAnim` is `idle` by default and looping `celebrate` on the Results new-best screen. One-shots return to `restingAnim`. `poke` may interrupt a looping `celebrate`; it then returns to `restingAnim`.
- **SKA-R7** Fidgets play only when the context is `menu` and `restingAnim` is `idle`. One starts after N full idle loops (N in balance). With 2 or more fidgets, the same one never plays twice in a row. Any request cancels a fidget with an ~80 ms blend back to idle.
- **SKA-R8** The Rare double celebrate on the Marble reveal is a sequence of two non-looping `celebrate` plays in the reveal controller, under context `reveal`. It is not a new state.

### Fallbacks
- **SKA-R9** Reduce Motion: static head with the existing code tweens, all skin FX particles off (as MEC-011-R24 says today), tail tip static (no sway, flick or droop). Body pattern and SFX keep working.
- **SKA-R10** Non-WebGL without Reduce Motion: static head. Cheap code motion is allowed (tail-tip tweens, FX at reduced counts). This is a performance fallback, not an accessibility one.

### Loading (Redmi 12 memory)
- **SKA-R11** Rigs load lazily. The equipped skin is pinned and never evicted, plus at most 2 other rigs in an LRU. Eviction removes both the Rigby cache entry and the backing Phaser texture.
- **SKA-R12** Characters loads only the focused skin, after ~150 ms with no further taps. Stale load callbacks are ignored. The static head shows until the rig is ready.
- **SKA-R13** Marble: the won skin is known when the shot is committed. Its rig starts loading during the flight replay. If the rig is not ready when the reveal begins, the reveal uses the static head. The head never swaps mid-reveal.

### Data and validation
- **SKA-R14** Per-skin `SkinAnimProfile` in the data-driven skin list (the planned prerequisite that removes the hardcoded id union): `{ tier, template, fidgets[], fx: { eat?, trail?, death?, eatPop?, unlock? }, tailTip?: { sprite, swayAmp, swayHz, flickMs, droopMs }, bodyPattern?, sfx: { eat?, death? } }`. Numbers live in `config/balance.json`.
- **SKA-R15** Validation tests per tier: Epic requires `tailTip`, `bodyPattern`, `fx.death` and both SFX. Rare requires themed `fx.eat` and `fx.trail`. Common has no FX, tail tip, pattern or own SFX. A missing texture key falls back to base behaviour without a crash.
- **SKA-R16** Naming: no state is called `hurt`. `HeroReaction 'hurt'` keeps meaning the KO face in `heroStage.ts`.

## 5. Testing
- Unit tests (Vitest, pure model): priority and drop rules, sticky dead and reset, t = 0 re-entry, `restingAnim` return, fidget gating and no-repeat (1 vs 2+ fidgets), reveal context ignoring poke/denied, profile validation per tier, LRU pinning and eviction order.
- UI interaction tests (happy-dom): Characters rapid taps load only the last focused skin; Marble reveal of an unloaded skin shows the static head and does not swap.
- Redmi 12 device gate before the first Epic ships: GPU memory with 3 atlases loaded, Epic tail tip + pattern + death burst frame time in a run.

## 6. Delivery order (for the plan)
1. Data-driven skin list + `SkinAnimProfile` + validation (prerequisite already in STATUS).
2. State machine extension (SKA-R1..R8) + lazy loading (SKA-R11..R13). Existing 5 skins only.
3. Batch 1 (7 skins: Common + 2 Rare) with templates and themed Rare FX.
4. Epic pipeline (tail tip, pattern, death burst, SFX, fidgets) with batch 2.

## 7. Rejected options
- Separate state machine per tier: 3 code paths and drift between them.
- Same 6 clips with no tier layers: Epic would move exactly like Common, against the owner's Epic decision.
- In-run reaction states (`alert`, `hurt`, `levelUp`, `skill`): `alert` is unfair, and none of them can be read at head size.
- Baked body tint gradient for Rare: the owner decided Rare keeps a single-colour body.
- Eat clip capped at 220 ms: it would force a redo of the 5 existing rigs and their mango-pull sync (eat clips are 740-1300 ms today).
- A constant head shimmer for Epic in a run: costs CPU and adds visual noise; the eat-pop variant gives the in-run accent instead.
- One shared runtime skeleton for all Common skins: bill, snout and ear shapes need different jaw and ear pivots.
