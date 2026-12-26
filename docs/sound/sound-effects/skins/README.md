# Skin voices - ElevenLabs prompts (v1)

One call per skin, used when the player gets the skin and when they tap it in a menu. Rules: [skin voices spec](../../../specs/features/2026-12-22-skin-voices-design.md). Sound world: [audio README](../../README.md).

**Settings:** ElevenLabs Sound Effects (SFX v3), looping off, prompt influence 40-50 %, WAV 48 kHz. Set the shortest duration offered; the file is trimmed afterwards. Generate a few takes and keep the one you recognise with eyes closed. **Duration matters:** a long duration makes the tool repeat the call to fill the time; use 0.5 s for pig and otter, at most 1 s for the others.
**Prep:** trim leading silence (< 5 ms), fade out to the target length, peak near -4 dBFS, mono.
**Drop raw takes here** as `<id>_v1.wav`, `<id>_v2.wav`. The approved take (convert an MP3 to 16-bit WAV first) is prepared with `tools/audio/prepSfx.py` into `public/audio/sfx/voice-<id>.wav` and declared in `audio.cueSamples`.
**Status 2026-12-22:** in the game: duck (`v2`), capy, snake, ginger (`v2`), pup (`v2`), frog (`v3`), fox, hamster, axolotl, envcat (`v1`), tuxedo (`v2`), otter (`v2`) and the three `skinGet` tiers. Open: panda, pig (v2 prompts below) and mangocat.

**Stock sounds (not ElevenLabs), files supplied by the owner.** Frog and tuxedo come from Pixabay (owner, 2026-12-25). The otter file was picked by mistake and will be replaced (owner, 2026-12-24; prompt `otter (v2)` below).

| Take | Original file name | Source |
|---|---|---|
| `frog_v3.mp3` | `u_dtw7a5lpx2-frog-sound-568831.mp3` | Pixabay, <https://pixabay.com/sound-effects/frog-sound-568831/> |
| `tuxedo_v2.mp3` | `freesound_community-cat-89108.mp3` | Pixabay, <https://pixabay.com/sound-effects/cat-89108/> |
| `otter_v2.mp3` (a dolphin call) | `sondangsirait419-lumba-lumba-220055.mp3` | To be replaced |

The two links are built from the file names; Pixabay blocks automated access, so they were not opened by an agent.

