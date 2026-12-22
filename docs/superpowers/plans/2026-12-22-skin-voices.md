# Skin voices implementation plan (SKV-R1..R12)

**Spec:** `docs/superpowers/specs/2026-12-22-skin-voices-design.md`. **Branch:** `feat/skin-voices` (from `feat/ska-wave1`, which holds the shared reveal and its META3-R52 sound slots). **Approach:** use `audio.cueSamples` from META3-R52; no second loading system.

## Blast radius (GitNexus 2026-12-22, index at 4232906)
- `getAudioEngine`: 12 direct callers, 13 flows, rated CRITICAL because every scene plays sound. `createSynth`: 2 direct callers. The change is additive (optional third argument of `play`), so existing calls behave as before; `engine.test.ts` guards them.
- `skinReveal.leave`: the reveal of both the egg and a buy; guarded by `marbleReveal.test.ts`.

## Tasks
- [x] **V1 Engine.** `play(name, variant?, fallback?)`: a cue with no tones and no decoded file plays `fallback` or nothing (today it leaks an empty voice); a new `skinVoice` stops the current one. (SKV-R7, R11)
- [x] **V2 Taps.** Home and owned Characters hero: `play('skinVoice', id, 'uiTap')`; locked: `uiTap`. (SKV-R2, R3)
- [x] **V3 Reveal.** Leaving after the sting but before the voice plays the voice at once; `skinGet` passes the tier. (SKV-R4, R5)
- [x] **V4 Files.** `tools/audio/prepSfx.py` trims, fades, levels and mixes to mono; duck, capy, `skinGet` x3; config keys; a test that every declared file exists. (SKV-R9, R12)
- [ ] **V5 Remaining voices.** 10 of 15 done; tuxedo, panda, pig, otter (v2 prompts) and mangocat open: one file + one config line each.
