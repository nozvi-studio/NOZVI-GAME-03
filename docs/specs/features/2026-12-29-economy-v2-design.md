# Economy v2: egg colours, shards, daily gift

**Status:** Approved by the owner 2026-12-29, the lead's four points in section 10 included. **IDs:** ECO-R1..R34. **Milestone:** v0.6 economy phase.
**Owner's rules and the numbers behind them:** [research, section 9](../../design/economy/2026-12-29-daily-check-in.md); audience 13+, no purchases (DECISIONS 2026-12-29).
Points marked **(lead)** were proposed by the lead and approved with the review.

## 1. Goal
Today an average player owns all 14 skins on day 2 and both currencies are useless afterwards. After this change (simulated, assumed players, agreed rules):

| Player | All 14 skins today | All 14 with v2, no Epic yet | First Epic / all 17 once 3 Epics exist |
|---|---|---|---|
| Light (1 run, 4 of 7 days) | day 27 | day 100 | 149 / 256 |
| Weak (4 runs a day) | 4 | 31 | 40 / 67 |
| Average (6 runs) | 2 | 18 | 16 / 31 |
| Strong (8 runs) | 1 | 9 | 10 / 16 |

Numbers for the odds 70 / 25 / 5 and the daily gift of ECO-R14 (owner 2026-12-30). A Rare and an Epic pack may be bought on the same day (ECO-R12); the owner accepts the faster pace until the playtest. The first skin comes in run 1 in every row. All numbers are for a playtest and live in `config/balance.json`.

**Not in scope:** Epic skins themselves, ads, a trade of coins for marbles, a counter for the 40-marble guarantee (owner refused), notifications, Mango Rain and marbles (EC-01, unchanged and still open).

## 2. Words
| Word | Meaning |
|---|---|
| Egg | What the Mystery pocket gives. Green = Common, purple = Rare, gold = Epic |
| Shards | Progress towards one Rare or Epic skin; kept per skin |
| "?" shards | One shared stock, exchanged for shards of any skin |
| Pack | 10 shards. **Every amount of shards is a whole number of packs**, so a skin never gets too many |
| Paying run | A run that ends by death or full clear (MEC-009-R2) |
| Open colour | A colour with at least one skin in `skins.list` that the player does not own |

## 3. Rules

### 3.1 Marbles
- **ECO-R1** 2 mangoes = 1 marble. The odd mango is kept for the next paying run (`mangoCarry`, 0 or 1). Replaces the rate of MEC-009-R1; quitting still pays nothing and keeps the carry as it was.
- **ECO-R2** A new save starts with 15 marbles and the guarantee count at 25 of 40, so the first egg comes at the latest with the 15th marble.
- **ECO-R3** While the player owns only the default skin, an egg is always green. With ECO-R2 every new player has a first skin after the welcome marbles.

### 3.2 Eggs of the marble machine
- **ECO-R4** Pockets, their odds and the 40-marble guarantee stay. The colour is drawn by weight: green 70, purple 25, gold 5 (owner 2026-12-30; was 60 / 30 / 10). Colours without any skin in `skins.list` are left out: until the first Epic ships the odds are green 73.7 %, purple 26.3 %.
- **ECO-R5** Prize:

| Egg | Colour is open | Colour is complete |
|---|---|---|
| Green | a random Common that is not owned | **160 coins** (20 % of the price of a Common) |
| Purple | 10 shards for the chosen Rare | becomes gold if gold is open, otherwise 10 "?" |
| Gold | 10 shards for the chosen Epic | 20 "?" |

- **ECO-R6 (lead)** At most 500 "?" are kept. If the "?" of an egg do not all fit, it pays coins instead: purple 200, gold 400.
- **ECO-R7** The result, colour included, is drawn and saved before any animation (as MM-R13).

### 3.3 Shards
- **ECO-R8** A Rare needs 80 shards, an Epic 200. The last pack unlocks the skin at once.
- **ECO-R9** Shards from eggs go to one Rare and one Epic: the skin whose pack was bought for coins last (`collect` in the save), otherwise the one with the most shards, then the first in shop order. After an unlock the entry is empty again. *(Owner 2026-12-30: there is no button to choose; the "Collect" mark said nothing to the player.)*
- **ECO-R10** Shards of other skins stay when the choice changes. Nothing expires.

