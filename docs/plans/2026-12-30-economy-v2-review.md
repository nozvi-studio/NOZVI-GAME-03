# Economy v2: review before the plan

**Status:** the owner agreed to all three pieces of advice in section 1 (2026-12-30); the design is changed. **Date:** 2026-12-30. **Reviewed:** the [design ECO-R1..R34](../specs/features/2026-12-29-economy-v2-design.md) and the [handoff](2026-12-29-economy-v2-handoff.md) at `7f7fa777`.
**By:** Codex (rules, save, code), agy (screens, assets), the lead (checked the main claims in code, pictures and the simulation). Points marked *(not measured)* come from reading CSS, not from a browser.
The design stays the source of truth. Nothing here changes a rule until the owner agrees; then the design is changed and this file only keeps the plan input.

## 1. For the owner
| # | Question | Why it comes up | Lead's advice |
|---|---|---|---|
| Q1 | May a locked Rare or Epic show its **name**? | Today a locked skin is a black shadow named "???" (META3-R11), but ECO-R9 asks the player to choose which one to collect | Show the name, keep the face secret; the shadow fills with purple or gold |
| Q2 | Is a faster pace fine once Epics exist? | The simulation bought no Epic pack on a day whose Rare pack was used up; ECO-R12 allows both. Corrected: section 2 | Keep the prices, tune after the playtest |
| Q3 | "?" shards: build stock and exchange in step 2 instead of step 4? | The machine pays them from step 2; players who own everything would collect something they cannot see or use | Yes; step 4 disappears |

## 2. Corrected simulation (3 Epics assumed, 1,200 players per row)
| Player | First Epic: approved table / corrected | All 17: approved / corrected | Coins left: script / corrected |
|---|---|---|---|
| Light | 182 / 183 | 306 / 307 | 480 / 480 |
| Weak | 40 / 40 | 67 / 67 | 725 / 735 |
| Average | 20 / **14** | 31 / **27** | 36,550 / **15,390** |
| Strong | 9 / 8 | 14 / 13 | 68,835 / 56,050 |

Without an Epic nothing changes. The only edit: in `spend`, take the first tier that is open, not yet bought today and affordable. Also different from the rules: with all Epics complete a gold egg gives Rare shards in the script, 20 "?" in ECO-R5. A weekly egg that is never opened moves the light player from day 307 to 393 for all 17 (Codex, not repeated by the lead), so the waiting egg must be easy to see.

## 3. To settle in the plan (lead's calls, no rule changes)
1. **Welcome marbles.** `defaultSave()` also serves migration, damaged saves and missing fields, and `src/game/main.ts` loads and may write the save before a session exists. Keep its defaults at 0 / 0; give 15 / 25 only when no save exists; switch it on in step 2. A save made during step 1 counts as an existing player (ECO-R33).
2. **Egg result.** A shot is either a coin pocket or an egg with rolled colour, final colour and prize. A green egg that pays 160 coins must not look like a coin pocket. The session saves only coins, skins, marbles and pity today: shards and "?" have to be added there.
3. **File limits.** `src/core/balance.ts` is at its limit of 319 lines and `src/session/session.ts` has 21 lines left: the first task moves economy checks and economy commands into their own files.
4. **Config.** Old and new keys can stand side by side, except `skins.prices.common`: it stays 300 until step 2.
5. **Default skin.** `snake` is listed as Common: leave it out of every reward pool.
6. **Days.** Day number from local year, month, day, never from milliseconds / 86,400,000. One date per finished run. A corrected future date (ECO-R20) is saved. Refresh the screens on resume.
7. **Exchange.** It has no daily limit, so a double tap could spend twice: every command checks stock and ownership again, in one save. An exchange does not change the chosen skin.
8. **Gift egg.** Resolved from what is owned when it is opened; its shown colour is computed the same way. It is separate from eggs of a running series, which hide the dock. It opens without marbles.
9. **More config checks (ECO-R34):** pack above 0, "?" prices whole packs, at least one Common to win, welcome guarantee reachable with `shotCost`.

