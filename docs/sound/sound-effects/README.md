# Sound effects (v1)

This library follows the music sonic reference, anti-clash rules, and v1 iteration workflow in [docs/sound/README.md](../README.md).

## Current inventory

| File | Trigger | Status |
|---|---|---|
| [ui-click.wav](ui-click.wav) | General UI tap, including equipping an owned skin. | Owner approved. Game integration pending. |
| [gameplay/MangoEaten.wav](gameplay/MangoEaten.wav) | Regular mango pickup (`eat`). | v1 audition WAV added. Over-music check & integration pending. |
| [gameplay/GoldenMango.wav](gameplay/GoldenMango.wav) | Golden mango pickup (`golden`). | v1 audition WAV added. Over-music level check & integration pending. |
| [gameplay/EnergyOrb.wav](gameplay/EnergyOrb.wav) | Energy orb pickup (`orb`). | v1 audition WAV added. Over-music check & integration pending. |
| [gameplay/CountdownTick.wav](gameplay/CountdownTick.wav) | 3-2-1 countdown tick (`tick`). | v1 audition WAV added. Anchor for `Countdown GO` woodblock family. |
| [gameplay/RunLost/](gameplay/RunLost/) | Run lost (`die`) — variants `#1`, `#2`, `#4`. | v1 audition candidates added (`#1` cheekiest, `#4` cleanest). Final pick pending. |
| `gameplay/` Go, Land, LevelUp, BiomeChange, Checkpiont, skillShield, shieldBreak, skillSlowmo, Dead_v1 | See AUD-R15 | In the game 2026-12-22 via `tools/audio/bakeGameplay.sh`. Spare takes: Dead_v2, endgame 1-3 (falling, losing phrases), Woodblock. |
| `character-unlock.wav` | New character purchase succeeds. | Pending v1 generation. |
| `shop-not-enough-coins.wav` | Insufficient coins in shop. | Pending v1 generation (revised to 2 light downward woodblock beats). |

## Approved synthesized UI tap

`ui-click.wav` uses a quiet squeeze and a short, rounded release. The [Python generator](generate_ui_pop.py) synthesizes every sample with oscillators and seeded noise. It takes no audio input and requires only Python's standard library.

Run `python docs/sound/sound-effects/generate_ui_pop.py path/to/new-preview.wav` to render another copy. Tune `SQUEEZE_DURATION`, `RELEASE_DECAY`, and `RELEASE_AIR` to adjust the gesture.

## SFX taxonomy and Audio Families (v1)

Every cue fits one of five standard categories and a shared **Audio Family** so related events sound cohesive and never clash with the music:

| Category | Target length | Pitch contour | Anti-clash rule |
|---|---:|---|---|
| **UI / Navigation** | 30–180 ms | Flat/slight lift (confirm); 2 light beats down (denied). | Instant onset (<5 ms), dry, zero melody. |
| **Core Pickups** | 60–160 ms | Gentle rising pop/bloop. | Soften 3–5 kHz; must pass 10x rapid-repeat fatigue test. |
| **Impacts & Actions** | 60–350 ms | Tight hit (impact) or motion-matched contour (skills). | Trim leading silence (<5 ms) for visual sync. No flute/whistle. |
| **Pacing & State** | 50–420 ms | Flat ticks -> higher GO; descending on loss/rot. | Readable by ear without looking at text. |
| **Claims & Unlocks** | 180–1000 ms | Ascending major intervals, tiered by reward value. | Tier 1 = 2 beats (180–260 ms); Tier 2 = 320–550 ms; Tier 3 = 550–1000 ms (duck music). |

**Audio Families (lock related cues to one instrument/material):**
- **Woodblock family:** `ui-click` · `CountdownTick` · `Countdown GO` (higher/brighter) · `Shop not enough coins` (2 light downward pops) · `Skill denied`.
- **Bubble-pop family:** `MangoEaten` · `GoldenMango` (pop + 2 bright chimes) · `Skill: Shield` (bubble inflate) · `Shield breaks` (bubble pop).
- **Xylophone / Marimba & Bell family:** `Level up` (2 beats) · `Checkpoint unlock` (3 beats) · `Character purchase` · `New personal best` · `Biome change` · `Skin reveal Common -> Rare` · `Victory`.

## ElevenLabs SFX v3 audition prompts (v1 — Playful Cartoon)

