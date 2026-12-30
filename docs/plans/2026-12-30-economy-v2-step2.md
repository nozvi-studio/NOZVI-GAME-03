# Economy v2, step 2: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans with superpowers:test-driven-development. You do one part (A, B, C or D); read all of this file first.

**Goal:** The game runs on the rules of economy v2 and shows them as in the approved mockups.
**Architecture:** Part A switches session, save and debug to the rules of step 1, ships the art and leaves every screen working in a plain form. Then B (machine, reveal), C (Skins) and D (daily gift) replace the plain forms, each on its own branch from A. The lead merges and checks everything together.
**Spec:** [design ECO-R1..R34](../specs/features/2026-12-29-economy-v2-design.md). **Looks:** [mockup index](../design/UI-MOCKUPS.md), rows `economy-v2/`; the page decides over words. A mockup shows an intent: tokens come from `src/game/dom/styles/tokens.css`, texts from i18n.

## Global constraints
- "Code rules" of CONTRIBUTING.md: file at most 300 lines, 140 columns, no magic numbers (rules in `economy`, presentation in `ui.*` of `config/balance.json` with a spec in `src/game/config/`), small parts with one owner and a dispose that is safe twice, no allocation per frame. The lists in `tests/architecture/codeRules.test.ts` only get shorter.
- A replaced screen, text, style, token, picture or test goes in the same change. No old economy rule stays behind.
- Every text in all 10 languages (`src/game/i18n/en.ts` and `locales/`), following the glossary in `docs/i18n/README.md`; nine are provisional. Numbers and pictures instead of words where the mockup does so. Longest texts must fit at 360 x 780 and 360 x 640.
- Reduce Motion: every new effect has a still form. Keyboard and screen reader: real buttons, labels, focus as in the existing dialogs. Tap targets at least 44 px.
- Every state is computed in one pure view model and tested there; DOM tests click through it.
- A command result is shown, never computed again in a screen. Money, shards and skins change only through `session`.
- Tests: `npx vitest run --configLoader native --pool threads --maxWorkers 4 <path>`; the full suite as four shards at once beside the typecheck, before every commit.

## Review focus
1. The app is closed in the middle of a reveal, a flight or the gift card: nothing lost, nothing paid twice.
2. Ten marbles with several eggs of different colours, one of which completes a skin: right order, right totals.
3. A player from the old version with all 14 skins, many coins and marbles: sees "?" shards and can use them; gets no welcome marbles.
4. The date changes while the app is open or in the background: gift icon, pack button and red dot are right after coming back.
5. 360 x 640 in German and Vietnamese: no text cut, nothing covers PLAY, PUSH or the row of ten marbles.

---

