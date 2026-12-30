# UI-MOCKUPS - index of the UI mockups
Status: Current (rewritten 2026-12-24). The look of the game is D4 + Mystic (GDD section 10): the running game and `src/game/dom/styles/` are the truth, a mockup shows an intent.

## 1. Rules for agents
1. Colours and shape numbers come from `src/game/dom/styles/tokens.css` (menus) and `TOKENS` in `src/game/uiTokens.ts` (canvas), never from a hex copied off a mockup. If they disagree, the token wins; report the mismatch.
2. Texts come from `src/game/i18n/en.ts`. A mockup never introduces copy.
3. Gameplay rules, timings and tuning numbers are not defined here (specs, MEC files and `config/balance.json` own them).
4. The D2 and D3 mockups were removed on 2026-12-24. Code comments that name a D2 / D3 board (`GameD2`, `boards.html`) give the origin of a number; the files are in git, see `docs/README.md` section 3.

## 2. D4 mockups index (`docs/design/mockups/d4/`)
Open over http, not by file path: `npx vite --host --port 5186 --strictPort`, then `http://localhost:5186/docs/design/mockups/d4/<file>` (never port 5173).

| File | What it shows | Status |
|---|---|---|
| `home-bottom-nav.html` | Home bottom navigation, 3 directions (A arcade dock with a raised PLAY coin, B floating pill, C tab bar + big PLAY) next to today's Home | **A (v1) chosen by the owner, 2026-12-20** |
| `home-bottom-nav-a2.html` | A v2: softer rounded dock, smaller icons, "Marble Machine" label, smaller head | Rejected (owner kept A v1, 2026-12-20) |
| `nav-tabs/index.html` (+ `nav-tabs/frames/*.webp`, `nav-tabs/inject.js`) | The screen behind every tab on REAL game frames (360x780, no debug): Home, Shop (cart icon, opens the Marble machine for now), Skin (Characters), Skill (Loadout without its own PLAY), Settings; one currency row on every tab; `inject.js` adds the dock to the live DOM screens for capture (mockup only, never shipped) | **Approved by the owner, 2026-12-20** (as shown: centre coin = house on the other tabs); spec: `docs/specs/features/2026-12-20-bottom-nav-design.md` |
| `meta-redesign/index.html` (+ `meta.css`, `meta.js`) | Meta redesign r2: all five tabs (Home with progress card, Shop with pockets and labelled PUSH, Skins in three states, Skills, Settings) and the egg reveal as static frames at 360x640 and 390x844 with the slim dock only, plus vi Home and de Settings frames; Shop uses a CSS placeholder arcade background (brief and zone diagram: `docs/design/marble-machine/background-brief.md`, `background-zones.svg`); `?frame=<id>` shows one frame | **Draft - owner review** |
| `results-v05.html` | Results "B revised" (right column) | Approved, built (RESULTS-V5) |
| `results-v04.html`, `results-minimal.html` | Results directions; minimal direction B | History (superseded by results-v05) |
| `safe-area-fonts.html` (+ `safe-area/*.webp`) | Nunito fix + safe top / bottom margins, before / after on Redmi 12 frames | Approved; in-run part reverted by the owner 2026-12-19 |
| `run-look/index.html` (+ `img/`) | Brighter in-run screen: backdrops for biomes 2-6, new skill strip with an energy slider (one / two skills), four swipe hands | Backdrops and hand 2 approved 2026-12-25; skill strip superseded by `hud.html` |
| `run-look/hud.html` (+ `img/v2/`) | In-run HUD as one family: vector HUD without leaves, skill icons in two states, motion, playable | Approved 2026-12-25; design `specs/features/2026-12-25-run-look-design.md` |
| `hud-bottom-proposal-a.html`, `hud-bottom-proposal-b.html` | Earlier in-run bottom HUD proposals | Superseded |
| `stylebook.html` | D4 design-system stylebook | Reference |
| `jelly-d3-all-skins.html`, `snake-jelly-mock.html`, `tail-concepts.html` | Jelly snake body per skin, tail ideas | Reference |
| `marble/` | Marble machine study frames | Reference |
| `onboarding/intro.html` (+ `home-first.webp`) | Start of a new player, playable with sound: wordless intro with the egg as hero, three taps, the snake, Home with the light on PLAY, skip with one question | **Approved 2026-12-30** |
| `onboarding/guide.html` (+ pictures of the real game) | What follows: first run, Game Over and Results with one button, Skill, Shop with 10 marbles, second run; click through | Waits for the owner, 2026-12-30 |
| `economy-v2/eggs-and-icons.html` (+ `img/`) | Economy v2, mockup A: eggs A1-A3, shards B1-B3, ribbons (ECO-R21..R23, R27); drafts by Codex | **Eggs A1, shards B2 chosen 2026-12-30** |
| `economy-v2/pocket.html` | Economy v2, mockup A2: egg pocket of the machine (P1-P3), mystery egg (M1-M3), the draw of the colour, odds sheet draft (ECO-R4, R21, R25) | **P1 with M1 chosen 2026-12-30** |
| `economy-v2/machine-and-skins.html` | Economy v2, mockup B: opening an egg with every prize (playable), row of ten marbles, total, Skins S1 / S2 in all states, three languages (ECO-R21..R29) | **Approved 2026-12-30** (Skins S2) |
| `economy-v2/daily-gift.html` | Economy v2, mockup C: gift icon on Home (six new icons, two places) and the card of seven days (ECO-R14..R17, R31) | **Approved 2026-12-30** (calendar, H1, after a finished run) |
| `economy-v2/shard-reveal.html` | Economy v2, mockup B2: an egg gives shards, on the real reveal of the game (dev server only); pieces with a part of the avatar V1-V3, flight and counter as on Results (ECO-R23) | **Approved 2026-12-30** (piece V2) |
| `marble-fix/index.html` | Marble machine: bigger cabinet, pocket coins like the counter, the waiting egg flies into its opening (now / proposed) | Approved 2026-12-26, built |

Capture recipe for real-frame mockups: seed a save in `localStorage['mango-snake.save']`, open `/?skipSplash=1`, navigate with `[data-qa=...]` clicks through `tools/qa/shot.mjs`, then `import('/docs/design/mockups/d4/nav-tabs/inject.js').then(m => m.apply('<tab>'))` before `shot:`.
