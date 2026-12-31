# Mango Snake audio

**New here? Read "Current state" below; it is the one list of what the game plays and what is missing.** **Making or levelling a sound? Read [SOUND-METHOD.md](SOUND-METHOD.md) first:** which way works, loudness targets, timing, what the owner picked and why. The rules (when a sound plays, mix, music) are AUD-R1..R22 in the [audio spec](../specs/features/2026-12-13-audio-v1-design.md).

## Current state (2026-12-31)
Paths: game files in `public/audio/`, raw takes in `docs/sound/`. Which file a cue plays is set in `config/balance.json`, `audio.samples` and `audio.cueSamples`; a cue without a file plays the synth tones of `src/game/audio/synthVoice.ts`.

### In the game
| Sound | Cue: game file | Raw take | Owner |
|---|---|---|---|
| Music: menus, Results | `music/menu.m4a` | Suno; lossless WAV only on the owner's machine | Approved |
| Music: run | `music/gameplay.m4a` | Suno | Approved |
| Music: marble machine | `music/marble.m4a` (40 s loop) | `music/marble/Plush Prize Chase.wav` / `.m4a` (Suno) | Approved |
| UI tap | `uiTap`: `ui-tap` | `sound-effects/ui-click.wav` | Approved |
| Mango, golden mango, energy orb | `eat`, `golden`, `orb` | `sound-effects/gameplay/` | In the game since 2026-12-13 |
| Countdown, GO, landing obstacle | `tick`, `go`, `land` | same | Approved |
| Level up, biome change, checkpoint | `level`, `biome`, `checkpoint` | same | Approved |
| Shield, shield breaks, Slow-mo | `skillShield`, `shieldBreak`, `skillSlowmo` | same | Approved |
| Death: hit, then the run-lost jingle | `die` | same, `RunLost/` | Approved |
| Egg taps, boom, bought skin shakes | `eggTap1..3`, `eggBoom`, `skinShake` | `sound-effects/skins/` | Approved |
| New skin, one per tier | `skinGet:common / rare / epic` | same | Approved |
| Skin voices, 12 of 15 | `skinVoice:<id>` | same | Approved, but the otter must be replaced |
| Machine: launch, peg, bumper, coin pocket, total | `marbleLaunch`, `marblePeg`, `marbleBumper`, `marbleWin`, `marbleTotal` | `sound-effects/marble/` | Approved in the game 2026-12-26 |
| Machine: the total banner opens; coins run to the counter | `marbleBanner`: `marble-banner`, `marbleCoinsIn`: `marble-coins-in` | built from the coin, cork, kalimba and ukulele takes in `sound-effects/marble/` | Approved in the game 2026-12-26 (opening 1, coins 1) |
| Machine: egg pocket | `marbleEgg`: `marble-egg` | same; knock and creature made with sfx-skill | Approved 2026-12-26 (version 6) |
| Results: marbles leave, marble reaches the star | `marbleFly`, `marbleStar` | same | same |
| Results: new best | `newBest` | same | same |
| Run won; skill unlocked; a run starts (PLAY, Play again, Go); refused | `victory`, `unlock`, `uiGo`: `ui-go`, `nope` | built from the ukulele, kalimba, vibraphone and cork takes in `sound-effects/marble/`, `ui-click.wav` and `gameplay/Woodblock.wav` | Picked by ear 2026-12-26 on a listening page; in the game: open |
| Bomb counts 3, 2, 1 and blows up; storm ring warns and closes; hedge warns and rises (levels 26-30) | `bombTick:3..1`: `bomb-tick-3..1`, `bombBlast`, `stormWarn`, `stormClose`, `hedgeWarn`, `hedgeUp` | built from the woodblock, cork, peg, click and egg crack takes | Picked by ear 2026-12-31 on a listening page (bomb 2, storm 1, hedge 1); merged with the owner's OK the same day |
| Gate shuts, spikes rise, coconut rolls: only within 3 cells of the head | `gateShut`, `spikeUp`, `coconutRoll` | built from the click, cork, peg and woodblock takes | Picked by ear 2026-12-31 on a listening page (gate 2, spikes 1, coconut 1, 3 cells) |

### Missing
| Sound | Cue | Today | Next step |
|---|---|---|---|
| Voices: panda, pig, mangocat; new otter | `skinVoice:<id>` | UI tap; the otter plays a wrong file | [Skin voice prompts](sound-effects/skins/README.md) |
| Mango rots, Tail Snip, Mango Rain | `rot`, `skillSnip`, `skillRain` | tones | [Prompts](sound-effects/README.md) |
| Shield runs out | none | silent | A soft sign that the protection ends |
| Patrol monsters (levels 21-25, 29-30) | none | silent | Stay silent: up to 98 rounds a minute (L25) |

