# Pending v1 SFX prompts (ElevenLabs SFX v3)

Draft v1 prompts for cues missing from [sound-effects/README.md](README.md). All cues follow the **Tropical Acoustic Cartoon** palette, anti-clash rules, and prep workflow in [docs/sound/README.md](../README.md) (looping off, 48 kHz WAV, trim leading silence `<5 ms`, normalize reference peaks near `-4 dBFS`).

## OPEN - Results screen phrases (needs a fresh research pass; parked by the owner 2026-12-22)

**Wanted (owner's words, translated):** the Results screen needs one *phrase*, not one note: short, short, short, then a long ringing note ("tung tung tung tunggggg"). Two versions: score below the best, and a new best (rises, ends high and long). Today a normal Results screen is silent; a new best plays the `unlock` synth tones through the `newBest` cue.

**Fixed points**
- The death sound (hit + run-lost jingle, `die`) is approved: do not change it. It lasts 2.04 s; Results appears 1.4 s after the death (`juice.death.totalMs`) and the score finishes counting 0.56 s later (`MOTION.countUpMs`), so a phrase that starts when the count ends does not overlap it. The menu music fades in around then (AUD-R8): the phrase must sit over `Glowing Marsh Menu`.
- Code: `newBest` fires at the end of the count in `resultsScreen.ts`; the below-best case needs a new cue at the same point. Leaving a run from Pause stays silent (proposal, not confirmed). `victory` (run won) is also still synth.

**Tried and rejected**
- `gameplay/endgame/1..3.wav`: three takes of one losing phrase; they fall in pitch and the last note dies in about 0.4 s.
- ElevenLabs "Four-note marimba melody: three short notes, then one long low note..." and its rising "new best" twin (3 s, influence 60-70 %): the owner found the results bad.
- A single "ding" when the score lands: not what the owner wants.

**Not tried yet:** composing the phrase from one good long-ringing note pitched to a melody (exact notes and rhythm, only the timbre has to be found); licensed game-UI jingle packs; a music generator instead of a sound-effect generator. Audition at the real timing, in a folder under Downloads, before coding.

## Marble machine & Egg reveal (over `Glowing Marsh Menu`)

**2026-12-26:** the launch, peg and bumper prompts below are replaced by the [marble sound set](marble/README.md). The owner no longer wants the "tung tung" phrase below: a common congratulation sound is enough for Results, see the same file.

| Cue (`SfxName` or proposed name) | Category / Family | Target after trim | Influence | Prompt |
|---|---|---:|---:|---|
| Marble launch (`marbleLaunch`) | Impacts & Actions · Bubble-pop / Woodblock | 140–220 ms | 35–45% | `A cute, springy cartoon plunger release: a quick rubbery thump launching upward into a bright glossy toy-marble pop. Playful arcade pinball launch, light and bouncy, close and dry, clean stop. Isolated one-shot, no heavy metal spring, no whistle, no reverb, no voice.` |
| Marble peg hit (`marblePeg`) | Core Pickups · Woodblock | 35–65 ms | 50–60% | `One ultra-short, soft rounded cartoon wooden peg tap, like a smooth glass marble gently ticking a tiny polished wood pin. Warm mid-high pitch, softened upper highs so rapid repeats stay gentle, instant dry stop. Isolated single tap, no harsh metallic clink, no echo, no voice.` |
| Marble bumper hit (`marbleBumper`) | Impacts & Actions · Bubble-pop | 120–190 ms | 35–45% | `A cheerful, bouncy cartoon rubber bumper boing-pop, stepping briskly upward in pitch with a glossy playful bounce. Cute arcade pinball bumper hit, round and lively, close and dry, quick clean stop. Isolated one-shot, no harsh synth, no heavy bass, no reverb, no voice.` |
| ~~Egg tap 1 (`eggTap1`)~~ done, SKV-R13 | Pacing & State · Woodblock / Bell | 90–140 ms | 50–60% | `One cute, bright hollow cartoon shell tap with a tiny warm marimba-bell ring at a clean mid pitch. Playful toy egg knock, first tap of a three-step build-up, close and dry, crisp short tail. Isolated one-shot, no realistic cracking, no reverb, no voice.` |
| ~~Egg tap 2 (`eggTap2`)~~ done, SKV-R13 | Pacing & State · Woodblock / Bell | 95–150 ms | 50–60% | `One higher-pitched, brighter cute hollow cartoon shell tap with a lively marimba-bell ring, noticeably tighter and more excited than a mid-pitch knock. Second tap of a three-step toy egg build-up, close and dry, crisp short tail. Isolated one-shot, no realistic cracking, no reverb, no voice.` |
| ~~Egg tap 3 (`eggTap3`)~~ done, SKV-R13 | Pacing & State · Woodblock / Bell | 110–170 ms | 50–60% | `One high, sparkling cute hollow cartoon shell tap with a bright eager glockenspiel-bell shimmer, peaking in playful tension right before a burst. Third and highest tap of a toy egg build-up, close and dry, clean stop. Isolated one-shot, no glass shatter, no reverb, no voice.` |
| ~~Egg boom (`eggBoom`)~~ done, SKV-R14 | Claims & Unlocks · Bubble-pop / Bell | 360–520 ms | 35–45% | `A punchy, joyful cartoon pop-burst: a round, bouncy bass-pop as a toy egg springs wide open, immediately blooming into a bright sparkling confetti-bell shimmer. Cute gacha reveal burst, celebratory and clean, quick tidy fade. Isolated one-shot, no scary explosion, no debris crash, no voice.` |

*Note on `marbleSkin`:* `synth.ts` plays `marbleSkin` for the new-skin reveal fanfare. This is already covered by `Marble skin reveal — Common` (500–750 ms) and `Marble skin reveal — Rare` (700–950 ms) in [sound-effects/README.md](README.md); no separate prompt is needed unless a single non-tiered fallback is requested.

## Menu UI & Navigation (meta r3, over `Glowing Marsh Menu`)

| Cue (`SfxName` or proposed name) | Category / Family | Target after trim | Influence | Prompt |
|---|---|---:|---:|---|
| Start run / PLAY (`uiGo`) | UI / Navigation · Woodblock | 110–170 ms | 50–60% | `One bright, cheerful cartoon woodblock confirm pop with a brisk upward pitch lift and a tiny glossy wooden ring. Same rounded woodblock family as a standard UI tap, just brighter and more energetic for pressing PLAY. Close and dry, instant clean stop. Isolated one-shot, no melody, no whistle, no reverb, no voice.` |
| Dock tab switch (`uiDockSlide`) | UI / Navigation · Woodblock / Bubble-pop | 70–120 ms | 40–50% | `A soft, tidy cartoon capsule slide-pop: a whisper-light smooth wooden glide ending in a tiny rounded muted pop. Cozy mobile menu tab switch, gentle and tactile, close and dry, instant stop. Isolated one-shot, no airy whoosh, no flute, no reverb, no voice.` |
| Skill card expand (`uiCardExpand`) | UI / Navigation · Woodblock | 80–130 ms | 45–55% | `A light, playful cartoon card-open pop: a tiny soft upward wooden flick like a smooth toy drawer sliding open. Clean, cozy mobile UI expand cue, dry and brief, instant stop. Isolated one-shot, no paper rustle, no reverb, no voice.` |
| Skill card collapse (`uiCardCollapse`) | UI / Navigation · Woodblock | 70–115 ms | 45–55% | `A light, soft cartoon card-close tuck: a tiny gentle downward wooden tap like a smooth toy drawer closing neatly. Subtle complement to a card-open pop, close and dry, instant stop. Isolated one-shot, no heavy thud, no reverb, no voice.` |
| Skill EQUIP confirm (`uiEquip`) | UI / Navigation · Woodblock | 110–170 ms | 50–60% | `Two quick, crisp cartoon woodblock pops stepping briskly upward in pitch, like a neat wooden snap-into-place confirmation. Short two-beat mobile UI equip cue, tactile and cheerful, close and dry, instant stop. Isolated one-shot, no melody, no metal click, no reverb, no voice.` |
| Toggle switch ON (`uiToggleOn`) | UI / Navigation · Woodblock | 55–90 ms | 50–60% | `One tiny, crisp cartoon wooden switch click tilting slightly upward in pitch, bright and neat. Cozy mobile settings toggle-on cue, close and dry, instant stop. Isolated one-shot, no plastic snap, no reverb, no voice.` |
| Toggle switch OFF (`uiToggleOff`) | UI / Navigation · Woodblock | 55–90 ms | 50–60% | `One tiny, soft cartoon wooden switch click tilting slightly downward in pitch, gentle and neat. Cozy mobile settings toggle-off cue, close and dry, instant stop. Isolated one-shot, no harsh clack, no reverb, no voice.` |
| Characters carousel swipe (`uiCarouselSwipe`) | UI / Navigation · Woodblock / Bubble-pop | 85–140 ms | 40–50% | `A soft, playful cartoon brush-pop: a brief velvety wooden slide with a tiny rounded bubble settle as a character card glides into place. Light and cozy mobile carousel swipe, close and dry, clean stop. Isolated one-shot, no loud whoosh, no wind, no reverb, no voice.` |

## Reuse instead of new file

- **`marbleSkin`:** Reuse `Marble skin reveal — Common` and `Marble skin reveal — Rare` from [sound-effects/README.md](README.md) (map by skin rarity, or use Common as the single default).
- **Locked dock tab shake:** Reuse `shop-not-enough-coins.wav` (or `nope`, same 2-beat downward woodblock family) so locked/denied states share one unmistakable refusal cue.
- **Language list open / pick:** Reuse `ui-click.wav` (`uiTap`) for both opening the picker and selecting a language — keeps Settings quiet and consistent.
- **Toggle switch ON / OFF (budget option):** May reuse `ui-click.wav` (`uiTap`) if we want fewer files; use `uiToggleOn` / `uiToggleOff` above only if directional pitch feedback is desired.
- **Characters carousel arrow-button tap:** Reuse `ui-click.wav` (`uiTap`) on the arrow press (or trigger `uiCarouselSwipe` once per card step, never both at once).
- **Purchase button press (before result):** Reuse `ui-click.wav` (`uiTap`) — or stay silent on press — so it never clashes with the immediate `character-unlock.wav` or `shop-not-enough-coins.wav` result cue.

## Trigger notes

- `marbleLaunch`, `marblePeg`, `marbleBumper`: Marble Machine physics replay (`src/game/scenes/MarbleScene.ts`, `src/game/dom/screens/marbleScreen.ts`). Apply a short per-cue cooldown/voice cap on `marblePeg` (~35–50 ms) so rapid peg clusters never clip.
- `eggTap1`, `eggTap2`, `eggTap3`, `eggBoom`, `marbleSkin`: Mystery egg tap sequence and burst reveal (`src/game/dom/screens/eggFx.ts`, `src/game/dom/screens/marbleReveal.ts`). Duck `Glowing Marsh Menu` on `eggBoom` -> `marbleSkin`.
- `uiGo`: PLAY / start-run confirm button (`src/game/dom/screens/homeScreen.ts`).
- `uiDockSlide` & locked dock tab shake: Bottom navigation dock capsule transition and locked-tab feedback (`src/game/dom/navDock.ts`).
- `uiCardExpand`, `uiCardCollapse`, `uiEquip`: Skill loadout card accordion and EQUIP button (`src/game/dom/screens/loadoutScreen.ts`).
- `uiToggleOn`, `uiToggleOff`: Sound / Music / Haptics toggles (`src/game/dom/screens/settingsScreen.ts`).
- Language list open / pick: Language selector modal/list (`src/game/dom/screens/langPicker.ts`).
- `uiCarouselSwipe`, arrow tap, purchase press: Skin carousel swipe/arrows and buy action (`src/game/dom/screens/charactersScreen.ts`).
