# Shop, marbles, ads and Epic shards: research and joint proposal

**Status:** research for the owner, 2026-12-26; nothing is decided or built. **By:** lead with a research agent; challenged by Codex and by agy. The full analysis follows the joint verdict; where they differ, the verdict counts.

## Joint verdict
Codex recomputed the five main numbers and confirmed them. All agree: raising prices alone fails (the machine gives skins away), one-way trade, universal shards, remove the dead "Continue" button.

| | Today | Draft B | Codex | agy | **Joint proposal** |
|---|---|---|---|---|---|
| Marbles per mango | 1 | 1/2, rounded up | 1/2, remainder carried | same as Codex | **1/2, remainder carried to the next run** |
| Common / Rare price | 300 / 800 | 800 / 3,000 | 800 / 3,000 | 700 / 2,200 | **800 / 2,500** |
| Mystery: Common / Rare / 5 shards | 74 / 26 / 0 | 65 / 10 / 25 | as B | 55 / 15 / 30 | **60 / 12 / 28**, a bundle at least every 5th |
| Shards per Epic | none | 100 | 100 | 75 | **120** |
| Duplicate Common / Rare | 25 / 100 coins | 1 / 3 shards | as B | 2 / 4 shards | **2 / 4 shards** |
| Coins to shards, max 3 a day, after the set | none | 200 | as B | 150 | **200** |
| Trade: coins to 5 marbles, max 2 a day | none | 400 | 400, after all Commons | same as Codex | **400, after all Commons** |
| Ad: 5 marbles | none | 3 a day | 2 a day | 2 a day | **2 a day, from the third run on** |
| Mango Rain | pays no marbles | pays | only what fills the level bar | same as Codex | **only what fills the level bar** |

Why the lead mixes them: agy's softer Rare price and better jackpots shorten the longest wait for a new skin, where agy expects players to stop (about day 3); its 75 shards would make the first Epic come before the full set for 37% of average players, too easy for the owner's goal. With 120 shards that is 9%.

**Simulated medians** (model of section 2.2, 1,500 players per cell, no trade). r = runs, d = days.

| Player | | Set of 14 | First Epic | 3 Epics | Longest wait for a skin before the first Epic |
|---|---|---|---|---|---|
| Weak | no ads / ads | 77r 20d / 57r 15d | 95r 24d / 71r 18d | 217r 55d / 163r 41d | 22r / 16r |
| Average | no ads / ads | 34r 6d / 31r 6d | 43r 8d / 40r 7d | 109r 19d / 100r 17d | 10r / 9r |
| Strong | no ads / ads | 16r 2d / 16r 2d | 21r 3d / 20r 3d | 55r 7d / 53r 7d | 5r / 4r |

Today an average player has all 14 after 7 runs. The first skin still comes in run 1 (run 2 at the 90th percentile for weak players). The trade is not in these numbers; in draft B it changed the time to three Epics by about 5%.

**Ideas from the reviews worth keeping**
- The chosen Epic is a dark silhouette that fills with colour; at 120 the player presses "Awaken" (agy).
- One-time 5 shards for the first clear of each challenge level L5..L30, 30 in all (agy; not simulated).
- Longer life without prices: small goals per owned skin, stars on the challenge levels (agy). Parking lot.
- Missions instead of machine shards (5 per 50 mangoes, 15 a day): more predictable, less exciting. Codex and agy both keep the machine.

**Against earlier decisions**
- [Research of 2026-12-24](README.md), tuning P1 (1/2 marble, Epic 4000 coins, exchange at 40 coins per marble): the marble rate and the 15 welcome marbles stay. New: higher skin prices, shards instead of an Epic price, 80 coins per marble because a marble is worth more here. DECISIONS says nothing of the economy is decided yet.
- Owner, 2026-12-11: Mango Rain mangoes count 1 each for marbles. The code never did this. The proposal pays only those that fill the level bar, against endless farming: the owner confirms or keeps the old rule.
- Owner, 2026-12-24: ads may give coins and marbles, no real money. The proposal gives marbles only, for one clear offer.