In ElevenLabs, open **Sound Effects (SFX v3)** with **looping off** and download **48 kHz WAV**.
- Use **30–40% prompt influence** for organic pops/impacts.
- Raise to **50–60% prompt influence** for strict 1–2 beat cues (`Collision`, `Countdown GO`, `Level up`, `Shop not enough coins`) so ElevenLabs does not add extra notes.
- Trim leading silence (`<5 ms` attack) and fade cleanly to the target length.
- References: [ElevenLabs Sound Effects guide](https://elevenlabs.io/docs/eleven-creative/playground/sound-effects) · [ElevenLabs Terms of Service](https://elevenlabs.io/terms-of-use)

### Gameplay (over `Mango Grove Dash`)

| Cue (`SfxName`) | Target after trim | Prompt (v1) |
|---|---:|---|
| Mango eaten (`eat`) | 80–130 ms | `A cute, bouncy cartoon bubble pop with a tiny cheerful rising bloop. Playful mobile game fruit pickup, bright and bubbly, clean dry finish. Isolated one-shot, no chewing, no realistic mouth sound, no reverb or voice.` |
| Golden mango (`golden`) | 130–200 ms | `A bright, bubbly cartoon pop immediately followed by a cheerful two-note sparkling toy xylophone chime stepping upward. Cute golden fruit pickup, joyful and crisp, close and dry. Isolated one-shot, no reverb, no voice.` |
| Energy orb (`orb`) | 100–160 ms | `A cute, zippy rising cartoon bloop with a tiny bright fairy twinkle at the end. Playful magic energy pickup for a colorful mobile game, bouncy and light, clean dry stop. Isolated one-shot, no harsh zap, no eerie wind, no voice.` |
| Collision (contact) | 60–100 ms | `One short, cute cartoon bonk, like a bouncy rubber ball tapping a smooth wooden toy once. Crisp, round, playful mid pitch, single tight hit with an instant dry stop. Isolated game collision cue, no spring boing, no heavy crash, no scary tone, no reverb, no voice.` |
| Run lost (`die`) | 280–420 ms | `A cute, cheeky cartoon fail cue: three quick descending bouncy toy xylophone notes ending in a funny little rubbery womp. Lighthearted and silly, not sad or dark, close and dry. Isolated one-shot, no impact at start, no scary tone, no voice.` |
| Skill: Slow-mo (`skillSlowmo`) | 280–400 ms | `A playful cartoon rubbery pitch-down swoop, like a cute vinyl toy slowing down smoothly with a bubbly wobble. Light and fun time-slow effect, bright cartoon style, clean fade. Isolated one-shot, no dark drone, no scary wind, no flute, no voice.` |
| Skill: Tail Snip (`skillSnip`) | 110–170 ms | `A snappy, cute cartoon snip-pop, like toy plastic scissors going snip followed by a tiny cheeky bubble pop. Playful and crisp, close and dry, instant stop. Isolated one-shot, no scary blade, no metal screech, no voice.` |
| Skill: Shield (`skillShield`) | 220–340 ms | `A cheerful, bouncy cartoon bubble inflating upward with a bright cute magic chime pop. Playful protective bubble shield activating, glossy and light, clean short tail. Isolated one-shot, no dark hum, no sci-fi laser, no voice.` |
| Shield breaks (`shieldBreak`) | 150–240 ms | `A crisp, cute soap bubble popping with a tiny playful downward bloop and two bright cartoon sparkles. Lighthearted magic bubble burst, bouncy and clean, close and dry. Isolated one-shot, no glass shattering, no scary sound, no voice.` |
| Skill: Mango Rain (`skillRain`) | 320–480 ms | `A cheerful, bubbly rising cascade of cute cartoon pops and bright xylophone plinks, like colorful candy bouncing into the air. Fun mobile game power-up, light and sparkling, clean finish. Isolated one-shot, no thunder, no rain noise, no voice.` |
| Skill denied (`nope`) | 100–160 ms | `Two very light, soft cartoon woodblock pops stepping gently downward in pitch, like a tiny playful refusal tap. Short two-beat cue, close and dry, instant stop. Isolated one-shot, no harsh buzzer, no dark tone, no reverb, no voice.` |
| Countdown tick (`tick`) | 50–80 ms | `One single crisp, bouncy cartoon woodblock pop at a clean mid-high pitch. Bright, glossy, close and dry, instant stop. Isolated arcade countdown tick, no echo, no melody, no voice.` |
| Countdown / Ramp GO (`go`) | 140–200 ms | `One brighter, higher-pitched crisp bouncy cartoon woodblock pop with a quick cheerful upward pitch lift and a tiny glossy ring. Same playful woodblock tone as a countdown tick, just higher and happier for a GO signal. Close and dry, clean stop. Isolated one-shot, no whistle, no flute, no xylophone melody, no reverb, no voice.` |
| Hazard lands (`land`) | 90–140 ms | `A cute, soft cartoon plop-thump, like a chunky toy block landing on a rubber mat with a tiny bounce. Lighthearted arcade obstacle landing, clean and dry. Isolated one-shot, no heavy rock crash, no scary rumble, no voice.` |
| Mango rots (`rot`) | 150–220 ms | `A tiny, funny cartoon rubber squeak deflating downward into a soft bloop. Cute and silly comic shrinking sound, light and dry, quick stop. Isolated one-shot, no gross squishy sound, no dark tone, no voice.` |
| Level up (`level`) | 180–250 ms | `Two quick, cheerful ascending notes on a bright toy xylophone and marimba, bouncing playfully upward with a crisp glossy finish. Very short two-beat cartoon mobile game level-up cue, close and dry, quick stop. Isolated one-shot, no long melody, no drums, no reverb, no voice.` |
| Biome change (`biome`) | 500–700 ms | `A bright, joyful cartoon world-clear melody on bouncy marimba and sparkling toy glockenspiel, skipping playfully upward to a happy major chord. Cute adventure vibe, close and clean. Isolated one-shot, no flute, no drums, no dark pads, no voice.` |

### Results screen (over `Glowing Marsh Menu`)

| Cue | Target after trim | Prompt (v1) |
|---|---:|---|
| Results settle *(optional)* | 160–240 ms | `A cute, brisk cartoon whoosh-pop, like a colorful trading card bouncing neatly onto a table. Light, tidy, cheerful UI reveal, close and dry. Isolated one-shot, no eerie wind, no reverb, no voice.` |
| Score / Marble tick *(optional)* | 25–45 ms | `One ultra-short, cute bright toy xylophone pip, crisp and bouncy. Playful score counter tick for a cartoon mobile game, instant dry stop. Isolated single click, no rattle, no echo, no voice.` |
| New personal best | 450–650 ms | `A bubbly, joyful cartoon celebration jingle on bright marimba and twinkling glockenspiel, bouncing upward into a happy sparkling chord. Cute Duolingo-style achievement fanfare, close and crisp. Isolated one-shot, no drums, no cheering, no voice.` |
| Marbles earned payout *(P4b S5)* | 240–360 ms | `A playful cluster of three bright, cute glass marbles clinking and bouncing cheerfully into a toy cup. Crisp, bubbly, rewarding cartoon tally, clean quick stop. Isolated one-shot, no loud crash, no echo, no voice.` |
| Run Victory (L30 clear) | 750–1000 ms | `A super cheerful, bouncy cartoon victory fanfare played on bright xylophone, marimba, and twinkling chimes, skipping up to a celebratory sparkling major chord. Happy cozy arcade win, crisp and clean. Isolated one-shot, no brass, no drums, no voice.` |

### Unlocks and rewards (over `Glowing Marsh Menu`)

| Cue | Target after trim | Prompt (v1) |
|---|---:|---|
| Shop not enough coins | 140–200 ms | `Two light, soft cartoon woodblock pops stepping gently downward in pitch, like a cute gentle nope tap. Short two-beat UI refusal, soft and bouncy, close and dry, instant clean stop. Isolated one-shot, no harsh buzzer, no heavy thump, no sad melody, no reverb, no voice.` |
| Skill unlocked (`unlock`) | 300–420 ms | `A zippy, cheerful cartoon pop-up chime: a tiny bouncy slide upward into three bright twinkling glockenspiel notes. Playful power-up unlock, light and exciting, clean dry finish. Isolated one-shot, no flute, no drums, no voice.` |
| Checkpoint unlock (`checkpoint`) | 380–520 ms | `A cute cartoon pop as a tiny flag bounces into place, followed right away by a happy rising three-note marimba and bell chime. Cheerful milestone confirmation, crisp and dry. Isolated one-shot, no drums, no reverb, no voice.` |
| Character purchase succeeds | 320–460 ms | `A cute, glossy cartoon pop-click followed by a joyful bouncing two-note xylophone and sparkle chime. Happy pet shop unlock for a cozy mobile game, bright and clean. Isolated one-shot, no cash register, no voice.` |
| Marble coin payout (`marbleWin`) | 220–340 ms | `A cute cartoon pop into a bright, cheerful mini-cascade of three sparkling arcade coin clinks. Light, bouncy, happy prize sound, crisp and dry with a quick stop. Isolated one-shot, no heavy metal, no cash register, no voice.` |
| Mystery capsule opens | 170–250 ms | `A cute, punchy cartoon cork pop with a tiny bubbly sparkle burst, like a colorful toy gacha capsule springing open. Playful and crisp, clean short finish. Isolated one-shot, no scary bang, no echo, no voice.` |
| Marble skin reveal — Common | 500–750 ms | `A cheerful, cute cartoon prize reveal: bouncy rising marimba notes blooming into a bright, happy twinkling bell chime. Playful toy-capsule reward, warm and sparkling, close and clean. Isolated one-shot, no drums, no dark tone, no voice.` |
| Marble skin reveal — Rare | 700–950 ms | `An extra-sparkly, joyful cartoon rare reward fanfare: a playful rising glockenspiel and harp swirl bursting into a bright, shimmering fairy-bell major chord. Magical, cute, exciting toy-machine jackpot, crisp and clean. Isolated one-shot, no orchestra hit, no drums, no voice.` |

Sync notes: trigger `New personal best` on the gold reveal/confetti (`src/game/dom/screens/resultsScreen.ts#L184`), purchase cues once on confirmation (`src/game/dom/screens/charactersScreen.ts#L149`), and Marble `capsule` -> `skin reveal` / `coin payout` per [Marble Machine design](../../superpowers/specs/2026-12-10-marble-machine-design.md). Save the prompt, prompt influence, and chosen variant alongside each approved WAV so v2 tuning stays traceable.
