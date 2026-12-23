# Coins, marbles, skins and shop: research

**Date:** 2026-12-24. **Status:** research, not approved. No rule, number or code changed.
**Owner direction (2026-12-24):** no purchases with real money; players may watch ads for extra coins and marbles; coins and marbles can be exchanged; a won skin the player already owns needs a clear conversion.
**Not legal advice.** GDD §9 requires a DECISIONS entry and a fresh legal check before ads are added.

## Summary
1. **The content runs out too fast.** A casual player owns all 14 earnable skins after about 16 runs, a regular one after 7. Ads would shorten this further, so tune first and add ads second.
2. **Give each currency one job:** a marble is a turn on the machine, a coin is a free choice of skin.
3. **Exchange coins -> marbles only, at 40 coins per marble.** The machine already turns marbles into coins. Below 17.2 coins per marble the game prints money.
4. **Ads:** opt-in only, a small fixed reward, at most 3 a day. Decide the target age first: it decides most of the ad work.

## How the numbers were made
Two simulations used the real `rollShot` and `buySkin` code: one by a research agent (5,000 players per case) and a separate, simpler one by the lead (800 per case). They agree: 16 / 39 against 16 / 38 runs for a casual player. The rules are exact. **The players are assumptions:** 15 (casual), 34 (regular) and 73 (strong) mangoes per run, 5 to 8 runs a day. Only a playtest can replace them.

## Today
| Player | First skin | All 14 skins | 14 + 3 planned Epics |
|---|---|---|---|
| Casual | 1-2 runs | 16 | 38 |
| Regular | 1 | 7 | 17 |
| Strong | 1 | 4 | 8 |

(Median runs; the player buys the cheapest skin as soon as possible.)

- The GDD goal "first skin within 2-3 runs" is met.
- One marble returns 14.6 coins on average, and **17.2 once all 14 skins are owned** (Mystery then pays duplicate coins).
- A Mystery comes about every 17.4 marbles. The pity counter is rarely what gives a skin.
- After all Commons are owned, 74 % of Mysteries pay 25 coins, the same as a normal pocket: a "jackpot" that feels like nothing.
- When the set is complete, both currencies lose their use at the same time.

## Problems found in the current rules
| ID | Problem | Evidence |
|---|---|---|
| EC-01 | Two specs disagree about Mango Rain | MEC-009-R1: Rain mangoes count for marbles. MEC-006-R33 and the code: they do not. In bot runs, using Rain lowered the pay of a full clear by 16 % |
| EC-02 | The pity text can be untrue | The sheet says "A skin is guaranteed within 40 marbles", but if every skin of the rolled rarity is owned the player gets coins |

## Proposed tuning (to test, not final)
| Package | All 14 skins: casual / regular / strong | With 3 Epics |
|---|---|---|
| Today | 16 / 7 / 4 | 38 / 17 / 8 |
| **P1: 1 marble per 2 mangoes, 15 welcome marbles, Epic 4000** | 29 / 13 / 6 | 121 / 54 / 25 |
| P1 + daily gift of 5 marbles + 3 ads x 5 marbles | 20 / 11 / 6 | 80 / 44 / 23 |
| P2: 1 per 2 mangoes, 15 welcome marbles, pockets 5 / 15 coins | 36 / 16 / 8 | 108 / 48 / 22 |

**Proposal: start from P1.** It keeps the visible prizes (10 / 25 coins) and the published odds, and gives the Epics real weight. P2 makes every pocket look poorer. In both, the first skin still comes within 3 runs for at least 95 % of simulated casual players. The strongest levers are marbles per mango, prices and pocket amounts; pity and duplicate coins matter little.

Existing saves keep what they own. Show the new Epic price only when the first Epic ships, so nobody sees a price go up.

## Exchange
| Coins per marble | Result (buy a marble, shoot, repeat) |
|---|---|
| 12 or 15 | Endless coins |
| 17 | Still endless for most finished collections |
| 20 | No loop, but random skins become far cheaper than the shop prices |
| **40** | Safe, and close to the full value of a marble for a new player (39.6) |