### 3.4 Coins
- **ECO-R11** A Common costs 800 coins, whole. Rare and Epic skins cannot be bought whole.
- **ECO-R12** 10 Rare shards cost 600 coins, 10 Epic shards 1,200. **Each kind once per calendar day.** They go to the skin on the stage, which also becomes the chosen one.
- **ECO-R13** Exchange: 50 "?" = 10 Rare shards, 100 "?" = 10 Epic shards, for the skin on the stage, without a daily limit. An exchange does not change the chosen skin.

### 3.5 Daily gift
- **ECO-R14** The first paying run of a local calendar day gives the gift: coins and marbles take turns: 50 coins, 10 marbles, 100 coins, 15 marbles, 150 coins, 20 marbles; day 7 gives an egg (owner 2026-12-30, was 3 marbles + 30 coins a day). Then it starts again with day 1.
- **ECO-R15** A missed day changes nothing: 4 of 7 stays 4 of 7. No text says that something was lost; no countdown, no notification.
- **ECO-R16** The egg of day 7 is green while Commons are open. After that it is purple and follows ECO-R5 (so: Rare shards, then gold, then "?"). It never pays the 160 coins.
- **ECO-R17** The egg waits in the gift card on Home until it is opened there (`giftEggs` in the save; owner 2026-12-30, before: in the marble machine). Its prize is drawn when it is opened and does not touch the 40-marble guarantee. The reveal is the one of the machine, so it has to run outside the Marble screen.
- **ECO-R18 (lead)** A switch "Daily gift" in Settings, on by default. Off: no gift, no mark on Home, the progress is kept. It prepares for the EU proposal (research, section 4). The switch is in the Settings tab only, not in the Pause sheet. An egg that was earned before stays reachable: while one waits, Home shows the egg alone, without count and dot, and the card holds nothing else.

### 3.6 Days and the phone clock
- **ECO-R19** A day is the local calendar date of the phone, stored as a day number. The gift and each pack need a day later than the stored one.
- **ECO-R20** If a stored day is more than one day ahead of today (the clock had been set forward), it is set to today; the next day works normally. Setting the clock forward to cheat stays possible without a server and is accepted.

## 4. Screens
All built in the game on a branch, then the owner looks at them on the phone.