**Limits:** mangoes per run, runs per day and time per mango are assumptions; test with 5-10 people before fixing numbers. Strong players still finish in about a week; only more content changes that. There is no Epic skin in the game yet, so shards wait for the first ones.

---

## Full analysis (draft before the reviews)

Date 2026-12-26. Read-only research; nothing in the repo changed. Paths are relative to the repo root. Labels: **[M]** measured, **[C]** computed exactly from config, **[S]** simulated, **[A]** assumed.
An earlier study exists, `docs/design/economy/README.md` (2026-12-24, not approved). This report repeats its main simulation independently (same result) and adds what it does not cover: strong price rises, Epic shards and their combination with ads and exchange.

## 0. Conclusion
1. **Raising prices alone hardly works.** With prices x100 an average player still owns all 14 skins after 12 runs instead of 7, because the marble machine gives skins away. The machine and marble income must change too.
2. **There is no real shop, no marble trade and no ad code today.** The Shop tab opens the marble machine. "Continue" on Game Over is an ad placeholder that does nothing.
3. **There is no Epic skin yet.** Only the price (2000) exists. The shard system can start cleanly with the first Epic, with nobody to compensate.
4. **Recommended: proposal B.** Average player: all Rares after 39 runs (today 7), first Epic after 47, three Epics after 116.

## 1. Current state

### 1.1 Sources and sinks
| Currency | Source | Sink |
|---|---|---|
| Marbles | Mangoes eaten x `marblesPerMango` (1), paid on death or full clear; quitting pays 0 (`src/session/session.ts:130`, `config/balance.json:337`) | 1 per shot (`src/session/session.ts:207-211`, `config/balance.json:334`) |
| Coins | Machine pockets of 10 / 25 (`config/balance.json:327-333`); duplicates, Common 25 / Rare 100 (`config/balance.json:336`, `src/meta/marbleMachine.ts:58-61`) | Buying skins (`src/meta/skins.ts:32`), nothing else |

Debug-only: free marbles and coins (`src/debug/saveSection.ts:54`). There is no daily gift, starting balance, full-clear bonus, trade or ad reward.

Mango Rain mangoes add score but no marbles: `eatRain` (`src/core/skills/mangoRain.ts:60-69`) does not touch `eatenInRun`.

### 1.2 Shop and ads
- Shop tab = marble machine (`src/game/flow/navModel.ts:36`). Skins are bought on the Skins tab (`src/game/dom/characters/actionFooter.ts`).
- Marble trade: **not built**; only proposed in the 2026-12-24 study.
- Ads: **no SDK, no code, no offer.** `package.json` has only Capacitor and Phaser as runtime dependencies; a search of `src`, `config` and the Android manifest found only the placeholder comment at `src/game/dom/overlays/deathCardOverlay.ts:31,104`.

### 1.3 Skins (`config/balance.json:242-318`)
| Tier | Skins | Price | How to get |
|---|---|---|---|
| Default | snake | free | owned from the start |
| Common (8) | ginger, pup, tuxedo, duck, frog, panda, fox, pig | 300 | coins or machine |
| Rare (6) | capy, hamster, mangocat, axolotl, otter, envcat | 800 | coins or machine |
| Epic (0) | none in config; koi, sprite, dragon are approved concepts (`docs/design/skins-research.md:59-61`) | 2000 | shop only when they ship |

Full set today: 8 x 300 + 6 x 800 = **7,200 coins**; with three Epics 13,200.

### 1.4 Machine odds
The **result is drawn first** by weight; the ball physics is then chosen to match it (`src/meta/marbleMachine.ts:22-41`). Aiming has no effect.

| Pocket | 10 | 25 | Mystery | 25 | 10 |
|---|---|---|---|---|---|
| Chance | 30% | 17.5% | 5% | 17.5% | 30% |

