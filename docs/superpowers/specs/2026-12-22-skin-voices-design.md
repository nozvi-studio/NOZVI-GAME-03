# Skin voices (SKV-R1..R12)

**Status:** Design approved by the owner in chat 2026-12-22; written spec for owner review. **Milestone:** v0.5. **Branch:** `docs/skin-voices` (spec); the build starts after `feat/ska-wave1` settles, because both touch the Characters screen, the reveal and `config/balance.json`.
**Prompts:** [skin voice prompts](../../sound/sound-effects/skins/README.md). **Builds on:** [SKA](2026-12-13-skin-anim-tiers-design.md), [audio v1](2026-12-13-audio-v1-design.md), [meta r3](2026-12-20-meta-r3-design.md) META3-R41 (one shared reveal) and META3-R52 (sound slots).

## 1. Goal
Every skin has one short signature call. The player hears it for the first time when they get the skin, then again whenever they tap the animal in a menu. One file per skin (15 today), not one per state.

## 2. As-is (checked 2026-12-22)
- One pure state machine drives every rig (`src/game/art/snakeRigMachine.ts`): `dead` > `celebrate` > `eat` > `poke` / `denied` > fidget > `idle`; lower requests are dropped, never queued.
- `skins.list[].sfx` accepts `eat` and `death`, is empty for all 15 skins and has no playback code. The tier rules allow own sounds for Epic only.
- A hero tap plays the shared `uiTap` and requests `poke` in two places: Home (`homeScreen.ts`) and Characters (`charactersScreen.ts`).
- `poke` also starts without a tap (a Marble coin prize), and no rig runs with Reduce Motion or without WebGL. The clip is therefore not a reliable sound trigger.

## 3. Rules

### When a voice plays
- **SKV-R1 One voice per skin, every tier.** Common, Rare and Epic skins may each declare one voice. The Epic-only `eat` / `death` sounds (SKA-R23) are unchanged and out of scope here.
- **SKV-R2 Tap.** Tapping the hero on Home, or an owned skin's hero on Characters, plays that skin's voice instead of `uiTap`. The trigger is the tap, not the `poke` clip.
- **SKV-R3 Locked skins stay secret.** Tapping a locked silhouette plays `uiTap` only. The first call is part of the reward.
- **SKV-R4 Getting a skin.** In the shared reveal (buy and egg), `skinGet` plays at the colour burst and the new skin's voice plays once, `voiceDelayMs` later, so the two never overlap. This sets the timing of the second META3-R52 slot. It is always the skin just won, never the equipped one.
- **SKV-R5 Leaving early.** If the player continues past the reveal before the voice has started, it plays at once. If the screen is disposed (navigation), the pending voice is cancelled.
- **SKV-R6 Silent cases.** No voice for a duplicate, selecting / swiping / paging skins, equipping, `denied`, fidgets, automatic `poke` clips, or anything in a run.

### Playback
- **SKV-R7 One at a time.** A new voice stops the current one with the existing `voiceStealFadeMs` fade; voices never stack. Voices use the SFX bus and slider, and do not duck the music. `skinGet` ducks it, like `marbleSkin` does today.
- **SKV-R8 Reduce Motion / no WebGL.** Voices still play (same rule as SKA-R9: SFX unchanged).

### Data and loading
- **SKV-R9 Package file.** The file is `public/skins/<id>/voice.wav`, declared as `sfx.voice: "voice.wav"` in the skin's `skins.list` entry and resolved through `skinAssets.ts`. The slot is optional for every tier, so the code can ship before the sounds.
- **SKV-R10 Lazy load.** Only the equipped skin, the focused owned skin on Characters (same debounce as its rig) and the skin just won are fetched. Decoded voices stay cached for the session.
- **SKV-R11 Fallback.** Voice undeclared, still loading or failed: a tap plays `uiTap`; the reveal stays silent in that slot. No console error, no retry loop.
- **SKV-R12 Tuning.** `voiceDelayMs` lives in balance with the other reveal timings; default 700 ms (the current `marbleSkin` fanfare lasts 0.68 s). Retune it when the final `skinGet` file exists.

## 4. Design
| Unit | Change |
|---|---|
| `src/core/skinProfiles.ts` | Add `voice` to `SKIN_SFX_SLOTS`; the tier rules forbid only `eat` / `death` for Common and Rare, and Epic still needs only those two |
| `src/game/audio/engine.ts`, `synth.ts` | `loadVoice(id)` and `playVoice(id): boolean`; `false` means "not ready", and the caller picks the fallback. Reuses the buffer cache, voice stealing and unlock logic. `skinGet` joins `SfxName` with a synth fallback |
| `homeScreen.ts`, `charactersScreen.ts` | Hero tap: `playVoice(id) || play('uiTap')`; load on mount / focus |
| Shared reveal (`marbleReveal.ts`) and its two callers | Schedule the voice (SKV-R4, R5); load it when the skin is known |
| `config/balance.json` | `sfx.voice` per skin as files arrive; `voiceDelayMs` |

The rig state machine does not change. Flow: tap -> screen -> `playVoice(id)` -> engine -> SFX bus.

## 5. Tests (requirement ID in each name)
- Profiles: every tier accepts `voice`; Common / Rare still reject `eat` / `death`; a declared voice file exists in the package.
- Engine: not ready returns `false`; a second voice stops the first; a failed fetch is tried once; SFX volume 0 and a hidden page stay silent.
- Screens: owned tap plays the voice and not `uiTap`; locked tap plays `uiTap`; selecting and equipping play no voice.
- Reveal: `skinGet` then one voice after the delay, for the won skin; early continue plays it at once; dispose cancels; a duplicate is silent; Reduce Motion still plays both.

## 6. Acceptance
Owner listens on the device over `Glowing Marsh Menu`: each animal is recognisable with eyes closed, ten quick taps are not tiring, and the sting and the call are clearly separate.

## 7. Delivery
1. Pilot files: duck, frog, capy, plus `skinGet`. The owner approves the style.
2. Code with the pilot files.
3. The other 12 voices, data only.

## 8. Rejected
- One sound per state and skin (about 90 files): cost, and noise in a run.
- Own eat sounds in a run: the head is 24-40 px and the cue repeats constantly, so it would blur the shared pickup signal.
- Voice bound to the `poke` clip: fires without a tap and is lost without a rig.
- Voice on selection: browsing 15 skins becomes noise.