- **ECO-R21 Marble machine.** The Mystery pocket gets a new picture that promises no colour, and the hit shows the draw (owner 2026-12-30; look: [mockup](../../design/mockups/d4/economy-v2/pocket.html), one pearly "?" egg, P1 with M1; it runs through the colours and stops on the drawn one). The colours are drawn only when no marble runs any more, because one batch can hit several times (owner 2026-12-30): until then an egg that was hit waits as a mystery. Then all waiting eggs come forward in a row, turn together and stop one after the other in the order of the shots; after that they open one by one. The rays, ring and stars of a hit are white and hint at no colour. The colour is also written ("Rare egg"), so it does not depend on colour vision.
- **ECO-R22 Egg look.** The one egg picture is tinted through its mask, as the gold egg is today (MM-R65): green, purple, gold. Gold moves from Rare to Epic. The owner sees a comparison of tints first; new art comes only if the tint is not good enough.
- **ECO-R23 Reveal.** The egg breaks exactly as today, only in the colour of its tier (owner 2026-12-30): the flash, shell chips, confetti, stars, the light in the cracks and both ray fans have that colour, the ring is white (`tools/art/eggBreak.py`). A new skin: as today. Shards: no animal head; a puzzle piece with a part of the avatar of its skin, "+10", and the pieces fly to a counter "50 / 80" that counts up with every landing, like the marbles on Results (RES-MF) and the coins of the machine. A pack that completes the skin goes on into the normal skin reveal. "?" and coins fly to their counter the same way. The piece is one component: frame of the tier + avatar by skin id, so no skin needs art of its own. Look: [mockup B2](../../design/mockups/d4/economy-v2/shard-reveal.html), piece V2; below 32 px a plain piece.
- **ECO-R24 Ten marbles.** Eggs open one after the other as now (MM-R76). The total banner adds shards and "?".
- **ECO-R25 Odds sheet.** Pockets, the egg colours with their real odds, what each colour gives, "An egg is guaranteed within 40 marbles". This text is always true, which closes EC-02.
- **ECO-R26 Skins, locked Common.** As today: "BUY 800" or "Need n more".
- **ECO-R27 Skins, locked Rare or Epic.** The name is shown and the face stays a silhouette (owner 2026-12-30; changes META3-R11 for these two tiers). The silhouette is the bar: it fills from the chin up in the colour of the tier, between the ends of the drawing, and "50 / 80" with a piece stands on it (owner 2026-12-30, [mockup](../../design/mockups/d4/economy-v2/machine-and-skins.html) S2). A button "+10 for 600". States: can buy; too few coins ("Need n more"); bought today ("Back tomorrow", quiet, no countdown). With "?" in stock a second small button "50 ? -> 10". The tray shows a thin progress bar on such skins. No mark or button for the skin that collects (owner 2026-12-30, ECO-R9).
- **ECO-R28 Unlock by coins or "?".** The reveal of a bought skin (META3-R41) plays and the skin is equipped, as for a bought skin today.
- **ECO-R29 "?" stock.** Shown on Skins only while it is above 0, not in the shared coin and marble row.
- **ECO-R30 Results.** On the run that pays the gift one line "Day 4 of 7: +15 marbles", flying to the counters with the "+marble" flight (RES-MF). On day 7: "Your egg is waiting" with a button to the gift card. The MANGOES and marbles numbers show the new rate.
- **ECO-R31 Home.** One gift icon as in other games, with "4 / 7" and a red dot while something waits (owner 2026-12-30). A tap opens a card with the seven days, the egg on day 7; nothing opens by itself. Off with the switch of ECO-R18. After the egg of day 7 it says "7 / 7" until the next day. Several eggs open one after the other, each saved before it is shown. Look: [mockup C](../../design/mockups/d4/economy-v2/daily-gift.html), icon "calendar" on the right under the logo (H1). The card has the surface, outline and buttons of the other sheets (Pause, odds), not the colours of the mockup (owner 2026-12-30).
- **ECO-R32 Red dot of the Skin tab.** Lit when a Common can be bought or a pack can be bought today **(lead)**.

## 5. Data and code

### 5.1 Save version 7
| Field | Type | New save | Migration 6 to 7 |
|---|---|---|---|
| `mangoCarry` | 0 or 1 | 0 | 0 |
| `shards` | skin id -> number | `{}` | `{}` |
| `collect` | `{ rare, epic }`, id or null | null, null | null, null |
| `wild` | 0..500 | 0 | 0 |
| `packDay` | `{ rare, epic }`, day number | 0, 0 | 0, 0 |
| `giftStep` | 0..6 | 0 | 0 |
| `giftDay` | day number | 0 | 0 |
| `giftEggs` | integer | 0 | 0 |
| `marbles`, `pity` | as now | **15, 25** | unchanged |

**ECO-R33** Skins, coins, marbles and the guarantee count of existing players stay; they get no welcome marbles. Loading repairs bad values: unknown skins are dropped, shards of an owned skin are removed, amounts are rounded down to whole packs and capped below the full amount. The backup and the guard against a newer save stay. `settings.dailyGift` needs no version (missing = on).

### 5.2 Config
One section `economy` (type and checks: `src/core/economyBalance.ts`; the numbers live in `config/balance.json`): `mangoesPerMarble` (replaces `marbleMachine.marblesPerMango`), `welcomeMarbles`, `welcomePity`, `eggWeights` (replaces `marbleMachine.rarityWeights`; `duplicateCoins` goes), `eggCoins`, `eggWild`, `commonPrice` (replaces `skins.prices`), `shards` (`pack`, `need`, `packPrice`, `wildPrice`, `wildMax`), `dailyGift` (`steps`: coins and marbles per day; the egg comes on the day after the last one). The replaced keys are gone (step 2).
**ECO-R34** `parseBalance` refuses a config where a need, an egg amount or `wildMax` is not a whole number of packs, or where the guarantee cannot be reached with the welcome marbles.

