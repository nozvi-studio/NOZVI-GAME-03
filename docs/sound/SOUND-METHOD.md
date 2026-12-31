# How we make sounds: results and lessons (2026-12-26)

Read this before you make, replace or level any sound. It keeps what the marble machine, Results and the four cues of AUD-R19 taught us. What the game plays today and what is missing: [README](README.md). When a sound plays: AUD-R1..R19 in the [audio spec](../specs/features/2026-12-13-audio-v1-design.md).

## The three rules that matter most
1. **Approved sounds are the only standard.** A sound the owner has not approved counts as faulty; never copy its style.
2. **Build from approved takes, do not prompt and hope.** Every sound the owner picked in this round is layered from takes they had approved before (one also has two synthesized layers).
3. **The owner's ear decides, in the real moment.** Page first, with music and game timing; game code after the pick.

## Tools compared
| | [sfx-skill](https://github.com/owoevan-dev/sfx-skill) `d03796a` | [agent-audio](https://github.com/AIEGOBOT/agent-audio) `6b7aa5f` (Stable Audio 3) | Layering approved takes (ours) |
|---|---|---|---|
| Method | layers written as exact numbers | prompt to WAV | cut, tune and mix takes in Python |
| Follows the brief | exact hits, length, pitch | poorly: "knocks once" gave 4-7 hits, "no bells" was still heard as bells | exact |
| Changing one detail | one number | a new, different take | one number |
| Character | clean, a little synthetic | natural and rich | natural, in the sound world of the game |
| Phone speaker | fine | 82-100 % of the energy under 300 Hz: needs work | fine once levelled |
| Speed, size | about 1 s for 3 sounds; tiny | 12-15 s a take; 7.9 GB installed | seconds |
| Licence | MIT | Stability Community License + Gemma: **commercial use needs registration** | that of the takes |
| In the game | knock and creature inside `marbleEgg` | **nothing** | everything else in the table below |

Limits of this comparison: agent-audio was tried on the egg pocket and on celebrations only.

**Which one to use**
| Sound | Way |
|---|---|
| Melody, reward, wood, coin, cork | layer approved takes |
| Short effect without a fitting take (gate, spikes, Tail Snip) | sfx-skill, then layer |
| Animal voices, natural sounds | a real recording with a clear licence; neither repo was tried on these |
| agent-audio | not for this game now (owner keeps the installation for the moment). If a sound of it ever ships: register with Stability AI first |

## What the owner picked, and why it worked
| Cue | Pick | Recipe | Rejected |
|---|---|---|---|
| `marbleEgg` | version 6, "big hit" ("exactly right") | knock and cork, three kalimba notes up in the tempo of the music, open ukulele chord, the creature stirs | version 1: good knock, no celebration; version 4: "buried", all lows |
| `marbleBanner` | opening 1 | a pop at once, coins counted faster and higher, chord on the finished number | silence until the chord: felt late |
| `marbleCoinsIn` | coins 1 | one step higher per coin, the last one rings | - |
| `victory` | page version 1 | ukulele F, G, C with corks, kalimba dance on top | fanfare "ta-ta-ta, TAAA"; the bigger "big hit" |
| `unlock` | page version 2 | a lock clicks open, then "ta-daa" | growing chord |
| `uiGo` | page version 1 | one ukulele strum | marble launch |
| `nope` | page version 1 | falling double knock on wood | two taps down |
| Bomb, 3-2-1 and blast | page version 2 | toy clock, 2, 3, 5 ticks a second, then a balloon pops | wooden knocks (the lead's first choice); three kalimba notes |
| Storm ring | page version 1 | knocks run round, faster and louder, then all close | wobbling jelly (the lead's first choice); two calling notes |
| Hedge | page version 1 | cork "pup-pup", then six pops rising | jelly wobble; knocking on a door |
| Gate, spikes, coconut | page versions 2, 1, 1, within 3 cells | lock snap; one small pop; rolling over wood | the page played back a recorded run, so the owner could judge how often and how near, not only the sound |

The banner and coin runs were wired as the lead's choice and approved with the machine in the game. The owner's pick for `unlock` was not the version the blind test ranked first: scores sort out weak versions, they do not choose.

Scripts that rebuild them: `tools/audio/bakeMarble.py`, `tools/audio/bakeCues.py`. Never edit a WAV in `public/audio/sfx/` by hand.

### Recipe for a reward
Hit (0-60 ms) -> three or four notes up, 100-140 ms apart, in the tempo of the music -> warm open chord with a low thump under it -> short tail. The rarer the moment, the bigger the chord. Without the run up and the chord it is a noise, not a reward.

## Loudness
**Level by ear, never by peak.** Version 4 of the egg had a fine peak and was still "buried". `python tools/audio/loudness.py` prints two numbers: `ear` (loudest 200 ms, weighted) and `phone` (without the lows). Compare them with approved sounds of the same kind. A gap of more than about 4 dB between the two means the phone will swallow the sound: add wood, cork or kalimba on top.

| Kind | Average of ear and phone | Measured examples (ear / phone) |
|---|---|---|
| Very frequent | -31 to -24 | peg -31.3 / -31.3, launch -24.9 / -26.2, bumper -24.3 / -24.4 |
| Button, pick-up | -21 to -18 | tap -20.3 / -20.9, start -16.4 / -20.6, refused -17.1 / -20.9, mango -19.3 / -20.6, coin -20.3 / -20.3 |
| Level, total, unlock, egg | -18 to -15 | level -15.7 / -16.0, unlock -14.3 / -15.7, total -16.1 / -18.9, egg -15.4 / -18.6 |
| Biggest moments | -15 to -13 | biome -12.7 / -13.2, checkpoint -13.7 / -16.2, victory -12.1 / -15.1 |

Same measure, music files: menu -20.0, run -19.8, machine -17.7 (before the sliders).

**Outliers, not changed (approved or old; ask the owner first):** `skillSlowmo` -9.3 is the loudest file in the game; `orb` -14.4 is as loud as a skill unlock although it is a common pick-up; `land` and `skinShake` lose about 11 dB on a phone.

## Pitch and music
- Machine music: 108 BPM; use F#, G#, A#, C#, D#. Run about 100 BPM, menu about 85 BPM (estimated from the files).
- Approved effects are in C major (C, E, G). The menu music was measured as C minor: over it use C and G and leave out E for loud, long notes, or fade the music first.
- Takes are not in tune with each other; the corrections stand in the scripts (`- 69.04`, `- 71.1`, `- 0.15`). Check the final chord of a new cue.

## Timing and wiring
- **Late is worse than plain.** The total felt late because of 1 s of silence and a chord 0.4 s after the number. Something must sound in the frame in which something appears; the high point falls on the moment the picture arrives (0.685 s against 0.684 s now).
- **One press, one sound.** `uiGo` and `nope` replace the tap. Watch automatic repeats (a held PUSH) and code paths that call a button's function by themselves.
- **Two events in one moment:** the second file starts with silence (`checkpoint` 600 ms, `unlock` 540 ms) instead of playing on top.
- **Big moments make room:** add the cue to `audio.duckCues` with `fromMs` / `untilMs` that fit its file; at the end of a run the music fades out first (AUD-R8, AUD-R19, AUD-R20).
- **Making room must be drastic.** Half as loud (-6 dB) for a fixed 0.8 s was not heard at all, and trial mixes with -5 to -12 dB were refused ("none of them gives way"). Now the music drops to 0.08 (about -22 dB) for the whole sound, two tracks never overlap, and loading is silent.
- **Measure the music in the real game, not in a mixed file:** an analyser on the music bus next to the moments on screen shows overlaps and early returns at once.
- **A new cue** needs: the WAV, `audio.cueSamples`, `SfxName`, the pattern in `src/game/config/spec.ts` and, to duck, `AUDIO_DUCK_CUES`. Without the pattern the whole config is refused and hundreds of tests fail.
- Often heard means short and quiet, or silent. Keep silent on purpose: steering, a mango or orb appearing, energy full, toasts, screen changes.

## Way of working
1. Study the kind of sound first (Codex on the web, agy listening to approved files): what does it need to work?
2. Build two to four versions that differ in idea, not in detail.
3. Level by ear and phone; check the tuning.
4. Mix each into its real moment: real music, gains, ducking and neighbouring sounds, with today's sound as a comparison.
5. Blind test with agy (below); fix or drop the weak ones.
6. One listening page: few buttons, the recommended version first, one line of words per version.
7. After the pick: failing tests, bake script, compare its output with the approved file, wire, play the real game, commit.

**agy as reviewer.** It opens WAV files by exact path and reads code. Its scores move by several points between runs: hide the names, run at least twice with the order swapped, trust only what repeats. It is good at hearing bells, buzz and buried sounds. It cannot hear music level changes: two runs on four mixes that differed by up to 5 dB found no difference. It must give `file:line` for every claim about code, and the lead opens the important ones (one of its claims was wrong).

## Open
- Owner's ear: the four cues in the game; everything on a real phone; `orb` (1.3 s) and `golden` (2.2 s) are far longer than the 0.1-0.2 s planned: keep or shorten?
- Not listened to yet: on a win that is also a new best, the tail of `victory` may lie under `newBest` on Results.
- Missing sounds: the table in the [README](README.md). Suggested next: `rot`, `skillSnip`, `skillRain`.
- Look at the picture first: the hedge is a jelly block with a face, not leaves.

Trial files (versions, scenes, research, review reports) are on the owner's machine only, in `audio-lab/` next to the project folder; start with its `REPORT.md`. Nothing in the game depends on them.