- Pity: the 40th marble in a row without a Mystery is forced to be one (`src/meta/marbleMachine.ts:32`).
- Mystery rarity: weights 70 / 25, so **73.7% Common, 26.3% Rare**. It gives a skin of that rarity that is not owned; if that rarity is complete, it pays duplicate coins. It never gives an Epic (`src/meta/marbleMachine.ts:46-60`).

### 1.5 Save
Version 6 (`src/meta/save.ts:7`). Economy fields: `coins`, `ownedSkins`, `equippedSkin`, `marbles`, `pity`, `marbleUnlocked` (`:17-20`). A result is saved before its animation, so closing the app does not allow a re-roll. The save is plain local storage: it can be edited, and there is no server.

### 1.6 Documents that do not match
| Document | Says | Code / config |
|---|---|---|
| MEC-009-R1 | Mango Rain mangoes pay marbles | They do not (MEC-006-R33 agrees with the code) |
| GDD 8.2, DECISIONS 2026-12-11 | Epic gets 5% of Mysteries and 200 duplicate coins when it ships | SKA-R18 and the code: the machine never gives an Epic |
| GDD 8.2 | x10 button after 50 marbles | Removed by MM-R1; hold to fire, 10 in flight |
| GDD 7 | Target formula with level and clear bonuses; "big marble bonus" for a clear | Only mangoes x 1 |
| GDD index | MEC-010 "to write / Proposed" | Machine is built (spec in `docs/specs/features/2026-12-10-marble-machine-design.md`) |
| MEC-011-R11 | Save version 4 | Version 6 |
| Odds sheet text (`src/game/i18n/en.ts:83`) | "A skin is guaranteed within 40 marbles" | Can be coins once that rarity is complete |
| GDD 9 | Coins and marbles are earned only by playing | Ads need this changed |

## 2. Numbers

### 2.1 One marble [C], checked with 2 million shots of the real `rollShot` [M]
- Without pity: 0.6 x 10 + 0.35 x 25 = 14.75 coins.
- With pity a Mystery comes every (1 - 0.95^40) / 0.05 = **17.4 marbles** (5.74% per marble).
- **14.64 coins per marble** while skins are missing (measured 14.636), plus the skins.
- **17.20 coins** once all 14 are owned (measured 17.201).

### 2.2 Player model
| | Weak | Average | Strong | Origin |
|---|---|---|---|---|
| Mangoes = marbles per run | 15 | 34 | 73 | [A], same as the 2026-12-24 study |
| Level reached from level 1 | about 5 | about 9 | about 15 | [C] from the quota 4 + floor((level-1)/3) and 15% golden mangoes |
| Coins per run (pockets only) | 220 | 498 | 1,068 | [C] |
| Seconds per mango | 5.5 | 4.5 | 4 | [A]; the GDD goal of 12-18 min for about 222 mangoes gives 3.2-4.9 |
| Runs per day | 4 | 6 | 8 | [A] |

Also assumed: 30 s overhead per run plus 0.5 s per marble; mangoes vary between runs (gamma, shape 3); every marble is shot at once; the cheapest missing skin is bought at once; every run starts at level 1.

**Evidence is thin.** Human data: two owner logs of 2026-11-04 (13 runs, best level 9; 3 runs, best level 2; `docs/PLAYTEST.md`). The planned 5-tester table is empty. The bot reports measure single levels, not whole runs. I ran 5 whole bot runs: 54-83 mangoes and level 12-16 when stopped at 20 minutes, no death. That confirms the mangoes-per-level figures (4-8), but the bot plays about 15 s per mango, so it says nothing about human time. The hard maps for levels 16-30 are being built now and will mostly affect strong players.

### 2.3 Today [S]
Median runs [10th-90th percentile] / days / play hours. The real `rollShot` and `buySkin` code gives the same runs as my model.