**Files missing in the handoff:** `src/game/main.ts`, `src/session/index.ts`, `src/debug/{save,saveSection,index}.ts`, `src/game/flow/{homeModel,resultsView}.ts`, `src/game/dom/bridge.ts`, `src/game/dom/marble/{eggHit,pocketAnswers,seriesTotal,seriesBanner}.ts`, `src/game/dom/screens/{marbleScreen,resultsScreen}.ts`, `src/game/dom/results/marbleFlight.ts`. 36 test files call `createSession(`, so `today()` needs a test helper. `tests/meta/settings.test.ts` also names save version 6.

## 4. Assets
| Asset | State | Step | Blocks? |
|---|---|---|---|
| Three eggs: whole, crack 1-3, top, bottom (18 pictures) | **To make.** Today's egg is already gold above and cream and purple below, so a tint over it loses its parts; the halves have no tint at all. First try: recolour the masters by script, keep band and crack light, one emblem per tier (colour-blind players) | 2 | Yes |
| Shard icons: Rare, Epic, "?" (128 px) | **To draw.** Same crystal shape, not round, so they differ from coin and marble | 2 | Yes |
| Ribbon without text, purple and gold | **To make.** `ribbon-rare.webp` has "RARE!" painted in, also in the nine other languages today | 2 | For Epic |
| Green rays and halo | By script from `rays-blue` | 2 | No |
| Egg shell chips in three colours | By script | 2 | No |
| Filling shadow | By code from `portrait.webp`; the fill runs between `y0` and `y1` of `skinHeads.json` (the axolotl covers only 46 % of its picture) | 2 | Yes |
| "Collect" mark, Epic chip | By code (SVG, CSS) | 2 | Yes |
| Gift icon for Home, Results, Settings | SVG | 3 | Yes |
| Sound: shards fill; "?" collected | To record; `orb.wav` until then | 2 | No |
| Texts, about 30 keys in 10 languages | To write; `rarity.epic` is missing today | 2, 3 | Yes |

Already there: capsule, purple and gold rays, boom, shockwave, coin and marble icons, egg sounds, skin stings for all three tiers. No picture per skin is needed.

## 5. Screens: what the mockups must solve
- **Machine:** the waiting egg is 32 x 40 px and cannot be tapped; without marbles PUSH is off and the Shop tab has no mark. "?" has no counter to fly to: a small one inside the reveal.
- **Results:** no coin counter exists there; the coins of the gift stay in the gift line. Use icons instead of words, or long languages wrap.
- **Skins at 360 x 640:** about 22 px free *(not measured)*; bar, "Collect", two buttons and "?" stock must fit. "Need 150 more" must say that it is for 10 shards.
- **Odds sheet:** join equal coin pockets, and let it scroll. **Total banner:** Rare and Epic shards separate, items wrap.
- **Colours:** Common is green on the tray but blue on its chip and halo; make it green everywhere.
- **Settings:** "Daily gift" only in the Settings tab, not in the pause.

## 6. Order of work
| When | What | Owner |
|---|---|---|
| Now | Plan for step 1 (rules, save 7, session; nothing visible) | approves the plan |
| Beside step 1 | Mockup A: three eggs, shard icons, ribbon on the real backdrops | picks the look |
| Before step 2 | Mockup B: machine, reveal, Skins with "?" stock, odds, total; 360 x 640 and 390 x 844, German and Vietnamese | approves once |
| Before step 3 | Mockup C: gift on Results, Home, Settings | approves |

**Step 1 in tasks:** 1 move economy checks out of `balance.ts`; 2 new config keys and checks; 3 neutral save defaults, start of a new save apart; 4 save version 7 with repair; 5 days and gift; 6 shards; 7 eggs; 8 new shot beside `rollShot`; 9 session commands without a caller; 10 rollout tests, and the simulation on the real rules.
