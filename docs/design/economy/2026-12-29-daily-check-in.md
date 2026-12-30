# Daily check-in: research and proposal

**Status:** research for the owner, 2026-12-29; nothing is decided or built. **By:** lead. Builds on [the joint proposal of 2026-12-26](2026-12-26-shop-and-shards.md) ("JOINT" below) and [the study of 2026-12-24](README.md).
Labels: **[M]** measured by others, **[S]** simulated by us, **[P]** primary text read, **[J]** judgement.

## 1. Conclusion
1. **Do not build it on today's economy.** An average player owns all 14 skins on day 2, a strong one on day 1 [S]. A gift on day 3 has nothing left to buy. Order: economy rules, then the check-in; it only lasts once Epics and shards exist.
2. **A card with 7 stamps that never resets**, not a streak that breaks. The owner asked for a daily streak on 2026-11-07; the card keeps its core (a visible row that fills up) and drops the punishment.
3. **The stamp comes from the first finished run of the day**, not from opening the app. It rewards playing and needs no pop-up on Home.
4. **Rewards: 3 marbles for stamps 1 to 6, a skin egg for stamp 7.** After the skin set is complete, stamp 7 pays an Epic shard bundle.
5. **A switch in Settings from the start.** An EU proposal of November 2026 asks for exactly that, and is stricter for minors (section 4).

