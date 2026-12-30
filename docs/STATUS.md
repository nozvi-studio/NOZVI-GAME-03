# STATUS - project memory

> **Before you trust this file:** run `git fetch --all --prune`, then `git status -sb`. Work also happens on other machines. If the branch says `behind`, run `git pull --ff-only` and read this file again. Then run `git branch -a --no-merged HEAD`: newer documents may wait on a branch. This went wrong on 2026-12-26 (174 commits behind) and 2026-12-30 (17 behind: the owner got a list of finished work).

**Updated:** 2026-12-30 · **Current version branch:** `version/v0.6` (opened 2026-12-22) · **Older, closed:** v0.5 and before.
**State in one line:** all 30 levels in 6 biomes are in the game and approved; next are economy v2, speed on the Redmi 12, and missing sounds.
**How to keep this file:** open work only. When something is done, delete it here (CHANGELOG and git keep it). Longer version with finished work: `git show 2a743066:docs/STATUS.md`.
**When the owner declares the project done:** open [POST-PROJECT-IMPROVEMENTS.md](POST-PROJECT-IMPROVEMENTS.md) and show its pending items.

## Now: open work
1. **Economy v2 (design approved 2026-12-29).** Start at the [handoff](plans/2026-12-29-economy-v2-handoff.md); the [design ECO-R1..R34](specs/features/2026-12-29-economy-v2-design.md) wins over older research. Step 1 (rules, save v7, `session.economy`) is merged (2026-12-30) and changes nothing for the player. **Reviewed 2026-12-30:** the three questions are answered; asset list and order of mockups are in the [review](plans/2026-12-30-economy-v2-review.md). **Now:** eggs A1, shards B2 and the pearly mystery egg are chosen ([mockup A](design/mockups/d4/economy-v2/eggs-and-icons.html), [A2](design/mockups/d4/economy-v2/pocket.html)); their masters with cracks are in `assets/raw/economy/` (step 2 moves them to `assets/raw/png/marble/` and `assets/raw/icons/`, where each needs its shipped copy); the owner picks on [mockup B](design/mockups/d4/economy-v2/machine-and-skins.html) (Skins S1 / S2) [mockup B2](design/mockups/d4/economy-v2/shard-reveal.html) (piece V1-V3) and [mockup C](design/mockups/d4/economy-v2/daily-gift.html) (gift icon and card on Home). **Next:** plan of step 2: the screens call `session.economy`, `today()` becomes required, `welcome` is passed to `load`, `endRun` uses `settleRun`, a wrong future day is also repaired when the screens open, and the old keys and rules go; the lead splits the tasks, the owner approves mockups by eye and hears of anything that touches the GDD.
2. **Speed.** Order of work: [TECH-ISSUES section 0](TECH-ISSUES.md), steps 1-3 first (frame and mask, snake body, mango and orb). Last Redmi 12 numbers: L15 57, L20 59 fps. **Owed on the Redmi 12:** L25 (six monsters) and L30, biome change, GPU memory.
3. **Board art:** Task 8 of the [plan](plans/2026-12-28-board-art.md): the coverage test.
4. **Sounds** (state of every sound: [docs/sound/README.md](sound/README.md)): obstacles of L16-30 have none; synth tones still play for rot, tail snip and mango rain; voices of panda, pig and mangocat are missing. **Owed:** the owner listens to the music that makes room (AUD-R20, merged 2026-12-30) on the phone.
5. **Resource loading** ([experiments](design/resource-loading/EXPERIMENTS.md) T23-T29): first visits to Skins and Shop lose 0.3-0.46 s on the Redmi; the trial that prepares the tabs behind the loading picture works on the 11T Pro and must run on the Redmi (steps and pass rule in T27). Also owed: loading picture over Home (T23), numbers of the lighter images (T29), effects as AAC (R14).
6. **Rare skin bodies** ([research](design/rare-body/README.md)): next is a moving mockup of the six Rare bodies.
7. **Architecture** ([order of work](plans/2026-12-24-architecture-economy-roadmap.md)): the refactor is merged; what is left is the performance track (item 2).
8. **Later:** Results phrases (research brief ready); SKA wave 2 when its assets exist; P2 exit playtest and fuzz; blueprint S4 (dynamic families) moved to v0.7 (owner).