### 5.3 Modules
| File | Change |
|---|---|
| `src/meta/shards.ts` (new) | Pure: add a pack, choose the target, buy a pack, exchange "?" |
| `src/meta/eggs.ts` (new) | Pure: draw the colour, open an egg. `EggPrize` = `skin`, `shards`, `wild`, `coins` |
| `src/meta/dailyGift.ts` (new) | Pure: gift of a day, clock rule, shared `laterDay` for the packs |
| `src/meta/marbleMachine.ts` | `rollShot` picks the pocket and calls `eggs.ts`; the `duplicate` reward goes |
| `src/meta/save.ts`, `skins.ts`, `settings.ts` | Section 5.1; `buySkin` refuses Rare and Epic |
| `src/session/session.ts` | New dependency `today()`; `buyPack`, `exchange`, `openGiftEgg`; `endRun` pays carry, marbles and gift in **one** save; `RunSummary.gift` |
| `src/game/dom/marble/`, `dom/reveal/`, `flow/marbleView.ts` | ECO-R21..R25 |
| `src/game/dom/characters/`, `flow/charactersView.ts` | ECO-R26..R29 |
| Results, Home, Settings, `flow/navModel.ts` | ECO-R30..R32, R18 |
| `src/debug/` | Odds and forced egg follow the colours; buttons for shards, "?", and "next day" |
| `src/game/i18n/` | New texts in 10 languages; nine provisional until a native review |
| `tools/economy/` | Simulated players on the real `src/meta` code |

**Blast radius (GitNexus, 2026-12-29):** `validated` CRITICAL (every start of the game), `createSession` HIGH (5 direct callers), `resolveMystery` LOW (3), `rollShot`, `buySkin`, `charactersView` LOW (1 each). The graph does not see `session.ts` using `rollShot` as a default value, nor users of the reward type. By search, 20 files name the reward, the egg weights or the prices: the plan must list all of them.

## 6. Errors
| Case | What happens |
|---|---|
| App closed during a reveal | The prize is already saved (ECO-R7) |
| App closed before the gift egg is opened | It is still waiting (ECO-R17) |
| Storage cannot be written | As today: the game goes on, nothing new |
| A skin is removed from `skins.list` later | Its shards are dropped at loading, the choice becomes empty |
| Double tap on a buy button | The second call sees today's day and is refused |

## 7. Tests
- Pure rules: every row of ECO-R5, both edges of the 500 limit, carry over several runs, the first egg green within 15 marbles for 1,000 seeds, unlock at exactly 80 and 200, refused second pack, clock set forward and back, day change around midnight and summer time.
- Odds: measured egg colours match the odds sheet, with and without an Epic in the list.
- Save: migration from a real version 6 save, damaged fields, newer save not overwritten.
- Session: gift and marbles in one write; quit gives neither; the egg of day 7 survives a reload.
- Screens: every state of ECO-R27 by click (happy-dom); the longest texts of all languages fit.
- The simulation is run again on the finished code. The medians must be within 10 % (at least one day) of the table in section 1; otherwise find the reason first.
- Phone: reveal with shards on the Redmi 12, at least the frame rate of today's reveal.

## 8. Order of building
1. **Rules, save, session.** Built 2026-12-30, not used by the game.
2. **Everything the player sees, on one branch** ([plan](../../plans/2026-12-30-economy-v2-step2.md)): the game switches to the new rules together with machine, reveal, Skins, "?" shards, daily gift, Results, Home and Settings.
3. Playtest with 5 to 10 people: mangoes per run, runs per day, first skin, "What made you open it today?". Then tune.

Epic parts are built and tested with a test-only skin list; they appear by themselves when the first Epic enters `skins.list`.

## 9. Documents to change with the build
GDD 7, 8.1 to 8.4 (marble rate, egg colours, prices, "reason to come back", save fields), MEC-009-R1, MEC-011-R2, R6, R11, R16, R17, marble machine spec (rarity, duplicates, odds text), MM-R64 and MM-R65 of the reveal spec, SKA-R18 (the machine never gives an Epic: now it gives shards).

## 10. Points of the lead, approved with the review
1. ECO-R6: coins instead of "?" when 500 are reached: purple 200, gold 400.
2. ECO-R17: the egg of day 7 is opened in the marble machine, not on Results. *(Replaced 2026-12-30: on Home.)*
3. ECO-R18: a switch for the daily gift in Settings.
4. ECO-R32: a red dot on the Skin tab when a pack can be bought today.
