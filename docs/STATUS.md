# STATUS - project memory

> **Before you trust this file:** run `git fetch --all --prune`, then `git status -sb`. Work also happens on other machines. If the branch says `behind`, run `git pull --ff-only` and read this file again. Then run `git branch -a --no-merged HEAD`: newer documents may wait on a branch. This went wrong on 2026-12-26 (174 commits behind) and 2026-12-30 (17 behind: the owner got a list of finished work).

**Updated:** 2026-12-31 · **Current version branch:** `version/v0.6` (opened 2026-12-22) · **Older, closed:** v0.5 and before.
**State in one line:** all 30 levels in 6 biomes are in the game and approved; economy v2 is in; the onboarding is in; next are speed on the Redmi 12 and missing sounds.
**How to keep this file:** open work only. When something is done, delete it here (CHANGELOG and git keep it). Longer version with finished work: `git show 2a743066:docs/STATUS.md`.
**When the owner declares the project done:** open [POST-PROJECT-IMPROVEMENTS.md](POST-PROJECT-IMPROVEMENTS.md) and show its pending items.

## Now: open work
0. **Onboarding of new players** ([design ONB-R1..R27](specs/features/2026-12-30-onboarding-design.md)): approved by the owner and merged into v0.6 2026-12-31. **Open:** a look on the Redmi 12 (intro at 60 fps and its sounds, volumes in `introTime.ts`; the PUSH step; the two pages; the hint in the second run: Graphics drawn every frame, make textures if it drops frames; the back key: no handler in the game, it may leave the app). How: debug panel, "Start as a new player". Then delete the [plan](plans/2026-12-30-onboarding.md). Idea to ask: the menu music of everybody else also waits for the first touch in the app; `openFreely` could start it with Home.
1. **Economy v2 (design approved 2026-12-29).** Start at the [handoff](plans/2026-12-29-economy-v2-handoff.md); the [design ECO-R1..R34](specs/features/2026-12-29-economy-v2-design.md) wins over older research. Step 1 (rules, save v7, `session.economy`) is merged (2026-12-30) and changes nothing for the player. **Reviewed 2026-12-30:** the three questions are answered; asset list and order of mockups are in the [review](plans/2026-12-30-economy-v2-review.md). Step 2 is in ([plan](plans/2026-12-30-economy-v2-step2.md), parts A to E, with the remarks of the owner's first play); **played and approved by the owner, merged into v0.6 2026-12-30.** **Next:** part F of the plan (delete mockups and plans). **Open:** Redmi 12 (reveal with ten flying pieces, Home with the gift icon), Settings rows are 38 px high on small phones, native review of the new texts, a prize that cannot be written to a full storage is lost at restart (as everything today).
2. **Speed.** Order of work: [TECH-ISSUES section 0](TECH-ISSUES.md), steps 1-3 first (frame and mask, snake body, mango and orb). Last Redmi 12 numbers: L15 57, L20 59 fps. **Owed on the Redmi 12:** L25 (six monsters) and L30, biome change, GPU memory.
3. **Board art:** Task 8 of the [plan](plans/2026-12-28-board-art.md): the coverage test.
4. **Sounds** (state of every sound: [docs/sound/README.md](sound/README.md)): bomb, storm ring and hedge (L26-30) are built on `feat/obstacle-sounds` (AUD-R21) and wait for the owner's play, then merge into v0.6; gates, spikes and coconuts have none (decision after that play); synth tones still play for rot, tail snip and mango rain; voices of panda, pig and mangocat are missing. **Owed:** the owner listens to the music that makes room (AUD-R20, merged 2026-12-30) on the phone.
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
- 2026-12-31 (lead): onboarding merged into v0.6 (owner; 4662 tests and typecheck green); sounds of bomb, storm ring and hedge picked by the owner and built on `feat/obstacle-sounds`, checked in headless Chrome on L26, L27 and L30. Neither is pushed; the new sounds were not heard on a phone. The listening page is in the owner's Downloads (`nghe-thu-vat-can`): delete it after the merge.
- 2026-12-31 (lead, seven subagents): onboarding tasks 4 to 7 built on `feat/onboarding`, played in headless Chrome at three sizes beside the mockups. **Owner to look at:** "Tap anywhere to continue", which had no mockup. Not on a phone.
- 2026-12-31 (lead): onboarding designed with the owner, two playable mockups approved, tasks 1-3 of 8 built on `feat/onboarding`; the switch of the daily gift removed (v0.6). Suite (4454 tests) and typecheck green, 120 golden runs unchanged. `version/v0.6` and `feat/onboarding` pushed (owner). Not checked on a phone: Settings after the two removed rows.
- 2026-12-30 (lead, late): Reduce Motion removed (DECISIONS), reviewed and merged into v0.6; suite, typecheck and build green, Home, Settings, machine, run and death checked in Chrome with the setting of the phone on.
- 2026-12-30 (lead, night): the owner played economy v2; gift card, marble row, draw after the last landing, "Collect" and the colours of the break changed on `fix/economy-v2-feedback`; independent review, its findings fixed; 4529 tests and typecheck green; merged into v0.6, not pushed.
- 2026-12-30 (lead, evening): music makes room (AUD-R20) merged; economy v2 reviewed by Codex and agy, step 1 built and merged, mockup A made. Checks: 4381 tests, typecheck, build, L1 and L15 in Chrome, a version 6 save migrated in the real game. Not pushed.
- 2026-12-29 (lead): L21-25 and L26-30 merged and pushed; economy v2 designed. Older: `git log`.
