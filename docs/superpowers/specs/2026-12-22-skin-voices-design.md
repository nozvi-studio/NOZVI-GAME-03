# Skin voices and reveal sounds (SKV-R1..R15)

**Status:** Design approved by the owner in chat 2026-12-22; spec accepted and pilot sounds approved except frog, 2026-12-22. **Milestone:** v0.5. **Branch:** `feat/skin-voices` (from `feat/ska-wave1`). Amended during the build to use the `audio.cueSamples` slots that META3-R52 added (R4, R9, R10, R12).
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
- **SKV-R4 Getting a skin.** In the shared reveal (buy and egg), `skinGet` plays at the colour burst and the new skin's voice plays once, `voiceDelayMs` later, so the call lands after the body of the sting, over its fading tail. The sting has one file per tier (`skinGet:common`, `:rare`, `:epic`; owner files). This sets the timing of the second META3-R52 slot. It is always the skin just won, never the equipped one.
- **SKV-R5 Leaving early.** A tap that only skips the burst keeps the voice at `voiceDelayMs` after the sting. If the player continues past the reveal before the voice has started, it plays at once. If the screen is disposed (navigation), the pending voice is cancelled.
- **SKV-R6 Silent cases.** No voice for a duplicate, selecting / swiping / paging skins, equipping, `denied`, fidgets, automatic `poke` clips, or anything in a run.

### Playback
- **SKV-R7 One at a time.** A new voice stops the current one with the existing `voiceStealFadeMs` fade; voices never stack. Voices use the SFX bus and slider, and do not duck the music. `skinGet` ducks it, like `marbleSkin` does today.
- **SKV-R8 Reduce Motion / no WebGL.** Voices still play (same rule as SKA-R9: SFX unchanged).

### Egg taps
- **SKV-R13 Click, then crack.** Each of the three egg taps plays the default UI click followed 30 ms later by one eggshell crack: the same take and pitch every time, louder on each tap (about 6, then 5 dB). It replaces the rising synth tings of MM-R58. Baked as `egg-tap-1..3.wav` (`eggTap1..3` in `audio.cueSamples`). Owner approved by ear 2026-12-22. The white-hot beat before the BOOM stays silent: the pause is the suspense.
- **SKV-R14 BOOM.** One round cartoon pop at the BOOM of both reveals (egg and bought skin), with no bell in it: the bright part belongs to `skinGet`, 250 ms later. File `egg-boom.wav` (`eggBoom`), peak -2 dBFS. Take chosen by the owner 2026-12-22.
- **SKV-R15 Shake of a bought skin.** One soft thump repeated on eight swings of the silhouette's shake (META3-R46), closer and louder each time, same pitch, then about 100 ms of silence before the BOOM. One 1.3 s file, `skin-shake.wav` (`skinShake`), started with the shake and faded out at once when the build-up ends early (skip, hidden tab, leaving the screen). None with Reduce Motion, which has no build-up. The hits are baked: rebuild the file if `ui.skinReveal.buildUpMs`, `shakeStartHz` or `shakeEndHz` change. Owner picked version A 2026-12-22.

### Data and loading
- **SKV-R9 Data-only files.** The file is `public/audio/sfx/voice-<id>.wav`, declared as `audio.cueSamples["skinVoice:<id>"]` in `config/balance.json`. A skin without an entry is valid, so voices can arrive one by one with no code change.
- **SKV-R10 Loading.** Voices load with the other SFX after the first gesture. At 30-94 KB each (12 voices: about 636 KB), 15 voices stay at about 0.8 MB; lazy loading is not worth a second loading path.
- **SKV-R11 Fallback.** Voice undeclared, still loading or failed: a tap plays `uiTap`; the reveal stays silent in that slot. No console error, no retry loop.
- **SKV-R12 Tuning.** `voiceDelayMs` lives in balance with the other reveal timings; 900 ms (`ui.skinReveal.voiceDelayMs`), when all three stings have dropped about 18 dB or more below their peak. It is also about when the revealed skin starts its fidget.

## 4. Design
| Unit | Change |
|---|---|
| `src/game/audio/engine.ts`, `synth.ts` | `play(name, variant?, fallback?)`: fallback when a toneless cue has no decoded file; a new `skinVoice` stops the current one |
| `homeScreen.ts`, `charactersScreen.ts` | Hero tap: `play('skinVoice', id, 'uiTap')`; locked: `uiTap` |
| `skinReveal.ts` and its two callers | Voice on an early leave; the tier as the `skinGet` variant |
| `engine.ts`, `synth.ts`, `skinReveal.ts`, `charactersScreen.ts` | SKV-R15 `stop(name)`; `onShake(on)` from the reveal |
| `config/balance.json`, `src/core/balance.ts` | `audio.cueSamples` entries, `skinGet:<tier>` keys, `voiceDelayMs` |
| `tools/audio/prepSfx.py` | Raw take -> trimmed, faded, levelled mono WAV |

The rig state machine does not change, and `skins.list[].sfx` stays reserved for the Epic `eat` / `death` sounds.

## 5. Tests (requirement ID in each name)
- Config: every declared cue file exists and names a real skin; every tier has a sting.
- Engine: undeclared or still loading plays the fallback and leaves no empty voice; a second voice stops the first.
- Screens: owned tap plays the voice and not `uiTap`; locked tap plays `uiTap`; selecting and equipping play no voice.
- Reveal: `skinGet` then one voice after the delay, for the won skin; early continue plays it at once; dispose cancels; a duplicate is silent; Reduce Motion still plays both.

**Known limit (accepted for now):** if the app goes to the background within `voiceDelayMs` of the sting, that first call is lost; a tap on the skin still plays it.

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