## Waiting for the owner
- Should the dangers of L21-25 take turns, as on L27-30 (HM-R15)? L26 is much easier than L25 (the bot clears 94 against 9 %): no change before a playtest (owner 2026-12-30).
- A play of the final L21-25 (easier pots on L23-25).
- New-best phrase on Results: only for a new best (lead's choice) or after every run? Long messages of the run bar (DECISIONS, "RUN-LOOK built").
- Economy: opt-in ads, coins for marbles, whether Mango Rain pays marbles (EC-01), which Epic comes first. May a Rare have a body pattern? Remove the "Continue" placeholder?
- A try of the debug panel (DBG-R10), and of the "+marble" flight and ten marbles on the phone.
- Install Prettier?

## Before a release
- Replace the otter sound (wrong file; new take by the owner). Keep screenshots of the Pixabay pages of frog and tuxedo (licence notes in the skins sound README).
- Final links and address in `.env` (the owner fills them in), a higher version code per upload.
- Answer the age rating questions truthfully (13+; the marble machine may count as simulated gambling).
- Native review of nine provisional languages, the map names and monster words included. App icon check on the phone.

## Fixed decisions (do not reopen; details in DECISIONS)
- All six biomes and the 30 maps are final: no change to maps, obstacles or timing without the owner's word.
- Art order: draft first (agy draws), the owner picks, only then the asset. A mockup comes before any UI code.
- Audience 13+, no in-app purchases, the marble machine stays. The Android app is what counts; the web build only must not break.
- The random director is off (`director.enabled`); maps are authored in `config/terrain.json`. The mango-thief bird (MEC-016) has code but no map uses it.

## Working rules learned
- Never start dev servers on port 5173 (owner uses it); one heavy worker at a time on the 7.7 GB machine (never agy + Codex together); workers never run `gitnexus analyze`; check Codex-written non-ASCII docs for mojibake; every visual deliverable passes an independent design-literate visual review on real frames served over http before the owner sees it.
- `node tools/qa/frameCheck.mjs` before handing over a change to maps or rendering.
- Phone test: `npx vite --host --port 5181 --strictPort`, open `http://<LAN IP>:5181/?debug=1&level=N`; prefer `127.0.0.1` with `adb reverse` over `--host`.

## Known issues / tech debt
- Windows Vitest needs `--configLoader native --pool threads --maxWorkers 2`; `tests/core/fairness/fullTable.test.ts` can time out under full-suite load. Never run bot and fuzz (or Chrome QA) at the same time.
- `git checkout` / `git commit` / `npm install` may need the sandbox bypass on Windows; if checkout cannot write `.git/HEAD`: `git symbolic-ref HEAD refs/heads/<branch>`.
- MEC-007-R9 Enter / Space "Go!" was never built in the DOM Loadout; if added, it must ignore keys on buttons and options.
- Loading v2: a half-loaded mango rig counts as loaded (as RIG-BOARD-R8); `frameWidth` uses `innerHeight` against `100dvh`. Left for a clean-up: CJK `.d4-results-title` and old `.d4-chars-grid` CSS rules.
- `codex login` had expired on the main machine on 2026-12-29.

## Last session
- 2026-12-30 (lead, evening): music makes room (AUD-R20) merged; economy v2 reviewed by Codex and agy, step 1 built and merged, mockup A made. Checks: 4381 tests, typecheck, build, L1 and L15 in Chrome, a version 6 save migrated in the real game. Not pushed.
- 2026-12-30 (lead, docs only): this file cut down to open work; the economy v2 documents brought in from `docs/daily-check-in`; stale status lines in GDD and the docs map fixed. No game code changed; 4207 tests and typecheck green (four shards at once take 20 s on the 24-core machine: `--shard=1/4` to `4/4`).
- 2026-12-29 (lead): L21-25 and L26-30 merged and pushed; economy v2 designed. Older: `git log`.
