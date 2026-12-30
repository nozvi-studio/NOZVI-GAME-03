# Economy v2: handoff

**For:** the team that builds it. **State, 2026-12-29:** rules and design approved by the owner; **no game code written**; no detailed task plan yet. Branch with all documents: `docs/daily-check-in` (from `version/v0.6`).

## 1. Read in this order
1. `AGENTS.md`: rules of the repository (English files, tests before a commit, GitNexus, branches, clean-up).
2. [Design ECO-R1..R34](../specs/features/2026-12-29-economy-v2-design.md): **what to build. It wins over every other document.**
3. [Research](../design/economy/2026-12-29-daily-check-in.md): why; section 4 (law, age), section 9 (numbers). Sections 6 to 8 are earlier proposals, replaced by the design.
4. `docs/DECISIONS.md`, entry "2026-12-29 - Audience 13+".

## 2. The rules in short
| Topic | Rule |
|---|---|
| Marbles | 2 mangoes = 1 marble, the odd one is kept; a new player gets 15 |
| Eggs | green 70 / purple 25 / gold 5 (owner 2026-12-30); gold only when an Epic is in the list; the first egg is green |
| Common | whole, from a green egg or for 800 coins; a green egg with nothing to give pays 160 coins |
| Rare | 80 shards; purple egg 10; 10 for 600 coins, once a day |
| Epic | 200 shards; gold egg 10; 10 for 1,200 coins, once a day |
| All owned | purple 10 "?", gold 20 "?"; 50 "?" = 10 Rare shards, 100 "?" = 10 Epic shards; at most 500, then coins (200 / 400) |
| Daily gift | with the first finished run of the day: 50 coins, 10 marbles, 100, 15, 150, 20 in turn; day 7 an egg (green, or purple when all Commons are owned); a missed day loses nothing |

**Decided by the owner, do not reopen:** 13+; no in-app purchases; the marble machine stays; no counter for the 40-marble guarantee; prices; no reset of the 7 days.
**Not decided:** ads, a trade of coins for marbles, whether Mango Rain pays marbles (EC-01), which Epic comes first. Ask the owner; do not build them.

## 3. Advice for the plan
Write a plan per step with the `writing-plans` skill and let the owner approve it. Branches from `version/v0.6`, for example `feat/economy-rules`.

**Step 1 can be purely additive.** Put the new rules beside the old ones and change nothing the player sees, so it can be merged early:
- new `src/meta/eggs.ts`, `shards.ts`, `dailyGift.ts`; save version 7 with the new fields; new config keys beside the old ones; session methods without a caller;
- `rollShot`, `rarityWeights`, `duplicateCoins`, `marblesPerMango`, the old prices and the 15 welcome marbles change only in step 2, together with the screens. Until then the machine cannot show shards.

**Steps 2 to 4** as in section 8 of the design: machine and Skins; daily gift; "?" shards.

## 4. Where the code is
| What | Where | Note |
|---|---|---|
| Payout of a run | `src/session/session.ts`, `endRun` | One `persist` for score, energy and marbles: carry and gift go into the same call |
| A shot | `session.shoot()` -> `deps.shots ?? rollShot` | GitNexus does not show this use of `rollShot` |
| What a Mystery gives | `src/meta/marbleMachine.ts`, `resolveMystery` | Also called by the debug build |
| Save | `src/meta/save.ts`: `MIGRATIONS[6]`, `defaultSave`, `validated` | `validated` is CRITICAL: every start of the game |
| Config types and checks | `src/core/balance.ts`: `Balance`, `SPEC`, `parseBalance` | `src/core` and `src/meta` must not import each other (`tests/architecture/layers.test.ts`) |
| Date | `SessionDeps.now()` gives milliseconds | `Date` is forbidden in `core`, `meta` and `session` (`docs/ARCHITECTURE.md`): add a `today()` dependency, made in `BootScene.ts` |
| Reveal | `src/game/dom/reveal/`, entry `openReveal`; type `RevealCard` | The duplicate coins (`duplicateCoins.ts`) are the model for eggs that pay coins |
| Gold egg by tint | `revealView.ts`, `createEgg` | Today for every tier above Common |
| Several eggs in a row | `dom/marble/eggQueue.ts`, `mysteryReveal.ts`, `seriesModel.ts` | |
| Skins screen | `src/game/flow/charactersView.ts` (pure), `dom/characters/actionFooter.ts`, `skinActions.ts`, `trayTiles.ts` | |
| Odds text | `dom/marble/oddsSheet.ts`, `src/game/i18n/en.ts` (`marble.odds.*`) | 10 languages |
| Debug | `src/debug/shots.ts`, `oddsSection.ts`, `odds.ts` | Uses `resolveMystery` and the egg weights |

These 20 files name the reward, the egg weights or the prices: `src/core/{balance,skinProfiles}.ts`; `src/meta/{index,marbleMachine,skins}.ts`; `src/session/session.ts`; `src/debug/{odds,oddsSection,shots}.ts`; `src/game/flow/marbleView.ts`; `src/game/dom/marble/{marbleTurn,mysteryReveal,oddsSheet,seriesModel}.ts`; `src/game/dom/reveal/{revealSequence,revealSounds,revealText,revealTypes,revealView,stagePerformance}.ts`.

## 5. Tests that will speak up
- Save version 6 is written into tests: `tests/meta/save.test.ts` (four places), and files that name the version: `tests/qa/marble-s5-payout.qa.test.ts`, `tests/qa/p1-task2-meta.qa.test.ts`, `tests/qa/task6-save.qa.test.ts`, `tests/support/boot.ts`.
- `tests/meta/marbleMachine.test.ts` and `tests/session/marble.test.ts` describe the old Mystery and a new save with 0 marbles: change them with step 2, on purpose, not to make them pass.
- Helpers: `loadBalance` (`tests/support/balance.ts`), `EPIC_FIXTURE` (`tests/support/skins.ts`) for a list with an Epic, `grantMarbles` (`tests/support/grantCoins.ts`).
- On Windows: `npx vitest run --configLoader native --pool threads --maxWorkers 2 <path>`.

## 6. Simulation
`node tools/economy/simulate.mjs` (a few seconds) repeats the agreed rules and gives the table of section 1 of the design. The finished game code must give the same medians within 10 % (at least one day). The players in it are **assumptions**; a playtest with 5 to 10 people must replace them. It does not model "?" shards.

## 7. Open risks
1. **No Epic skin exists.** An average player still owns everything on about day 16. The first Epic matters more than any number.
2. **Apple may rate the machine as simulated gambling** (13+ or 18+). Answer the questions truthfully before the release. PEGI was read only as a summary.
3. **The EU proposal** on daily rewards (COM(2026) 1100) is not law yet: check it again before the release.
4. **Egg colours by tint** may not look good enough: show the owner a comparison before building the rest of the reveal.
5. Average players end with about 37,000 unused coins in the simulation. If the playtest confirms it: two packs a day.
