# App icon

**Status:** icon **7A chosen by the owner, 2026-12-25**, and exported to the Android app, the store picture and the web page. Not yet seen on a phone. Drafts A..F (2026-12-24) were rejected; their research is kept below.

## The icon (ICON-R1..R3)
Five skins (snake, frog, panda, pig, capybara) crowd around one glowing mango as if they had found treasure, on the loading-screen background. Made with Codex image generation from the real skin portraits.

- **Source:** `assets/raw/icons/app/icon-master.png` (1024 px). Export everything again with `python tools/art/appIcon.py [preview.png]`; never edit the exported files. Test: `tests/game/appIcon.test.ts`.
- **ICON-R1 Android:** on Android 8+ the picture fills the 66 dp safe zone and fades into plain teal, so no launcher mask cuts a face. Older versions get square and round pictures (48 dp).
- **ICON-R2 store:** `assets/raw/icons/app/play-store-512.png`, full square, under 1024 KB.
- **ICON-R3 web:** `public/icon/icon-192.webp` (favicon; `public/` takes no PNG, ASSET-R14).
- **Known limit:** at 48 px and below the animals melt into coloured dots around the mango. The owner chose it knowing this; draft 7C (three animals) read better when small.
- **Not made:** monochrome layer (Android 13+ themed icons), `apple-touch-icon` (needs a PNG) and maskable web icon (there is no web manifest), portal pictures.

## How 7A was reached (2026-12-25)
| Round | Drafts | Result |
|---|---|---|
| 3 | Chibi snake head with a mango (hug, lick, cap), by Codex and agy, blind review by both | Owner liked the cap and the lick, asked for more |
| 4 | Better mango shape, longer forked tongue; one on the loading-screen background | Not convincing for the owner |
| 5 | The skins as a gang looking at the mango: 7A ring, 7B chest, 7C trio | **7A chosen** |

agy's image quota ran out after one or two pictures per account and comes back after about 5 hours; `agy usage` did not show it beforehand.

# Earlier research (2026-12-24)

## Round 2 (2026-12-24, after a comparison with other games)
The owner asked for new versions based on a look at other games. 17 store icons were compared (Snake.io, Worms Zone, Little Big Snake, Crossy Road, Subway Surfers, Duolingo, Cut the Rope, Candy Crush Saga, Royal Match, Brawl Stars, Fruit Ninja, Hungry Shark Evolution, Angry Birds 2, Suika Game+, My Talking Tom, Stumble Guys, Pou). Their pictures are not stored here: they belong to their owners. Nothing was traced or copied.

| Common in those icons | Round 1 | Round 2 |
|---|---|---|
| The subject fills the frame and is often cropped | Small, centred, much empty background | Head about 80 % of the width, body runs out of the frame |
| Something is happening | A still face | Biting a mango, or cheering under one |
| Snake games show a curving body | Loose beads in a corner | A thick body with a tapered tail |
| Volume: light, shadow, rim | Flat | Gradients, gloss, rim light, drop shadow, as in our logo |

Kept from our own style: the default snake's face, colours and tinted dark outline, the logo's glossy mango and green leaf, the marsh teal.

| Draft | Idea | Lead's view |
|---|---|---|
| **E** `icon-e` | The snake bites into a big mango | **Recommended.** Says the game in one look; the mango stays readable at 32 px |
| F `icon-f` | The snake cheers with a mango on its head | Happiest face; the round mask cuts the leaf, the mango is smaller |

The pictures of all drafts were removed after the rejection (in git: `git show 2dd0491:docs/design/app-icon/<file>`). The layered Android version comes after the choice.

## Round 1 drafts (superseded)
`icon-a.svg` .. `icon-d.svg` are 1024 px vector masters; `sheet.png` shows them at 340 / 150 / 96 / 48 / 32 px, square and round, on light and dark. They are redrawn by hand in SVG from the default skin `public/skins/snake/portrait.webp`, because that picture is only 512 px. No image generator was used.

| Draft | Idea | For | Against |
|---|---|---|---|
| A | Head + mango on the marsh teal | Matches the game, face is large | Head alone can read as a dinosaur |
| B | Head on a mango-yellow sunburst | Strongest contrast | No mango, no snake body |
| **C** | Head + beaded body + mango on teal | Says "mango" and "snake"; the body looks like the one in a run | Busiest at 32 px; the round mask cuts the mango |
| **D** | Head + body on the sunburst | Clearly a snake, strong contrast | The mango is only a colour |

**After round 2:** compare E and F with a few players. A blind choice between pictures is a weak signal, but it costs nothing.

## Is there a skill for this?
None worth installing as it is. The account's skill search found nothing; public skills were read, not run.

| Candidate | Verdict |
|---|---|
| [android-replace-app-icon-skill](https://github.com/mobiledevpro/android-replace-app-icon-skill) (MIT, local) | Experiment on a clean branch only: it overwrites icon files without a backup, and its default art size is larger than the safe zone |
| [nano-banana](https://github.com/buildatscale-tv/claude-code-plugins) (MIT) | Optional, for backgrounds: paid Gemini API, sends our pictures to Google, and it can read the project `.env`, which our rules forbid |
| [icon-designer-skills](https://github.com/Paldom/icon-designer-skills) (MIT) | Do not install; its small-size check is a good idea and is used here |
| Logo generators in the plugin catalogue | Not useful: they make new brand marks, and the game already has its own character |
| `@capacitor/assets` 4.0.0 | Avoid: 5 known vulnerabilities in its dependencies, no monochrome layer |

**Done instead of `sharp`:** the export script uses Pillow like the other `tools/art` scripts, so no new dependency was needed.

## Sizes to export after the choice
| Target | Requirement |
|---|---|
| [Android adaptive](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive) | Foreground, background and monochrome layers, 108 dp each (108 / 162 / 216 / 324 / 432 px); key art inside the central 66 dp. The current file has no monochrome layer |
| Android legacy (minSdk 24) | 48 / 72 / 96 / 144 / 192 px, square and round |
| [Google Play](https://developer.android.com/distribute/google-play/resources/icon-design-specifications) | 512 x 512 PNG, at most 1024 KB, full square: Play rounds the corners. No rank, price or award claims |
| Web app | 192 and 512 px, plus a [maskable](https://web.dev/articles/maskable-icon) file with the key art inside a circle of 40 % radius; `apple-touch-icon` 180 px; favicon |
| Portals | [Poki](https://developers.poki.com/guide/game-thumbnail) square, at least 628 px, no text; [CrazyGames](https://docs.crazygames.com/requirements/game-covers/) 1920 x 1080, 800 x 1200, 800 x 800 |

The drafts are full pictures. For the adaptive icon the chosen one must be split into layers and its art moved inside the safe zone.

## What makes an icon work
- Evidence: Poki reports that its own tests favour pictures without text (no figures published). One published [icon test](https://android-developers.googleblog.com/2015/10/learn-top-tips-from-kongregate-to.html) gained 92 % installs, without explaining why. Character against object is mixed.
- Opinion only: close-up face, open mouth, bright background.
- Real test: [Play store listing experiments](https://support.google.com/googleplay/android-developer/answer/12053285) are free but need a published app; a small game can only detect large differences.

## Next steps
1. Look at the icon on the Redmi 12 home screen.
2. Portal pictures and store graphics when the release is prepared.