**Pixabay licence, checked 2026-12-25 through search extracts of the [terms](https://pixabay.com/service/terms/), [summary](https://pixabay.com/service/license-summary/) and [FAQ](https://pixabay.com/service/faq/), not the full text:**
- Commercial use and editing are allowed (irrevocable, worldwide, royalty-free); credit is not required.
- Not allowed: selling or passing on the sound as a standalone file, or using it in a trademark.
- Pixabay does not warrant that the uploader held the rights; that risk stays with us. The original licence of the `freesound_community` upload was not found.
- **Owed before release (owner):** screenshots of the two sound pages and of the licence page, as proof.

## Egg crack (SKV-R13)

In the game: `eggCrack_v1.wav` (ElevenLabs, 0.5 s, influence 60-70 %). Prompt: `A single crisp eggshell crack, close-up, dry and clean, very short. One crack only.`

Rebuild the three taps from the repo root (`crack.wav` is a temporary file):

```
python tools/audio/prepSfx.py docs/sound/sound-effects/skins/eggCrack_v1.wav crack.wav --start 0.300 --end 0.425
python tools/audio/layerSfx.py public/audio/sfx/egg-tap-1.wav public/audio/sfx/ui-tap.wav@0@-8 crack.wav@0.03@-14.5
python tools/audio/layerSfx.py public/audio/sfx/egg-tap-2.wav public/audio/sfx/ui-tap.wav@0@-8 crack.wav@0.03@-8.7
python tools/audio/layerSfx.py public/audio/sfx/egg-tap-3.wav public/audio/sfx/ui-tap.wav@0@-8 crack.wav@0.03@-4
```

## BOOM (SKV-R14)

In the game: `eggBoom_v1.wav` (ElevenLabs, 0.5 s, influence 60-70 %), cut with `prepSfx.py --start 0.086 --end 0.28 --fade 0.06 --peak -2`. Prompt: `A single round cartoon pop, deep and bouncy, like a big balloon toy bursting open. Dry, clean, very short. One pop only.`

## Shake of a bought skin (SKV-R15)

In the game: `skinShake_v1.wav` (the owner's ElevenLabs "land" thump). Rebuild from the repo root (`thump.wav` and `raw.wav` are temporary; offsets are the swings of `buildUpPose`):

```
python tools/audio/prepSfx.py docs/sound/sound-effects/skins/skinShake_v1.wav thump.wav --start 0.021 --end 0.181
python tools/audio/layerSfx.py raw.wav thump.wav@.083@-19 thump.wav@.378@-17.3 thump.wav@.595@-15.6 thump.wav@.760@-13.9 thump.wav@.893@-12.1 thump.wav@1.005@-10.4 thump.wav@1.101@-8.7 thump.wav@1.187@-7
python tools/audio/prepSfx.py raw.wav public/audio/sfx/skin-shake.wav --start 0 --end 1.30 --fade 0.015 --peak -6.8
```

## Pilot

| id | Target | Prompt |
|---|---:|---|
| duck | 300-450 ms | `One single cute cartoon duckling quack, short and squeaky with a cheeky upward flick at the end. Rounded rubber-toy character, bright, funny and friendly, close and dry, instant clean stop. Isolated one-shot for a cozy mobile game, one quack only, no flock, no water, no realistic harsh honk, no reverb, no human voice, no music.` |
| frog (v2 A) | 300-450 ms | `One single playful rasp from a small carved wooden frog instrument, a quick rising ridged "krrrip" stroke ending in a tiny hollow pop. Warm toy-like percussion that clearly sounds like a happy little frog, close and dry, clean stop. Isolated one-shot for a cozy mobile game, one stroke only, no swamp ambience, no reverb, no human voice, no music.` |
| frog (v2 B) | 250-400 ms | `One single tiny cartoon baby frog "ribbit", light, high and squeaky-cute, two very short syllables that hop upward. Small smiling character, soft rounded tone, close and dry, instant clean stop. Isolated one-shot for a cozy mobile game, one call only, no burp, no deep croak, no gargle, no wet sound, no swamp ambience, no reverb, no human voice, no music.` |
| capy | 400-600 ms | `One single tiny cartoon capybara call: a soft, sleepy, contented little squeak-purr that drifts gently upward, like a very relaxed chubby guinea pig. Warm, round, calm and adorable, close and dry, soft clean stop. Isolated one-shot for a cozy mobile game, no shrill whistle, no growl, no reverb, no human voice, no music.` |

### `skinGet` - shared "you got a skin" sting

| Cue | Target | Influence | Prompt |
|---|---:|---:|---|
| `skinGet` | 500-650 ms | 50-60 % | `A short joyful cartoon prize sting: a glossy bubble pop followed at once by three quick rising toy xylophone and glockenspiel notes, ending on a bright sparkling bell. Happy new-pet reward for a cozy mobile game, crisp, close and clean, tidy quick fade. Isolated one-shot, no drums, no brass, no long tail, no animal sound, no voice.` |

## Common

| id | Target | Prompt |
|---|---:|---|
| snake | 300-450 ms | `One single cute cartoon baby snake hiss: a tiny soft playful "tss" that ends in a cheeky little bubble pop. Friendly and silly, light and airy, close and dry, instant clean stop. Isolated one-shot for a cozy mobile game, no rattle, no scary or realistic hiss, no harsh high noise, no reverb, no human voice, no music.` |
| ginger | 350-500 ms | `One single goofy cartoon cat meow, short, slightly wobbly and confused, with a questioning upward bend at the end. Bright, silly orange-cat energy, rounded toy-like tone, close and dry, clean stop. Isolated one-shot for a cozy mobile game, one meow only, no angry yowl, no purring, no reverb, no human voice, no music.` |
| pup | 250-400 ms | `One single happy cartoon puppy yip, short, bright and bouncy, full of excitement. Small round squeaky-toy character, friendly, close and dry, instant clean stop. Isolated one-shot for a cozy mobile game, one bark only, no growl, no big dog, no panting, no reverb, no human voice, no music.` |
| tuxedo (v2) | 400-600 ms | `One single short meow from a serious, dignified adult cat. Low, calm and deadpan, flat pitch falling slightly at the end, like an unimpressed butler. Smooth, dry, close, clean stop. Subtle cartoon style, one meow only, not cute, not playful, no kitten, no reverb, no music.` |
| panda (v2) | 300-500 ms | `One single soft grunt from a chubby sleepy bear cub. Low, round, breathy and warm, mouth closed, like a plush toy bear being gently squeezed. Close and dry, clean stop. Cartoon style, one grunt only, no bleat, no goat, no sheep, no roar, no reverb, no music.` |
| fox | 300-450 ms | `One single cute cartoon baby fox yip-chirp, very short, quick and clever, two fast syllables flicking upward. Bright, sly and playful, rounded tone, close and dry, instant clean stop. Isolated one-shot for a cozy mobile game, no scream, no realistic fox cry, no dog bark, no reverb, no human voice, no music.` |
| pig (v2) | 200-350 ms | `One very short piglet oink. A single small round nasal snort, cute and bouncy, then silence. Close and dry, instant stop. Cartoon style, exactly one oink, no repeats, no squeal, no reverb, no music.` |

## Rare

| id | Target | Prompt |
|---|---:|---|
| hamster | 250-400 ms | `One single tiny cartoon hamster squeak: two very quick soft chirpy peeps, as if its cheeks are stuffed with food. Small, round, excited and adorable, softened highs, close and dry, instant clean stop. Isolated one-shot for a cozy mobile game, no shrill mouse squeal, no chewing, no reverb, no human voice, no music.` |
| mangocat | 350-500 ms | `One single sweet cartoon kitten "mrrp" trill, short, rolling and rising, finishing with a tiny juicy bubble pop. Sunny, fruity and affectionate, rounded bright tone, close and dry, clean stop. Isolated one-shot for a cozy mobile game, no long meow, no yowl, no wet chewing, no reverb, no human voice, no music.` |
| axolotl | 350-500 ms | `One single cute cartoon axolotl chirp: a tiny high round "woop" sung through water, wrapped in two small bubbles. Dreamy, smiley and squishy, soft and bright, close and dry, clean stop. Isolated one-shot for a cozy mobile game, no deep underwater rumble, no splash, no whistle, no reverb, no human voice, no music.` |
| otter (v2) | 200-350 ms | `One very short high chirp from a baby otter. A single clear, smooth, sweet squeak that slides upward, like one press on a tiny rubber bath toy, then silence. Close and dry, instant stop. Cartoon style, exactly one chirp, no repeats, no snort, no grunt, no reverb, no music.` |
| envcat | 400-550 ms | `One single happy cartoon lucky-cat meow, short and cheerful with an upward lift, followed right away by one tiny bright gold coin ting. Festive, charming and polished, close and dry, clean stop. Isolated one-shot for a cozy mobile game, one meow and one ting only, no firecrackers, no gong, no reverb, no human voice, no music.` |