| Player | First skin | Half (7) | All 14 | First Epic at 2000 | 14 + 3 Epics |
|---|---|---|---|---|---|
| Weak | 1 [1-2] | 5 [3-7] / 2 d | 16 [11-21] / 4 d / 0.5 h | 23 / 6 d | 39 [32-45] / 10 d / 1.3 h |
| Average | 1 [1-2] | 3 [2-4] / 1 d | **7 [5-10] / 2 d / 0.4 h** | 10 / 2 d | 17 [14-21] / 3 d / 1.0 h |
| Strong | 1 [1-1] | 2 [1-2] / 1 d | 4 [2-5] / 1 d / 0.4 h | 5 / 1 d | 8 [6-11] / 1 d / 0.8 h |

### 2.4 Why a price rise alone fails [S]
Runs to all 14 skins:

| Change | Weak | Average | Strong |
|---|---|---|---|
| Today | 16 | 7 | 4 |
| Prices x3 (900 / 2400) | 22 | 10 | 5 |
| Prices x100 | 26 | 12 | 6 |

## 3. Problems
| # | Problem | Effect |
|---|---|---|
| 1 | The machine hands out whole Rares | Prices have a ceiling (2.4) |
| 2 | The set is complete in under an hour of play | Little reason to continue |
| 3 | Coins and marbles lose all use at the same moment | Both currencies are dead after the set |
| 4 | Once all Commons are owned, 74% of Mysteries pay 25 coins, like a normal pocket | The jackpot disappoints |
| 5 | Strong players finish four times faster than weak ones | Any fix must not punish weak players |
| 6 | Restarting at level 1 gives easy mangoes; a checkpoint start gives harder ones for the same pay | Starting lower may pay better; not measured |
| 7 | Mango Rain can lower the pay: Rain fills the level bar without paying | Skill use is punished |
| 8 | "Continue" does nothing when tapped | Looks broken; decide before release |

**No profit loop exists today**, because nothing converts coins to marbles. One would appear if marbles were sold below **17.2 coins** each. New-player pain is low: at least 99% have a skin within 3 runs.

## 4. Proposals
All three use the same structure; only the numbers differ.

### 4.1 Common rules
- **Marbles:** one per 2 (or 3) mangoes, rounded up. 15 welcome marbles; the first skin (always a Common) is guaranteed within 20 marbles.
- **Mystery** gives a Common, a Rare or an **Epic shard bundle** of 5. At least every 6th Mystery is a bundle.
- **Epics cannot be bought with coins.** The player picks which Epic to collect; X shards unlock it.
- **One shard type for all Epics (recommended).** Per-skin shards produce useless leftovers, and with three Epics luck would dominate. The screen can still show the chosen Epic's silhouette filling up.
- **Duplicates pay shards, not coins:** Common 1, Rare 3. This fixes problem 4.
- **Coins to shards** after the Common and Rare sets are complete, at most 3 shards a day. This gives coins a lasting use.
- When every Epic is owned, a shard pays 50 coins (or is kept for the next Epic).

### 4.2 Numbers
| | Today | A moderate | **B strong** | C very strong |
|---|---|---|---|---|
| Marbles per mango | 1 | 1/2 | **1/2** | 1/3 |
| Common / Rare price | 300 / 800 | 500 / 1,500 | **800 / 3,000** | 1,200 / 6,000 |
| Mystery: Common / Rare / shards | 74 / 26 / - | 60 / 20 / 20 | **65 / 10 / 25** | 70 / 5 / 25 |
| Shards per Epic | - | 40 | **100** | 120 |
| Coins per shard (max 3 a day) | - | 100 | **200** | 300 |
| 5 marbles cost (max 2 purchases a day) | - | 300 | **400** | 500 |
| Rewarded ad (max 3 a day) | - | 5 marbles | **5 marbles** | 4 marbles |

The bundle guarantee raises the real bundle share to 27% (A) and 30% (B, C). The odds sheet must show this. Pocket amounts, the 5% Mystery and the 40-marble pity stay.

### 4.3 Results [S]
Median runs / days, 1,000 players per cell (3,000 for B), no marble trade. **The first skin comes in run 1, at most run 2 for 90% of players, in every cell.** "All Rare" also completes the set of 14, because Commons are finished earlier.

