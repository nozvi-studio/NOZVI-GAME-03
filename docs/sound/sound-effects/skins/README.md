# Skin voices - ElevenLabs prompts (v1)

One call per skin, used when the player gets the skin and when they tap it in a menu. Rules: [skin voices spec](../../../superpowers/specs/2026-12-22-skin-voices-design.md). Sound world: [audio README](../../README.md).

**Settings:** ElevenLabs Sound Effects (SFX v3), looping off, prompt influence 40-50 %, WAV 48 kHz. Set the shortest duration offered; the file is trimmed afterwards. Generate a few takes and keep the one you recognise with eyes closed.
**Prep:** trim leading silence (< 5 ms), fade out to the target length, peak near -4 dBFS, mono.
**Drop raw takes here** as `<id>_v1.wav`, `<id>_v2.wav`. The approved take is prepared with `tools/audio/prepSfx.py` into `public/audio/sfx/voice-<id>.wav` and declared in `audio.cueSamples`.
**Status 2026-12-22:** duck (`duck_v2`), capy (`capy_v1`, second call of the take) and the three `skinGet` tiers are approved and in the game. Frog v1 was rejected: use the v2 prompts. The other 12 are open.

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
| tuxedo | 350-500 ms | `One single elegant cartoon cat meow, short, smooth and a little snobbish, with a refined gentle downward glide. Polished velvety tone, mid pitch, funny and classy, close and dry, clean stop. Isolated one-shot for a cozy mobile game, one meow only, no hiss, no yowl, no reverb, no human voice, no music.` |
| panda | 350-500 ms | `One single cute cartoon baby panda bleat, short, soft and chubby, a gentle nasal little "meh" with a tiny bounce. Warm, round and sleepy-happy, close and dry, clean stop. Isolated one-shot for a cozy mobile game, no bear roar, no growl, no goat farm sound, no reverb, no human voice, no music.` |
| fox | 300-450 ms | `One single cute cartoon baby fox yip-chirp, very short, quick and clever, two fast syllables flicking upward. Bright, sly and playful, rounded tone, close and dry, instant clean stop. Isolated one-shot for a cozy mobile game, no scream, no realistic fox cry, no dog bark, no reverb, no human voice, no music.` |
| pig | 300-450 ms | `One single cute cartoon piglet oink, short double snort with a tiny happy squeak at the end. Bouncy, round and silly like a rubber toy, close and dry, instant clean stop. Isolated one-shot for a cozy mobile game, no loud squeal, no wet realistic snort, no farm ambience, no reverb, no human voice, no music.` |

## Rare

| id | Target | Prompt |
|---|---:|---|
| hamster | 250-400 ms | `One single tiny cartoon hamster squeak: two very quick soft chirpy peeps, as if its cheeks are stuffed with food. Small, round, excited and adorable, softened highs, close and dry, instant clean stop. Isolated one-shot for a cozy mobile game, no shrill mouse squeal, no chewing, no reverb, no human voice, no music.` |
| mangocat | 350-500 ms | `One single sweet cartoon kitten "mrrp" trill, short, rolling and rising, finishing with a tiny juicy bubble pop. Sunny, fruity and affectionate, rounded bright tone, close and dry, clean stop. Isolated one-shot for a cozy mobile game, no long meow, no yowl, no wet chewing, no reverb, no human voice, no music.` |
| axolotl | 350-500 ms | `One single cute cartoon axolotl chirp: a tiny high round "woop" sung through water, wrapped in two small bubbles. Dreamy, smiley and squishy, soft and bright, close and dry, clean stop. Isolated one-shot for a cozy mobile game, no deep underwater rumble, no splash, no whistle, no reverb, no human voice, no music.` |
| otter | 300-450 ms | `One single cute cartoon baby otter squeak-chirp, short, lively and mischievous, with a quick wiggle in pitch. Bright rounded squeaky-toy tone, playful, close and dry, instant clean stop. Isolated one-shot for a cozy mobile game, no shrill scream, no splashing water, no whistle, no reverb, no human voice, no music.` |
| envcat | 400-550 ms | `One single happy cartoon lucky-cat meow, short and cheerful with an upward lift, followed right away by one tiny bright gold coin ting. Festive, charming and polished, close and dry, clean stop. Isolated one-shot for a cozy mobile game, one meow and one ting only, no firecrackers, no gong, no reverb, no human voice, no music.` |