## Part A: switch and art (branch `feat/economy-v2`)
**A1 Art.** Move the chosen masters out of `assets/raw/economy/`: eggs, `egg-mystery`, blank ribbons to `assets/raw/png/marble/`, shipped with `tools/art/shipPng.py`; `cur-shard-{rare,epic,wild}` to `assets/raw/icons/` and `public/ui/currency/shard-*.webp` with `tools/art/currencyIcons.py`, big enough for 150 CSS px on a 2x phone; `gift-draft-d3` becomes `assets/raw/icons/gift-daily.png` and `public/ui/nav/gift-daily.webp` (58 CSS px). Rays for green: by script from `rays-blue`. Delete the other gift drafts and the folder. `MARBLE_ASSETS` gets the new names; `eggArt(tier: SkinTier, part: 'whole' | 'crack1' | 'crack2' | 'crack3' | 'top' | 'bottom'): MarbleArt`. Old egg, capsule and `ribbon-rare` pictures go as soon as nothing uses them (part B at the latest). Bundles (`src/game/assets/bundles.ts`, ASSET-R11) load what their screen needs.
**A2 Shard piece.** `src/game/dom/shardPiece.ts`: `shardPiece(o: { tier: ShardTier; skinId: SkinId | null; sizePx: number }): HTMLElement` and `shardPicture(tier, skinId): Promise<string>`: V2 of mockup B2 (frame of the tier, avatar at 150 % shifted to a part of the face, blended as luminosity at 62 %, cut by the frame), composed **once** per tier and skin on a canvas and cached; plain frame while it is not ready, without a skin, and below `ui.shards.avatarFromPx` (32). `'wild'` has its own plain picture.
**A3 Session.** One path, no old rules left:
- `shoot(): SessionShot` is `EconomyShot & { seed }`; `ShotSource` has the signature of `rollEconomyShot`; the debug dial (`src/debug/shots.ts`, `odds.ts`, `oddsSection.ts`) forces a pocket, a colour, "completes a skin", "?" and coins through it, and never changes the real save in trials.
- `buySkin(id)` buys a Common (`commonPrice`); `buyPack`, `exchange`, `setCollect`, `openGiftEgg` stand on `Session` beside it. `Session.economy` and the module `createEconomy` keep the commands; the session only forwards.
- `endRun` settles with `settleRun` (paying runs only) in its one write; `RunSummary` gets `gift: Gift | null` and `giftEggs`; `marblesEarned` stays the marbles of the run alone, `marblesTotal` is after everything. The run log keeps its fields and gets `gift`.
- `SessionDeps.today` is required. `refreshDays(): void` repairs and saves the days (ECO-R20); called when Home, Skins and the machine open and when the app becomes visible.
- Welcome (ECO-R2): `welcome` is passed to `load` by `src/game/main.ts` and the session.
- Models: `SkinsModel` per skin `{ id, rarity, owned, price | null, shards: { have, need } | null, collected }` and `packs: Record<ShardTier, { price, today: boolean }>`, `wild`, `wildPrice`; `MarbleModel` gets `eggOdds`, `eggCoins`, `eggWild`, `wild`; `GiftModel { on, step, of, today: 'open' | 'done', eggs, eggColour, steps }` from `giftModel()`.
- Deleted: `rollShot`, `resolveMystery`, `duplicate` rewards, `rarityWeights`, `duplicateCoins`, `marblesPerMango`, `skins.prices`, `duplicateShowcase`, and their tests where a new one covers the rule.
**A4 Plain screens.** The game works from end to end: `RevealCard` becomes `{ kind: 'skin'; skinId; rarity } | { kind: 'shards'; gain: ShardGain } | { kind: 'wild'; amount; total } | { kind: 'coins'; amount; reason }` with `colour: SkinTier` on each. The last three run on today's coin path with a number and the plain picture; Skins shows "have / need" and a button for the pack; Results and Home show nothing new yet.
**A5 Documents.** GDD 7, 8.1 to 8.4; MEC-009, MEC-011 and the marble machine spec where section 9 of the design names them; ARCHITECTURE if `today` is described there; CODEMAP, CHANGELOG, DECISIONS.
**Done when:** full suite, typecheck and `vite build` pass; the old names above are found nowhere in `src`, `tests`, `config`.

