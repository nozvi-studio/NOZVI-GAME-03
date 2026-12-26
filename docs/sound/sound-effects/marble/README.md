# Marble sound set and the Results note - prompts (v2)

**Task:** branch `feat/marble-sounds` (from `version/v0.6`). Sound world and mix rules: [audio README](../../README.md). Replaces the `marbleLaunch`, `marblePeg` and `marbleBumper` prompts of [prompts-v1-pending.md](../prompts-v1-pending.md).

## Progress (2026-12-26): sounds are being chosen, no game code yet

| Sound | Take | State |
|---|---|---|
| Machine music | `docs/sound/music/marble/Plush Prize Chase.m4a` (Suno; the 13.5 MB WAV is only in the owner's Downloads) | Owner approved; loop point not chosen |
| `marblePeg`, `marbleBumper`, `marbleCoin`, `marbleFly`, `marbleStar` | `*_v1.wav` | Owner approved |
| `marbleLaunch` | `marbleLaunch_v1.wav` | Owner wants it louder: raised by the lead, waits for the owner's ear (preview 5) |
| Machine total (`marbleTotal`): about 4 notes, congratulation, a little cartoon | plain ukulele chord not enough | Phrase built by the lead waits for the owner's ear (preview 6), or a new take from prompt C |
| Results: a common congratulation sound (`newBest`) | none | Built phrase waits for the owner's ear (preview 7), or a new take from the prompt below |
| `marbleEgg` | none | **Missing**; prompts A and B below |

**Open questions to the owner:** (1) previews 6 and 7: good, or new takes? (2) the Results sound only for a new best (lead's proposal) or after every run? (3) music loop of 40 s or 62 s (previews 1, 2); (4) peg sound always the same or slightly varied (previews 3, 4). Until then the lead assumes 40 s and varied.
Previews: `Downloads/marble-audition/1..9` on the owner's machine (8 = whole machine, 9 = whole Results screen).

**Next:** answers and the egg take -> design as new AUD rules in the [audio spec](../../../specs/features/2026-12-13-audio-v1-design.md), owner approves -> plan -> code.

**Approved direction for the design (owner's list, 2026-12-26):** separate sounds for the coin and the egg pocket; peg, bumper and launch sounds; the total sound when the number of a big series (5 or more marbles) stops counting; Results marbles: one pop at the start, one clink per landing, a little louder each time; own music in the machine. Lead's proposal: 600 ms crossfade, and the menu music goes on where it was.

### Measured, and how the previews were made
- Music: 108 BPM, F# or C# major (measured by program), as loud as the menu music, little above 1 kHz. Loops: 10.403-50.409 s (18 bars, best match) or 0-62.233 s (28 bars), with a 30 ms crossfade.
- Ten marbles, real paths of the game: about 175 peg, wall and rail hits in 8 s, 6 bumper hits. After the 60 ms limit 60 peg sounds are left, so the peg must be quiet.
- Cuts (s), pitch (semitones), peak (dB) in the mix: launch 0-0.24, high-pass 110 Hz, -6; peg 0-0.09, low-pass 7 kHz, -13, random pitch +-1.2 and volume -4..0 dB; bumper 0.115-0.36, low-pass 9 kHz, -8; coin 0-0.62, -1.04, -9; fly 0-0.16, -8; star 0-0.5, -2.4, five landings from -18 to -12.
- Machine phrase: kalimba F#4 A#4 C#5, a sixteenth apart at 108 BPM (139 ms), then F#5 with the ukulele chord. Results phrase: vibraphone G4 C5 D5 G5, 150 ms apart; it fits the menu music.

## Rules of the set
- **Glass marbles in a wooden toy machine.** No bells or chimes (owner), no 8-bit, no metal crash.
- **One material and one pitch range per event**, so ten marbles at once stay readable.
- **The rarer the event, the louder and longer its sound.** Order: peg < launch < bumper < coin pocket < egg pocket < total.
- **One sound per take, one short sentence per prompt.** Only the two congratulation phrases are melodies.
- Sounds with a clear pitch (coin, star, phrases) are tuned to the music by the lead after the takes are chosen.

**Settings:** ElevenLabs Sound Effects, looping off, prompt influence 60-70 %, WAV 48 kHz. A long duration makes the tool repeat the sound, so use the duration in the table.
**Drop raw takes here** as `<name>_v1.wav`, `<name>_v2.wav`.

## Marble machine

| Name | When | Pitch, material | Duration | Prompt |
|---|---|---|---:|---|
| `marbleLaunch` | the plunger fires | low-mid, wood and spring | 0.5 s | `A single toy spring plunger release, wooden and bouncy, dry, very short. One release only.` |
| `marblePeg` | peg or rail hit, very often | high, tiny, glass on wood | 0.5 s | `A single glass marble tapping a small wooden peg, tiny and soft, dry, very short. One tap only.` |
| `marbleBumper` | bumper hit | mid-high, glass on glass, fuller than the peg | 0.5 s | `A single glass marble hitting another bigger glass marble, clear solid click, smooth and round, dry, very short. One hit only.` |
| `marbleCoin` (A) | lands in a coin pocket | high, metal coins | 0.7 s | `A few gold coins dropping onto a small pile of coins, clear metallic coin jingle, close-up, dry, short.` |
| `marbleCoin` (B) | the same, more like a game | high | 0.5 s | `Classic cartoon game coin pickup, one happy shiny coin sound, soft edges, dry, very short.` |
| `marbleEgg` (A) | lands in the egg pocket | low, hollow egg and a low hum | 1.5 s | `A glass marble knocks once on a giant hollow egg, deep round thump, then something magical wakes up inside with a soft low wobbling hum that fades away. Mysterious and cute, close-up, no bells.` |
| `marbleEgg` (B) | the same, with something moving inside | low | 1.5 s | `One deep hollow knock on a big thick eggshell, followed by a small creature wobbling and rumbling inside, curious and playful, warm low tone, quick fade.` |
| `marbleTotal` (A) | the total of a big series stops counting | warm mid, strings | 2 s | `A single happy ukulele chord strummed upward once, warm, soft and round, joyful, gentle fade. One strum only.` |
| `marbleTotal` (B) | the same, more festive | warm mid | 2 s | `A gentle harp sweep going upward once, warm and joyful, mellow tone, soft happy ending, no bells, no sharp high notes.` |

## Marbles flying on Results

| Name | When | Duration | Prompt |
|---|---|---:|---|
| `marbleFly` | the marbles leave the MANGOES tile | 0.5 s | `A single small cork pop, light and round, dry, very short. One pop only.` |
| `marbleStar` | each marble reaches the star, a little louder each time | 0.5 s | `A single glass marble dropping into a small glass jar, light and clear, soft, dry, very short. One clink only.` |

## Congratulation phrases
Name the kind of sound, do not describe the notes: a prompt for "one note" gives a lonely sound, a described melody gives odd ones ("tung tung", rejected 2026-12-22). Influence 40 %, 2 s.

| Take | Prompt |
|---|---|
| Machine total (C) | `Cartoon prize win jingle, short and bouncy, ukulele and pizzicato strings with a funny little boing at the end, cheerful, warm and soft, cute mobile game reward.` |
| Results | `Short level complete jingle for a cute casual mobile game, happy and warm, soft plucked strings, quick upbeat ending, not loud, no bells.` |

## Machine music (Suno, instrumental)
Style:

`Playful cozy toy arcade groove, instrumental, 108 BPM, bouncy upright bass, pizzicato strings, soft hand percussion, light shaker, warm muted marimba, tropical acoustic cartoon, cheerful and a little mischievous, steady energy, simple repeating motif, plenty of space, loopable`

Exclude: `vocals, bells, glockenspiel, chimes, coin sounds, flute, whistle, synth lead, 8-bit, EDM, heavy drums, long intro, big build-up, fade out`

Coins stay out of the music because the prizes use them; bells because the owner does not want them. Download as WAV; the lead cuts the loop. Keep the WAV out of git (size).
