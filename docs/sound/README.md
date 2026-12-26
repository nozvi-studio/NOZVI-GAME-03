# Mango Snake audio

## Approved music

| Use | Track | Source |
|---|---|---|
| Home and menus | Glowing Marsh Menu, `public/audio/music/menu.m4a` | Suno. The lossless WAV (`music/menu/Glowing Marsh Menu.wav`, 18 MB) exists only on the owner's machine, not in git. |
| Gameplay | Mango Grove Dash, `public/audio/music/gameplay.m4a` | Suno. |
| Marble machine | Plush Prize Chase, `docs/sound/music/marble/Plush Prize Chase.m4a` | Suno. Owner approved 2026-12-26; not in the game yet ([progress](sound-effects/marble/README.md)). |

## Music sonic reference and anti-clash rules (v1)

Both approved music tracks define Mango Snake's **Tropical Acoustic Cartoon** sound world. All v1 SFX must belong to this same material palette and stay clear of the music's busy frequencies.

### Reference track profiles

| Track | Vibe & instruments | Busy range | Space left for SFX |
|---|---|---|---|
| **Glowing Marsh Menu** *(Home, Shop, Results, Marble)* | Cozy, lightly mysterious (~85 BPM). Warm marimba, pizzicato strings, sparse celesta. | Mid-low (250 Hz–1.5 kHz), spacious rhythm. | Dry wooden/bubble UI taps and bright high-register glockenspiel/bell chimes for rewards and reveals. |
| **Mango Grove Dash** *(Gameplay)* | Upbeat, playful (~94 BPM). Continuous flute melody, bouncy marimba/pizzicato, light hand percussion. | **Busy mid-high (500 Hz–3.5 kHz)** from active flute and marimba lines. | Tight percussive transients (50–140 ms pops, woodblocks, soft bonks) and brief high sparkle (>3.5 kHz) for rare pickups/milestones. |

### Cohesion and anti-clash rules (v1)

1. **Shared material palette:** Use organic cartoon materials — rounded woodblock, toy marimba/xylophone, bubbly/rubber pops, and light glockenspiel/celesta bells. Avoid harsh electronic/8-bit synths, sci-fi lasers, heavy metallic impacts, and gritty realistic foley.
2. **No flute or slide-whistle in gameplay SFX:** `Mango Grove Dash` carries a lead flute melody; wind/whistle SFX will clash and confuse the ear.
3. **Short over gameplay, blooming over menus:** Keep frequent gameplay SFX dry and non-melodic (50–160 ms), and cap frequent gameplay milestones (`Golden mango`, `Level up`) at **2 crisp beats** so they never fight chord changes. Reserve longer melodic tails (350–1000 ms) for menu/Results/reward moments over the sparser `Glowing Marsh Menu`.
4. **Mix and ducking targets (v1 integration):**
   - Keep music roughly **6–9 dB below SFX** by default (starting balance: music ~35–45%, SFX ~80–100%).
   - Duck music by ~50% for ~0.8 s during peak reward cues (`New Best`, `Skin Reveal`, `Checkpoint`, `Victory`).
   - Stop or quickly fade gameplay music on death so `Collision` -> `Run Lost` plays cleanly.

### v1 production and iteration workflow

1. **Generate:** Run the v1 ElevenLabs SFX v3 prompts in [sound-effects/README.md](sound-effects/README.md) (looping off, 48 kHz WAV).
2. **Prep:** Trim leading silence so the onset sits within `<5 ms` of start, apply a clean fade-out to target length, and normalize reference peaks near `-4 dBFS` (matching `ui-click.wav`).
3. **Audition (10-second check):** Test (a) instant onset, (b) 10x rapid repeat for ear fatigue on frequent cues, (c) ~25% phone-speaker volume over the matching music track, and (d) sequential pairs (`Tick -> GO`, `Collision -> Run Lost`, `Collision -> Shield Break`, `Capsule -> Skin Reveal`).
4. **Evaluate -> v2:** Keep passing WAVs, log any tonal/pacing misses, and refine prompts or mix balance for v2.

## Sound effects

See the [sound effect library](sound-effects/README.md) for the current WAV inventory, SFX taxonomy, Audio Families, and v1 ElevenLabs audition prompts for gameplay, Results, and rewards.

Per-skin calls and the shared `skinGet` sting: [skin voice prompts](sound-effects/skins/README.md).