| Player | | A: all Rare | A: 1 Epic | A: 3 Epics | **B: all Rare** | **B: 1 Epic** | **B: 3 Epics** | C: all Rare | C: 1 Epic | C: 3 Epics |
|---|---|---|---|---|---|---|---|---|---|---|
| Weak | no ads | 46 / 12 | 48 / 12 | 93 / 24 | **86 / 22** | **99 / 25** | **221 / 56** | 241 / 61 | 188 / 47 | 450 / 113 |
| | ads | 31 / 8 | 33 / 9 | 67 / 17 | **59 / 15** | **68 / 17** | **153 / 39** | 155 / 39 | 120 / 30 | 288 / 72 |
| Average | no ads | 21 / 4 | 23 / 4 | 49 / 9 | **39 / 7** | **47 / 8** | **116 / 20** | 110 / 19 | 86 / 15 | 211 / 36 |
| | ads | 19 / 4 | 19 / 4 | 44 / 8 | **34 / 6** | **41 / 7** | **103 / 18** | 94 / 16 | 74 / 13 | 182 / 31 |
| Strong | no ads | 10 / 2 | 11 / 2 | 25 / 4 | **19 / 3** | **23 / 3** | **59 / 8** | 52 / 7 | 42 / 6 | 109 / 14 |
| | ads | 10 / 2 | 10 / 2 | 25 / 4 | **18 / 3** | **22 / 3** | **57 / 8** | 49 / 7 | 39 / 5 | 103 / 13 |

- Spread for B, average, no ads (10th-90th percentile): all Rare 26-53 runs, first Epic 38-56, three Epics 104-130.
- Play time for B, average, no ads: 2.1 h, 2.5 h, 6.2 h. For C, three Epics: 11.1 h.
- **Sensitivity** (B at 80 shards): 30% fewer / more mangoes per run gives 56 / 31 runs to all Rare, against 39.
- **What matters most:** halving marble income doubles all times. 60 / 80 / 100 shards give 32 / 40 / 47 runs to the first Epic for an average player.

### 4.4 Marble trade
**Coins to marbles: yes.** Coin value of one marble, skins and shards included at their coin price [C]:

| | New player | Sets done, Epic open | Everything owned | Price per marble |
|---|---|---|---|---|
| A | 54 | 29 | 22 | 60 |
| **B** | **76** | **42** | **22** | **80** |
| C | 102 | 54 | 21 | 100 |

The price is never below the value in A and B, so there is no profit loop, even without a daily limit. In C it is about 2% below for a new player, but part of that value is skins, not coins, so it cannot repeat. The trade changes the time to three Epics by about 5% (B, average: 116 to 110 runs). **A weak player who always trades first needs longer for the set** (B at 80 shards: 112 runs instead of 87), so "Buy skin" should stay the prominent choice.

**Marbles to coins: advised against.** A marble shot returns 14.6 coins on average plus a chance of a skin. A sell price below that is a trap; above it, playing the machine makes no sense. If you want it anyway: at most 8 coins per marble, one sale of 10 a day.

### 4.5 Rewarded ads
| Point | Proposal |
|---|---|
| Offer | "+5 marbles", a fixed reward shown before the ad |
| Places | Results and one tile in the Shop, sharing one limit |
| Limits | 3 a day, none in the first two runs, never a popup |
| No ad or offline | Hide the button; everything else works without internet |
| Payment | Only on the SDK's "reward earned" event, saved before any animation |
| Not offered | Shards or Epics for ads, opening a prize, doubling a win |
| "Continue" (revive) | Separate decision: it changes a core rule and raises marbles per run. Until then hide the dead button |

Five marbles equal 10 mangoes in B, about 45 s of play for a 30-35 s ad (length assumed). Ads shorten B by about 31% for weak, 11% for average and 3% for strong players: they mostly help those who need it. Ten marbles per ad would cut the weak player to 122 runs; I would not start there.