`marbleSkin` has tones but nothing plays it any more. **Not needed:** a sound for buying a skin (shake, boom, new skin, voice) and for a collision (inside `die`).

### Before release
Replace the otter sound; keep proof of the Pixabay licence for frog and tuxedo ([details](sound-effects/skins/README.md)).

### What the owner likes
One short prompt per sound; warm, soft, a little cartoon; no bells or chimes; louder with every beat; marbles sound like glass and coins like coins. For a jingle name its kind ("level complete jingle, cute mobile game"), do not describe the notes. Build previews at the real timing and let the owner judge; agy can open WAV files, but only to sort out weak versions ([method](SOUND-METHOD.md)).

### Adding a sound
1. Put the raw take into the matching folder here (`<name>_v1.wav`).
2. Cut and level it (by ear: `tools/audio/loudness.py`) with a script in `tools/audio/` (`bakeGameplay.sh`, `bakeMarble.py`, `bakeCues.py`, `prepSfx.py`) into `public/audio/sfx/`.
3. Declare it in `audio.cueSamples`; a new cue name also needs `SfxName` and the check in `src/game/config/spec.ts`.
4. Move its row from "Missing" to "In the game" on this page.

## Music sonic reference and anti-clash rules (v1)

Both approved music tracks define Mango Snake's **Tropical Acoustic Cartoon** sound world. All v1 SFX must belong to this same material palette and stay clear of the music's busy frequencies.

### Reference track profiles

| Track | Vibe & instruments | Busy range | Space left for SFX |
|---|---|---|---|
| **Glowing Marsh Menu** *(Home, Skins, Skills, Results)* | Cozy, lightly mysterious (~85 BPM). Warm marimba, pizzicato strings, sparse celesta. | Mid-low (250 Hz–1.5 kHz), spacious rhythm. | Dry wooden/bubble UI taps and bright high-register glockenspiel/bell chimes for rewards and reveals. |
| **Mango Grove Dash** *(Gameplay)* | Upbeat, playful (~94 BPM). Continuous flute melody, bouncy marimba/pizzicato, light hand percussion. | **Busy mid-high (500 Hz–3.5 kHz)** from active flute and marimba lines. | Tight percussive transients (50–140 ms pops, woodblocks, soft bonks) and brief high sparkle (>3.5 kHz) for rare pickups/milestones. |

### Cohesion and anti-clash rules (v1)

1. **Shared material palette:** Use organic cartoon materials — rounded woodblock, toy marimba/xylophone, kalimba, ukulele, bubbly/rubber pops. No bells or chimes (owner; this replaces the glockenspiel / celesta advice in the older prompts and the table above). Avoid harsh electronic/8-bit synths, sci-fi lasers, heavy metallic impacts, and gritty realistic foley.
2. **No flute or slide-whistle in gameplay SFX:** `Mango Grove Dash` carries a lead flute melody; wind/whistle SFX will clash and confuse the ear.
3. **Short over gameplay, blooming over menus:** Keep frequent gameplay SFX dry and non-melodic (50–160 ms), and cap frequent gameplay milestones (`Golden mango`, `Level up`) at **2 crisp beats** so they never fight chord changes. Reserve longer melodic tails (350–1000 ms) for menu/Results/reward moments over the sparser `Glowing Marsh Menu`.
4. **Mix and ducking targets (v1 integration):**
   - Keep music roughly **6–9 dB below SFX** by default (starting balance: music ~35–45%, SFX ~80–100%).
   - During reward cues the music nearly disappears for as long as the sound lasts (AUD-R10, AUD-R20; the first setting, half as loud for 0.8 s, was not heard as making room).
   - Stop or quickly fade gameplay music on death so `Collision` -> `Run Lost` plays cleanly.

### v1 production and iteration workflow

1. **Generate:** Run the v1 ElevenLabs SFX v3 prompts in [sound-effects/README.md](sound-effects/README.md) (looping off, 48 kHz WAV).
2. **Prep:** Trim leading silence so the onset sits within `<5 ms` of start, apply a clean fade-out to target length, and normalize reference peaks near `-4 dBFS` (matching `ui-click.wav`).
3. **Audition (10-second check):** Test (a) instant onset, (b) 10x rapid repeat for ear fatigue on frequent cues, (c) ~25% phone-speaker volume over the matching music track, and (d) sequential pairs (`Tick -> GO`, `Collision -> Run Lost`, `Collision -> Shield Break`, `Capsule -> Skin Reveal`).
4. **Evaluate -> v2:** Keep passing WAVs, log any tonal/pacing misses, and refine prompts or mix balance for v2.

## Sound effects

See the [sound effect library](sound-effects/README.md) for the current WAV inventory, SFX taxonomy, Audio Families, and v1 ElevenLabs audition prompts for gameplay, Results, and rewards.

Per-skin calls and the shared `skinGet` sting: [skin voice prompts](sound-effects/skins/README.md).
