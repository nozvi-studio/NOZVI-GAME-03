# Audio v1: music, sample SFX, mix and settings (AUD-R1..R14)

Status: Approved scope (owner 2026-12-13: "wire whatever audio exists into the game, add sound settings, test pauses / quieter / louder thoroughly"; Music + SFX sliders; Run Lost = candidate #4). Technical rules below are lead rulings. Sources: `docs/sound/README.md` (mix rules), `docs/sound/sound-effects/README.md` (inventory).

## 1. Assets (AUD-R1)
- Files ship under `public/audio/` (copied from the owner's library; the library itself stays in `docs/sound/`):
  - `music/menu.m4a` = "Glowing Marsh Menu" (Home and every menu screen), `music/gameplay.m4a` = "Mango Grove Dash" (in a run).
  - `sfx/ui-tap.wav` (approved), `sfx/eat.wav`, `sfx/golden.wav`, `sfx/orb.wav`, `sfx/tick.wav` (v1 audition WAVs, owner: wire them), `sfx/die.wav` (RunLost #4).
  - SFX were trimmed to their audible span (onset < 5 ms, 20 ms fade-out tail) and peak-normalised to -4 dBFS (README rule); the source files in `docs/sound/` are unchanged. No ffmpeg on the build machine, so SFX stay 16-bit WAV (1.2 MB total); converting to a compressed format is a later perf task.
- The sample map lives in config (`balance.audio.samples`: `SfxName -> path`), so a cue is swapped by editing config. A cue without a sample (all the others) keeps its Web Audio synth tone.

## 2. Graph (AUD-R2..R4)
- **AUD-R2 Buses.** One AudioContext (the D4-P1 singleton). `master` (DynamicsCompressor as a soft limiter, threshold -6 dB, ratio 12, so stacked cues never clip) <- `musicBus` gain and `sfxBus` gain. The synth's tones and the sample voices connect to `sfxBus`, never straight to `destination`.
- **AUD-R3 Volume curve.** Settings hold linear slider values 0..1; bus gain = value² (perceptual). Value 0 = bus gain 0 and the music element is paused (no CPU spent).
- **AUD-R4 Music playback.** Music plays through an `HTMLAudioElement` (streamed, `loop = true`, `preload = "auto"`) routed by `MediaElementAudioSourceNode` into `musicBus`. Never `decodeAudioData` the music (a 3-minute stereo track decodes to ~60 MB of PCM, too much for the Redmi 12). SFX samples are fetched and decoded once after the first user gesture and cached; a failed fetch or decode falls back to the synth tone for that cue (logged once in debug).

## 3. Music rules (AUD-R5..R8)
- **AUD-R5 Which track.** Game scene (countdown, play, pause, death card) -> gameplay track. Every other screen (Home, Characters, Loadout, Results, Settings, Marble machine) -> menu track. The Settings overlay opened from Pause is part of the pause: no track change, the gameplay track stays paused at its position, and closing Settings returns to the paused state (lead clarification 2026-12-13). Moving between two screens with the same track does not restart it. Switching tracks crossfades over `audio.crossfadeMs` (600); the incoming track starts from its beginning, the outgoing one is paused at the end of the fade.
- **AUD-R6 Pause (gap).** Pause overlay opens -> gameplay music fades to 0 over `audio.pauseFadeMs` (600; was 200, heard as a cut on the phone - owner verify 2026-12-13) and pauses; Resume -> it continues from where it stopped and fades in over `audio.resumeFadeMs` (300), starting with the countdown. Quit from Pause -> menu track (AUD-R5).
- **AUD-R7 Hidden tab / app background (gap).** `visibilitychange` to hidden -> music pauses at once (10 ms ramp to avoid a click) and sample voices stop; back to visible -> the track that should play for the current screen resumes with a `resumeFadeMs` fade-in, but only if music volume > 0 and (in a run) the game is not paused. The AudioContext resume of D4-P1 is kept.
- **AUD-R8 Death.** On the `died` event the gameplay music fades out over `audio.deathFadeMs` (250) so Collision -> Run Lost plays clean (README rule); the menu track starts on Results after `audio.resultsMusicDelayMs` (900), fading in.

## 4. Mix rules (AUD-R9..R11)
- **AUD-R9 Defaults.** Music 0.65 slider (gain ≈ 0.42), SFX 0.95 slider (gain ≈ 0.9): music sits about 6-9 dB under SFX (README starting balance).
- **AUD-R10 Ducking (quieter).** Reward cues `checkpoint`, `unlock` (New Best / purchase), `marbleSkin`, `biome`, `marbleWin` duck the music to `audio.duckLevel` (0.5 of its current gain) with a 50 ms attack, hold `audio.duckHoldMs` (800) and a 300 ms release. A duck during a duck extends the hold; ducks never stack below 0.5. Ducking multiplies the slider gain, it never raises the music.
- **AUD-R11 Voices.** At most `audio.maxVoicesPerSample` (3) live voices per sample (the oldest is stopped with a 10 ms ramp when a 4th starts: rapid eats retrigger cleanly) and `audio.maxVoices` (12) overall. Repeating a cue 10x in 1 s never exceeds the limiter ceiling and never drops the newest trigger.

- **AUD-R15 Gameplay cue files (owner's takes, approved by ear 2026-12-22).** Declared in `audio.cueSamples`, rebuilt with `tools/audio/bakeGameplay.sh`: `go`, `land` (quieter: it is frequent), `level`, `biome` (25 % slower than the take, same pitch), `checkpoint`, `skillShield`, `shieldBreak`, `skillSlowmo`. `die` is a hit followed 300 ms later by the run-lost jingle. Two new cues: `victory` (run won; was `biome`) and `newBest` (Results; was `unlock`, which stays for a skill unlock); both duck the music. The countdown has exactly one hit per number and one for GO, played in the same call that shows the number. A checkpoint is reached in the same moment as a level or biome change, so its file starts with 600 ms of silence. Still synth: `rot`, `skillSnip`, `skillRain`, `nope`, `unlock`, `uiGo`, and the marble machine cues.

## 5. Settings (AUD-R12..R13)
- **AUD-R12 Model.** Settings replace `sound: boolean` with `musicVolume` and `sfxVolume` (numbers 0..1, rounded to 0.05). No save version bump: `validSettings` reads a legacy save (`sound` present, volumes absent) as `sound === false` -> both 0, else the AUD-R9 defaults; invalid numbers are clamped / defaulted. `Session.setSound(on)` is removed or kept as a thin wrapper only if callers still need it (Codex decides after GitNexus impact). Haptics stay a separate toggle.
- **AUD-R13 Screen.** The Settings screen shows two sliders, "Music" and "Sound effects", each with a speaker icon and a percentage; native `<input type="range">` (keyboard and screen-reader friendly, `aria-valuetext` "40%"), at least 44 px touch height, fits 360x640 without a page scrollbar. Dragging the music slider changes the volume live (music plays on the Settings screen: menu track); releasing the SFX slider plays `uiTap` once at the new level. Both save immediately (P3b3-R4).

## 6. Tests and debug (AUD-R14)
- **AUD-R14.** The rules above are decided by a pure model `src/game/audio/mixModel.ts` (no Web Audio, no Phaser): input = settings, screen kind, paused, hidden, dying, duck events with times; output = target music gain, track, playing flag and fade ramps over time. Unit tests cover every AUD rule with exact times and gains (gaps: pause / hidden / death; quieter: duck attack, hold, extend, release, slider 0; louder: slider up, resume fade-in, crossfade, limiter ceiling with 10 rapid cues). Engine tests use a fake AudioContext (gain automation calls recorded). `?debug=1` exposes `window.__audio` (current track, bus gains, live voices, last 50 events) so headless QA can sample the timeline in Chrome.

## 7. Out of scope
New cues still pending generation (character unlock, not enough coins, collision, skills...), per-cue mixing beyond the sample map, compressed SFX formats, iOS silent-switch handling (unverified; noted for the device pass).