### 4.6 Recommendation: B
It multiplies the time to the full set by about 5, keeps the first skin in run 1-2, makes an Epic harder than the whole Rare set, and still lets a weak player reach one in under a month. In C a weak player waits about two months for the Rares, too long for 14 skins.

What would change my mind:
- **Toward A:** testers call the machine stingy, stop before their third skin, or real runs give under about 10 mangoes.
- **Toward C:** real runs give over about 50 mangoes for typical players, or many more skins are coming.
- **Shard rules:** if only one Epic ships first, use 60 shards for it, or strong players finish everything in 3 days anyway.

**Limit of this approach:** strong players still finish B in 8 days. Price alone cannot fix that; new skins, daily goals or the parked leaderboard would.

### 4.7 Existing players
- Owned skins, coins, marbles and pity stay. No refund and no removal.
- Old marbles become worth more, which favours the player; no conversion.
- A rich player cannot jump to an Epic: 3 shards a day means at least 34 days for one by coins alone.
- Show shards and the new Mystery odds only when the first Epic ships. Until then use 65 / 10 weights scaled to 87% / 13% and keep duplicate coins. Simulated full set of 14 in this interim state, no ads: 65 / 30 / 15 runs for weak / average / strong (17 / 5 / 2 days). It is faster than B because every Mystery still gives a skin or coins.
- The game is not released on a store as far as the repo shows, so few players should be affected.

## 5. Constraints

### 5.1 Approved rules that change
| Rule | Change |
|---|---|
| GDD 7, MEC-009-R1 | Marble rate, rounding; settle Mango Rain (recommended: it pays, through its own counter, because `eatenInRun` also controls golden mangoes) |
| GDD 8.2, marble machine spec (MM-R6, MEC-010-R10..R12) | Mystery table, shards, first-skin guarantee, pity text |
| GDD 8.3, MEC-011-R2, SKA-R18 | Prices; Epic by shards instead of 2000 coins |
| DECISIONS 2026-12-11 | Duplicate coins 25 / 100 / 200 and "Epic 5%" replaced |
| MEC-011-R10 | "No other path adds coins" stays true with the one-way trade; false if marbles can be sold |
| GDD 9 | Ads need a DECISIONS entry and a fresh legal check |

### 5.2 Save version 7
New: `epicShards`, `epicTarget`, `mysteriesSinceShards`, `welcomeGiven`, `firstSkinDone`, and a day stamp with three counters (ads, trades, shards bought). Migration 6 to 7 sets zeros, keeps everything else, and gives no welcome marbles to existing players. The backup and newer-save guard already exist. The day limit uses the phone clock; if the clock goes back, keep the old stamp. A player who sets it forward can cheat; without a server that is acceptable.

### 5.3 Code and size (estimates, not measured)
| Part | Areas | Size |
|---|---|---|
| Rules, trade, shards, save | `src/meta/marbleMachine.ts`, `skins.ts`, `save.ts`, `src/session/session.ts`, `src/core/balance.ts`, config, simulation test | medium |
| Mango Rain counter | `src/core/skills/mangoRain.ts`, state types, golden tests | small |
| Machine: shard reveal, odds sheet | `src/game/dom/marble/`, `src/game/dom/reveal/` | medium |
| Skins tab: Epic progress | `src/game/dom/characters/`, `src/game/flow/charactersView.ts` | medium |
| Shop screen or tiles | new screen parts, `navModel.ts`, 10 languages | medium |
| Ads | small provider interface, AdMob on Android, none on web, consent | medium, plus store setup |
| Epic skins themselves | art, rig, tail, sound: not in config yet | large; **shards wait for this** |

GitNexus rates `rollShot` and `sanitizeSkins` CRITICAL, but it reports 370 direct callers for `rollShot`, including unrelated files; that looks like false links. The 2026-12-24 plan counted 2. The index is one commit old and I did not refresh it.
AdMob plugin: `@capacitor-community/admob` latest is 9.1.2 and needs Capacitor 9; the repo has 8.5.2. Versions up to 8.5.1 exist (npm registry, checked today); their compatibility is not tested.