## 2. What the evidence says
| Finding | Source | Strength |
|---|---|---|
| 38 of 40 top-grossing Korean games have daily login rewards | [Lee et al. 2025](https://arxiv.org/pdf/2504.10714) [P] | Shows it is common, **not** that it works; 13 of the 40 are MMORPGs |
| Making the streak easier to keep: day-14 retention +3.3 %, daily learners +1 % | [Duolingo 2020](https://blog.duolingo.com/improving-the-streak) | Company A/B test; a learning app, not a game |
| Weekend pause for the streak: 4 % more likely to return a week later, 5 % less likely to lose the streak | [Duolingo 2017](https://blog.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals) | Same |
| Betting game money on 7 more days: day-7 retention +14 % | same page | Same; it is a wager, not a gift |
| Showing a broken streak lowers further use (66 % against 58 % went on in one study); a repair option weakens the effect | [Silverman and Barasch 2023](https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions), [INSEAD summary](https://knowledge.insead.edu/marketing/consumer-streaks-are-motivating-key-keeping-them-alive) | Seven experiments, mostly simulated apps; we read summaries, not the paper |
| Players mostly like such rewards, but some call them "a chore" or an obligation, above all when missing out | [Frommel and Mandryk 2022](https://dl.acm.org/doi/pdf/10.1145/3549489), 178 players | Survey, no cause and effect |

**Not found:** any controlled experiment of a daily login reward in a casual game. Claims such as "+30 % retention" on blogs give no source. **We cannot promise a retention number.**

The study of 2026-12-24 said "no streaks" without a source. The evidence supports a softer version: a visible row helps, a *broken* row hurts.

## 3. Simulation [S]
Real `rollShot`, `resolveMystery` and `buySkin`, 1,500 players per cell. Median day on which all 14 skins are owned. JOINT = half a marble per mango, 15 welcome marbles, prices 800 / 2,500, Mystery weights 60 / 12, no Epics and no shards yet.

| Player (assumed) | Rules | No gift | 5 marbles a day | **Card: 6 x 3 + egg** | Same card, reset on a missed day |
|---|---|---|---|---|---|
| Light: 1 run, 4 of 7 days, 15 mangoes | today | 27 | 21 | 20 | 22 |
| | JOINT | 97 | 59 | **46** | 65 |
| Light average: 2 runs, 5 of 7 days, 34 mangoes | today | 5 | 5 | 5 | 5 |
| | JOINT | 17 | 15 | 14 | 15 |
| Weak: 4 runs every day, 15 mangoes | today | 4 | 4 | 4 | 4 |
| | JOINT | 14 | 12 | 11 | 11 |
| Average: 6 runs every day, 34 mangoes | today | 2 | 2 | 2 | 2 |
| | JOINT | 5 | 4 | 5 | 5 |
| Strong: 8 runs every day, 73 mangoes | today | 1 | 1 | 1 | 1 |
| | JOINT | 2 | 2 | 2 | 2 |

- **It helps the right people.** The gift is 38 % of the income of the light player under JOINT and 2 % for the average one. It does not speed up strong players.
- **A reset hits exactly the player we want back:** 65 days instead of 46 for the light player, no difference for those who play every day anyway.
- **The egg beats a flat gift of the same worth** for the light player (day 46 against 59): a card is worth about 35 marbles (18 + one Mystery, which comes every 17.4 marbles), and so are seven flat gifts of 5. The egg always gives a missing skin.
- **Limit:** without Epics the average player completes the set on day 5, before the first card is full. JOINT with shards puts the first Epic at day 8 and three Epics at day 19 (no ads, 2026-12-26 study); only then does a weekly card have weeks to run. The shard version of stamp 7 is not simulated.
- Mangoes per run and runs per day are assumptions. The simulation says how fast players progress, **not** whether they return.

## 4. Rules and law (not legal advice)
**EU Digital Fairness Act**, proposal COM(2026) 1100 of 11 November 2026, [text](https://commission.europa.eu/document/0575d59f-554f-4a9e-b54b-e6b717175809_en) [P]. Not law; it may change; it would apply 12 months after entering into force.
- Article 17(1)(c): products designed so that they foreseeably encourage excessive use must let users switch off "features incentivising engagement at regular times or with greater frequency, including through penalties or loss of benefits". A daily card may count **even without a reset**; a reset is named explicitly. It applies whatever the size of the company; small ones only get milder penalties (recital 88).
- Article 17(1)(b): the same for notifications the user did not cause. So: no reminder notifications.
- Article 15 (odds, switch, ban for minors) covers only random rewards paid with money or with bought currency. The marble machine is outside it as long as nothing is sold.
- Recital 66: such engagement features "should not be available to minors" in games, under the separate EU KIDS Act. We could not open that text. A law firm expects "daily streaks and login rewards" to be unavailable to minors, and every player to count as a minor until shown to be an adult ([MoFo, 17 December 2026](https://www.mofo.com/resources/insights/261217-game-changer-eu-digital-fairness-act)).

**For us:** the card must be removable by one config switch, and nothing else may depend on it.

### 4.1 Audience 13+, marble machine stays, no purchases (owner, 2026-12-29)
The owner first wanted children included, then chose **13+** to keep the machine, and **no in-app purchases** to offset it. The table shows why; the "Effect" column is for an audience that includes children under 13.

| Topic | Rule | Effect |
|---|---|---|
| **Marble machine** | Google Families lists "Apps that include real or simulated gambling" as a violation ([policy](https://support.google.com/googleplay/android-developer/answer/9893335?hl=en)) and does not define the term. Apple describes simulated gambling as betting without real money and rates it 13+ or 18+ ([ratings](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/), read as a summary) | **The largest risk of the whole game.** Nobody names a free pachinko-like machine. Ours spends a marble on a random result that is drawn before the ball moves, so a reviewer may see it as gambling |
| Daily card | PEGI since June 2026: rewards for returning at least 7, punishing a missed day at least 12 ([PEGI](https://pegi.info/what-do-the-labels-mean), read as a summary; [Reed Smith](https://www.reedsmith.com/articles/pegi-launches-interactive-risk-categories-overhauls-age-ratings-for-loot-boxes-in-game-spending-and-communication-features/)) | A card without a reset, not a streak |
| Rewarded ads | Families: closeable after 5 seconds, no personalised ads, only certified SDKs | Possible on Google Play, weaker income. Apple's Kids Category mostly excludes ads from others |

With 13+ the Families policy no longer applies. What is left:
- **Apple** may still call the machine simulated gambling: its definition is betting "without using real money", so having no purchases does not settle it. Infrequent is 13+, frequent is 18+ (Australia R 18+ from infrequent on). The machine is used after most runs. Answer the rating questions truthfully before the release; change the machine only if the result is 18+.
- **Google** can reject a 13+ app whose store listing looks made for children ("youthful animation or young characters", [target audience](https://support.google.com/googleplay/android-developer/answer/9867159?hl=en)). Icon and screenshots need care.
- **No purchases** keeps us outside the rules for paid random items (Apple "loot boxes", PEGI, EU Article 15).
- 16+ was looked at and dropped: it changes none of these points and loses players of 13 to 15.
- A visible counter for the 40-marble guarantee was proposed and **refused by the owner** (2026-12-29). EC-02 (the guarantee text can be untrue) stays open.

## 5. Options
| | A. Flat gift | B. **Stamp card, no reset** | C. Streak with reset | D. Daily challenge run |
|---|---|---|---|---|
| What | 5 marbles once a day | 7 stamps, one per day played | Reward grows, a missed day starts over | One fixed board a day, a small bonus |
| Reason to return | Weak | A visible goal | Strong while it lasts, then a reason to quit | Something new to play |
| Missed day | Nothing lost | Nothing lost | Everything lost | Nothing lost |
| Legal risk (EU) | Low to medium | Low to medium | High | Low to medium |
| Work | Small | Small to medium | Same as B | Medium to large (rules, fairness, results) |

**B now, D later.** D fits the owner's decision of 2026-11-10 best ("players return for challenges and skins"), but it needs its own design. B can carry it later: the stamp could come from the challenge.

## 6. Proposal B in detail
- **CHK-1** The first run of a local calendar day that ends by death or a full clear gives one stamp. Quitting gives none (as for marbles, MEC-009-R2).
- **CHK-2** Stamps 1 to 6: 3 marbles each. Stamp 7: a Mystery that gives a skin the player does not own (`resolveMystery`, mode `skin`); the pity counter does not change. The card then starts again.
- **CHK-3** All skins owned: stamp 7 gives 5 Epic shards. Until shards exist it pays 15 marbles.
- **CHK-4** A missed day changes nothing. No text ever says that something was lost, no countdown, no buying or watching an ad for a missed day.
- **CHK-5** Results shows the card for a moment and the marbles fly to the counter like today's "+marble" flight. Home shows a small "4/7" mark, no pop-up.
- **CHK-6** A switch in Settings hides the card. No notifications.
- **CHK-7** Clock: a stamp needs a later day than the last one. If the saved day is more than one day ahead of the phone (the clock had been set forward), it is set to today. Setting the clock forward to cheat is possible without a server and accepted.

**Cost in code (GitNexus, 2026-12-29):** save version 7 with two fields (stamps, last day) and one setting. `validated` in `save.ts` is rated CRITICAL (1 direct caller, but every start of the game goes through it), so the migration needs its own test. `createSession` is HIGH (5 direct callers): `endRun` pays the stamp in the same save as the marbles. `resolveMystery` is LOW. Also: one pure file in `src/meta/`, Results, a mark on Home, texts in 10 languages. If the economy rules are built first, both share one save version.

## 7. Order of work
1. Economy rules of JOINT that need no Epic (marble rate, prices, weights, duplicates).
2. Playtest with 5 to 10 people that records mangoes per run and runs per day; the simulation is run again with real numbers.
3. First Epic with shards.
4. Check-in B: brainstorming, mockup in the game, build.
5. Later: the daily challenge.

A test with 5 to 10 people cannot prove retention. Ask: "What made you open it today?" and count stamps per week.

## 8. Owner decisions
1. Card without a reset (recommended) or a real streak?
2. Stamp for the first finished run (recommended) or for opening the app?
3. ~~Target age~~: 13+, the machine stays, no purchases (owner, 2026-12-29), see 4.1.
4. ~~The JOINT numbers~~: accepted as the starting point for a playtest (owner, 2026-12-29); not final.
5. Wait for the first Epic, or ship the card with the economy rules, knowing it runs dry after the 14 skins?

## 9. The owner's direction (2026-12-29) and skin shards
**Owner:** the daily gift is coins and marbles; every 7th day gives one **green egg** (a Common skin). Eggs have three colours: **green Common, purple Rare, gold Epic**. Under consideration: skins in shards, unlocked when complete, and then perhaps no direct sale.

Simulated with 3 Epics that do not exist yet, half a marble per mango, 15 welcome marbles, egg colours 60 / 30 / 10, gift 3 marbles + 30 coins, 1,500 players per cell. Shards per skin 10 / 25 / 100, per egg 5 / 5 / 10. **Example numbers, not tuned.** An egg whose colour is complete gives the next colour.

| | First skin in run: average (weak) | First Epic, average | Coins without use, average |
|---|---|---|---|
| A. All skins in shards, random skin, nothing sold | 6 (13) | day 12 | 20,300 |
| B. As A, the player picks the skin | 6 (12) | day 10 | 20,300 |
| C. Common whole, Rare and Epic in shards, nothing sold | 1 (1) | day 8 | 18,300 |
| **D. As C; coins buy Commons (800) and shards (Rare 100, Epic 200, 3 a day)** | **1 (1)** | **day 6** | **4,700** |

- **Commons stay whole.** In shards the first skin moves from run 1 to run 6, or 13 for weak players; the GDD goal is 2 to 3 runs.
- **Rare and Epic in shards, not sold whole: agreed.** But coins must buy shards: skins are the only use of coins, and a daily gift of coins would be worth nothing otherwise.
- **The player picks the skin the shards go to**, so there are no useless leftovers.
- **The weekly green egg comes too late in its plain form:** 84 to 100 % of them arrive after all 8 Commons are owned (C; every player type). So a green egg must turn purple, then gold, once its colour is complete.
- D is too fast with these numbers; more shards per skin or fewer per egg slow it down.
- Today there is one egg picture, and gold marks a Rare (MM-R65). Three colours need a green and a purple look, and gold moves to Epic.

**Owner, 2026-12-29:** a missed day keeps the progress; proposal D, with a green egg turning purple, then gold, when its colour is complete.

### 9.1 Numbers for the playtest
**Owner's prices (2026-12-29), these count:** Commons 800 coins as proposed; **10 Rare shards for 600 coins, 10 Epic shards for 1,200 coins, each once a day**. The table below is the lead's first proposal (400 / 1,000), kept for comparison. Effect of the owner's prices (2,000 players per row):

| Player | 6 Rares | First Epic | All 17 | Coins left at the end |
|---|---|---|---|---|
| Light | day 103 (was 91) | 137 (125) | 219 (204) | 630 |
| Weak | 21 (19) | 28 (26) | 45 (42) | 770 |
| Average | 9 (7) | 11 (9) | 16 (14) | 9,100 |
| Strong | 4 (3) | 5 (4) | 7 (6) | 21,000 |

- The longest wait for a new skin does not grow. The daily limit on Rare shards slows only average and strong players; without it they have 3,600 and 11,600 coins left.
- A marble is now worth up to 84 coins (only Epics open), so a later trade of coins for marbles must cost more than the 80 a marble of the older proposal, for example 500 coins for 5.

**First proposal:**
| | Common (green) | Rare (purple) | Epic (gold) |
|---|---|---|---|
| Needed | whole skin | **80 shards** | **200 shards** |
| One egg gives | 1 skin | 10 shards | 10 shards |
| Price | 800 coins a skin | **10 shards for 400 coins** | **10 shards for 1,000 coins, once a day** |
| Whole skin by coins alone | 800 | 3,200 | 20,000, at least 20 days |

Egg colours in the machine 60 / 30 / 10. Half a marble per mango. 15 welcome marbles, in which the first egg is certain and green (the guarantee counter starts at 25 of 40). Daily gift 3 marbles + 30 coins; on the 7th day the egg instead.

Median day, 2,000 players per row, 3 Epics assumed; 10th to 90th percentile in brackets:

| Player | First skin | 8 Commons | First Rare | 6 Rares | First Epic | All 17 | Longest wait for a skin before the first Epic |
|---|---|---|---|---|---|---|---|
| Light (1 run, 4 of 7 days) | run 1 | 19 | 27 | 91 | 125 (109-143) | 204 (183-227) | 20 runs |
| Weak | run 1 | 4 | 6 | 19 | 26 (23-29) | 42 (38-45) | 27 runs |
| Average | run 1 | 2 | 2 | 7 | 9 (8-10) | 14 (13-16) | 14 runs |
| Strong | run 1 | 1 | 1 | 3 | 4 (3-4) | 6 (5-7) | 7 runs |

- **Sensitivity, average player, first Epic / all 17:** 30 % fewer mangoes day 12 / 20, 30 % more day 7 / 12; Rare 50 and Epic 150 day 6 / 11; Rare 100 and Epic 300 day 12 / 20 with a wait of 22 runs (weak: 41).
- Without an Epic the average player owns all 14 on day 6 and has nothing to collect then. The first Epics matter more than any number here.
- A bigger gift (5 marbles + 50 coins) moves the light player from day 125 to 107 for the first Epic and changes nothing for the others.
- A marble is worth at most 72 coins (only Epics open), below the 80 coins of a possible later trade (400 coins for 5 marbles), so that trade makes no endless loop.

### 9.2 When every skin is owned: "?" shards (owner's idea, 2026-12-29)
**Owner:** not every egg may give 10 "?" shards; the prize follows the worth of the egg. A **green** egg without a Common to give pays **160 coins** (20 % of the price of a Common); purple and gold keep their shards.

Lead's reading and proposal, **agreed by the owner 2026-12-29** (third column; gold gives 20; the gift counts after the first finished run of the day). Design: [economy v2](../../specs/features/2026-12-29-economy-v2-design.md):
- With every skin owned: purple gives 10 "?", gold gives 20 "?" (a gold egg is worth more). One kind of "?" shard; **5 "?" = 1 Rare shard, 10 "?" = 1 Epic shard**; at most 500 are kept (100 Rare or 50 Epic shards), then the egg pays coins. An average player needs about 17 days for 500, a weak one 53, a strong one 6.
- With all Commons owned but Rares or Epics missing, the owner's rule meets the earlier one "green turns purple". Simulated with the owner's prices, 1,200 players per row, day of the first Epic / of all 17 skins / longest wait in runs:

| Player | Green always turns purple | Green always pays 160 coins | **Machine pays 160 coins, the weekly egg turns purple** |
|---|---|---|---|
| Light | 137 / 219 / 20 | 214 / 373 / 34 | **182 / 306 / 28** |
| Weak | 28 / 45 / 27 | 42 / 72 / 35 | **40 / 67 / 35** |
| Average | 11 / 16 / 13 | 20 / 32 / 24 | **20 / 31 / 23** |
| Strong | 5 / 7 / 7 | 9 / 14 / 15 | **9 / 14 / 15** |

- The third column was chosen: the collection lasts about twice as long for average and strong players, and the 7th day is never a small prize.
- Price of it: longer waits for weak players, and an average player ends with about 37,000 unused coins. If a playtest confirms this, allow two shard packs a day.

## 10. How to repeat the first simulation
Player: mangoes per run from a gamma distribution (shape 3) around the mean, the half marble is carried over, every marble is shot at once, the cheapest missing skin is bought at once. The gift counts from the first visit after the first run, before that day's runs. The egg is worth 17.4 marbles in the income shares. Stop at 15 owned skins. "First skin within 20 marbles" of JOINT is **not** modelled, so weak players may look slower at the start than they would be. The no-gift column agrees with the 2026-12-26 study where the rules are the same (16 / 7 / 4 runs today).