- **Coins -> marbles: 5 marbles for 200 coins, once a day.** Without a cap, a casual player who always converts needs 234 runs for the full set in the agent's model, instead of 39. The tile must not look like the best deal.
- **Marbles -> coins: advised against.** Selling at 10 or less is always worse than shooting; above 17 it beats playing. Between them it only adds a second price to understand, and children who swap back and forth lose value without noticing. If the owner still wants it, 12 is the safe rate.
- A test must fail when a config change makes the price fall below the value of a marble.

## A skin the player already owns
1. If the rolled rarity still has an unowned skin, the player gets that one (as today).
2. If that rarity is complete but another is not, give an unowned skin of the other rarity. This makes the pity text true for longer. The sheet must then say so, because it changes the real rarity odds.
3. If everything is owned, pay **75 (Common) / 200 (Rare)**, a quarter of the shop price, and say "Already yours -> +75 coins". This raises the marble value to 20.8 coins, still below 40.

## Shop
The Shop tab opens the machine today, and skins are bought on the Skins tab. Keep one place for skins.

| Item | Decision | Why |
|---|---|---|
| Free marbles once a day | **First** | A reason to come back; no streak, no timer, nothing is lost by missing a day |
| 5 marbles for 200 coins | **First** | The exchange |
| "Choose a skin" link to the Skins tab | **First** | No second shop for the same thing |
| Rewarded ad tile | After tuning and policy answers | See below |
| Reward for completing a set; marble skins | Later | Gives coins and marbles a use after all skins are owned |
| Trails, board themes | Postpone | Trails weaken what makes a Rare special; themes can hide hazards |
| Rotating daily offers, streaks, countdowns | No | Pressure, and 14 skins are too few to rotate |

## Rewarded ads
- **Places:** Results ("+5 marbles") and one tile in the Shop. One shared limit of 3 a day, none in the first two runs, never a popup, never needed to open a prize.
- **Amount:** 5 marbles under P1. A 35 s ad (assumed length) takes as long as earning about 10 marbles with today's rules, or 5 under P1. Above that, watching pays a casual player better than playing.
- **Offline:** show the button only when an ad is loaded. Pay only on the "rewarded" event. Everything else must work without internet.
- **Code:** one small `AdProvider` interface (none, AdMob, portal SDKs). `@capacitor-community/admob` is a candidate for Android; its newest version needs Capacitor 9 and we use 8.5.2, so an 8.x version must be pinned.
- **Portals:** [Poki](https://sdk.poki.com/requirements) and [CrazyGames](https://docs.crazygames.com/requirements/ads/) allow only their own ads.

### Policy points to settle first
| Topic | What the rules say | Open question |
|---|---|---|
| Random rewards from ads | [AdMob](https://support.google.com/admob/answer/7313578?hl=en): allowed when the chance is disclosed before; opt-in; reward not transferable | Our reward is a fixed number of marbles. Link the odds sheet next to the button anyway |
| Paid random items | [Google Play](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en) and [Apple 3.1.1](https://developer.apple.com/app-store/review/guidelines/) require disclosed odds for purchases | Neither text mentions entries earned by ads |
| Simulated gambling | [Google Families](https://support.google.com/googleplay/android-developer/answer/9893335?hl=en) forbids it for children; Apple rates it 13+ | Whether a free pachinko-like machine counts. **The largest unknown** |
| Children | Mixed audiences need a neutral age screen, certified SDKs and non-personalised ads; Google can judge the audience by the art | Is the game 13+ or mixed? Our art is cute animals |
| Consent (EEA, UK, Switzerland) | A certified consent tool for personalised ads | What non-personalised ads need |

## Smallest version
1. **Rules (about a week):** P1, the owned-skin rule, EC-01 and EC-02, the exchange, the price safety test.
2. **Shop tiles (about a week):** daily gift, exchange, skins link.
3. **Playtest, then ads:** a fake ad button first, to see whether anyone uses it.

**Playtest, 5-10 people over at least 3 days:** can they say after two runs what marbles and coins are for? First skin within 3 runs? Does at least half buy a skin they chose? Do they start another run after the machine? Do some return the next day, and why? These are signals, not statistics.

## Owner decisions
1. One-way exchange (recommended) or two-way at 40 / 12?
2. P1 as the starting point? It makes earning slower than today.
3. Target age: 13+ or mixed? Answer the store rating questions before building ads.
4. EC-01: should Mango Rain mangoes pay marbles? (recommended: yes, so that using a skill never lowers the pay)