### 5.4 Screens that need a mockup first
1. Shop: ad tile, trade tile, link to skins. 2. Skins tab: Epic with shard progress and "collect this one". 3. Machine: shard reveal and duplicate as shards. 4. Odds sheet. 5. Results: ad button.

### 5.5 Policy (official pages read 2026-12-26; not legal advice)
| Topic | Rule | For us |
|---|---|---|
| Rewarded ads | Clear opt-in, reward stated before, skippable, not transferable, no money; if the reward is random, its chance is shown before ([AdMob](https://support.google.com/admob/answer/7313578?hl=en)) | Fixed marbles fit. Marbles feed a random machine, so link the odds sheet beside the button to be safe |
| Full-screen ads | Limits do not apply to opt-in rewarded ads ([Play ads](https://support.google.com/googleplay/android-developer/answer/9857753?hl=en)) | Fine for a general audience |
| Random items | Odds must be shown before a **purchase** ([Play payments](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en)) | We sell nothing; keep showing odds |
| Children | Families-certified ad SDKs, no personalised ads, neutral age screen for mixed audiences, rewarded ads closeable after 5 s ([Families](https://support.google.com/googleplay/android-developer/answer/9893335?hl=en), [SDK rules](https://support.google.com/googleplay/android-developer/answer/12918983?hl=en)) | Much more work, and weaker ads, if children are a target |
| Simulated gambling | Not allowed in apps that target children (same Families page) | **Largest open risk:** the page does not say whether a free pachinko-like machine counts |
| Audience | Play may question a 13+ claim if the listing has "youthful animation or young characters" ([target audience](https://support.google.com/googleplay/android-developer/answer/9867159?hl=en)) | Cute animals make this real |

Not verified: whether AdMob's current SDK is on the Families list, content-rating results for the machine, consent rules for the EEA and UK, national loot box laws, web portal rules.

## 6. Benchmarks
| Game | Fact | Source | Strength |
|---|---|---|---|
| Subway Surfers | Characters by tokens: Tricky 3, Fresh 50, Spike 200, Yutani 500; by coins: 7,000 to 150,000 | [guide, 2026](https://powerupgaming.co.uk/2026/06/25/all-subway-surfers-characters-full-list-outfits-how-to-unlock/) | Third-party guide |
| Crossy Road | 100 coins for a random character that may be a duplicate; watching ads gives coins; about $1 million from rewarded ads | [Wikipedia](https://www.wikipedia.org/wiki/Crossy_Road), [Pocket Gamer](https://www.pocketgamer.biz/crossy-road-rakes-in-1-million-with-unity-video-ads) | Search summary only; old (2015) |
| Stumble Guys | Shards specific to each item, from wheels, offers and the pass | [help page](https://stumbleguys.helpshift.com/hc/en/4-stumble-guys/faq/119-what-is-the-shard-system/) | Search summary only; page no longer opens |
| Injustice 2 Mobile | 10 to 360 shards by star level | [guide](https://www.touchtapplay.com/injustice-2-mobile-how-to-unlock-more-characters-heroes/) | Search summary only; not a casual game |

100 shards is inside the range players already see. **Nothing solid found** on how fast free players earn shards, on daily ad limits, or on ad opt-in rates (vendor blogs disagree widely). The limit of 3 a day is my judgement.

## 7. Owner decisions
1. Proposal A, B or C?
2. Trade: coins to marbles only (recommended), or also selling marbles?
3. One shard type for all Epics (recommended) or shards per skin?
4. Target age: 13+ only, or children too? Needed before any ad work.
5. Mango Rain pays marbles? (recommended: yes)
6. "Continue": revive by ad later, or remove the button now?
7. When does the first Epic ship, and how many together?

Suggested order: B's marble rate, prices and Mystery weights first (interim rule in 4.7); a playtest with 5-10 people that records mangoes per run and seconds; then shop and shard mockups; ads last.

## 8. Reproduce
The model and its scripts are in the git-ignored folder `tmp/shop-rare-research/` until the numbers are decided.