## Part B: machine and reveal (branch `feat/economy-machine` from A) - ECO-R17 (reveal elsewhere), R21 to R25
- Pocket: `egg-mystery` (P1, M1). On a hit the egg jumps out, runs through the colours of `eggOdds` above 0 and stops on the colour of the result, with its name (mockup `pocket.html`); numbers in `ui.marble`. The hit show may not hold up marbles that still run; with several eggs each keeps its own colour above the pocket.
- Reveal: **same choreography and timing as today**, only the pictures and tones of the tier: green, purple, gold (gold path of MM-R65 moves from Rare to Epic). Ribbon without text plus the translated tier name for Rare and Epic skins.
- Shards (mockup `shard-reveal.html`): big piece and "+n", counter pill with piece, skin name and "have / need"; the pieces fly with the curve and numbers of RES-MF and the counter counts per landing. Share the flight with `marbleFlight.ts` instead of a copy. A completing pack goes on into the normal skin reveal. "?": the same with its picture and "have / 500". Coins: as the duplicate coins today, with one line why (all Commons owned / "?" full).
- `openReveal` must run on any screen of the DOM (part D opens the gift egg on Home): no import from the Marble screen's own parts.
- Total banner and running bar: Rare, Epic, "?" and skins apart, wrapping (ECO-R24); the row of ten marbles stays as it is. Odds sheet as in `pocket.html`, scrolls when too high.
## Part C: Skins (branch `feat/economy-skins` from A) - ECO-R26 to R29, R32
- S2 of mockup `machine-and-skins.html`: silhouette filling from `y0` to `y1` of `skinHeads.json` in the tier's colour, number with piece on it, name shown for Rare and Epic, no extra bar; coin button with its three states, exchange button "50 ? -> 10" (dimmed when "?" is short, hidden at 0), "?" pill top right, "Collect" tag, thin bars and mark on the tray. "Need 150 more" says it is for 10 shards.
- After a pack the fill rises and the number counts; the last one plays the reveal of a bought skin and equips. Common = green chip and halo on every screen.
- Red dot: one pure function used by dock and footer (R32: coins only).
## Part D: daily gift (branch `feat/economy-gift` from A) - ECO-R14 to R18, R30, R31
- Home: calendar icon at H1 with "n / 7" and a red dot while something waits; card of seven days as in `daily-gift.html` with PLAY A RUN / OPEN EGG / Back tomorrow. PLAY starts a run as the PLAY button does. OPEN EGG calls `openGiftEgg` and shows the reveal on Home; several eggs one after the other. The card is a dialog as the existing ones.
- Results: gift line with pictures, its marbles fly together with the run's; coins stay in the line. Day 7: "Your egg is waiting" with a button to Home and the open card. Works on a run with 0 mangoes.
- Settings: switch "Daily gift" in the Settings tab only, not in the pause; off hides icon and line.
## Part E: together (lead)
Merge B, C, D into `feat/economy-v2`; independent review by Codex; agy on frames; browser: new player, old save, ten marbles, gift over a changed date, German and Vietnamese at both sizes; `frameCheck.mjs`; simulation; then the owner on the phone.

## Part F: clean up (owner 2026-12-30: delete every spare mockup when the task is done)
Start only after the owner has approved the game on the phone. The approved look must first stand in the specs in words and numbers (design sections 3 and 4, the marble machine, reveal, Skins, Home, Results specs), so that nothing needs a mockup any more.

**Delete (all made by this task):**
- [ ] `docs/design/mockups/d4/economy-v2/`: `eggs-and-icons.html`, `pocket.html`, `machine-and-skins.html`, `shard-reveal.html`, `daily-gift.html` and `img/` (57 files, 1.4 MB).
- [ ] The plans that are done: `2026-12-29-economy-v2-handoff.md`, `2026-12-30-economy-v2-review.md`, `-step1.md`, `-step2.md` in `docs/plans/`. Open points move to STATUS first.
- [ ] `tmp/economy-art/` on the 24-core machine (drafts; the chosen masters are in `assets/raw/`), and `assets/raw/economy/` if anything is left in it.
- [ ] The worktrees `wt-economy-*` beside the main clone (remove the `node_modules` junction first, never its target), the merged branches of this task, the dev server on port 5187.

**Then repair what points at them:** `docs/design/UI-MOCKUPS.md` (five rows), `docs/README.md` (rows ECONOMY-V2-*), `docs/STATUS.md`, `docs/DECISIONS.md` (name the commit instead: `git show <commit>:<path>`), the design ECO-R1..R34, and any comment in `src`, `tests`, `tools`. Check: `git grep -nE "mockups/d4/economy-v2|economy-v2-(handoff|review|step)"` finds nothing.

**Older mockups are not part of this list.** They belong to finished tasks (about 5 MB in `docs/design/mockups/`), some are named in `src` and `tests`. Show the owner the list with sizes and ask before deleting any.
