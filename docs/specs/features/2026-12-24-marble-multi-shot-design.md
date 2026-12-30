# Marble machine: up to 10 marbles at once (MM-R70..R79)

**Status:** Implemented 2026-12-24 (branch `feat/marble-multi-shot`); approved by the owner 2026-12-24. Redmi 12 gate of MM-R79 passed 2026-12-24 (51 fps with 10 marbles, PLAYTEST pass 4). Open: the owner's look. **Milestone:** v0.6. **The total of a series (MM-R80..R86):** implemented 2026-12-24 (branch `feat/marble-series-total`); open: the owner's look. **Clear feedback (MM-R87..R91):** implemented 2026-12-25 (branch `feat/marble-feedback`); open: Redmi 12. **Replaces:** MM-R25 (one marble in flight) and the waiting part of MM-R4 / MM-R44. **Unchanged:** odds, pity, prices and pay-out (MM-R10..R13): every marble is rolled and paid at the moment it is fired, in order.

## What the player sees
Every tap on PUSH fires a marble at once; holding PUSH fires a stream. Up to 10 marbles run at the same time. Every marble that lands lights its pocket, throws "+10" or "+25" up from it, and the coin counter jumps. When the last one is down, one line sums it up: "+85 coins".

## Rules
- **MM-R70 Firing.** One tap = one marble, without waiting for the last one. Holding fires one every `holdRepeatMs`. Each marble costs one marble at the press, and the marble counter drops at once.
- **MM-R71 Limit (owner 2026-12-26: ten a batch; it was ten in the air, so a stream could go on for ever).** A series is one batch of at most `maxInFlight` (10) marbles. A marble that lands makes no room for another: the next batch starts when all are down and the eggs are opened. When the batch is fired PUSH looks full; a further tap costs nothing and only shakes the button lightly; a held button stops and needs a new press.
- **MM-R72 Marbles do not touch each other.** Each follows its own path and may pass another. The prize of a marble is fixed when it is fired, so a collision could not change it honestly.
- **MM-R73 Answer to the press.** Within one frame: button dips, spring snaps, counter -1. *(The row of 10 dots by the button is gone, MM-R88.)*
- **MM-R74 Answer to the landing.** Every marble gets its own: pocket light, "+N" rising from that pocket, coin counter. Several landings in one pocket within `mergeMs` become one bigger "+N x2". Win sounds rise a little in pitch while landings follow each other quickly, at most one per `winSoundGapMs`.
- **MM-R75 Sum.** When no marble is running, the result line shows the total of the series and the mascot reacts to it once.
- **MM-R76 Mystery.** A marble that lands in the Mystery pocket makes it glow and keep a "?" *(now the waiting egg, MM-R89)*; firing stops. The marbles still running land first, then the egg opens. With several Mystery hits the eggs open one after the other, with "1 / 3" above; the first egg takes three taps as today, each further one a single tap.
- **MM-R77 Leaving, hidden tab.** All running marbles finish at once, nothing is lost (already paid). The dock stays hidden while a marble runs, as today.
- **MM-R78 Reduce Motion.** No flight: each press lights its pocket and shows "+N"; the sum and the eggs work the same.
- **MM-R79 Speed.** One animation loop for all marbles, a fixed pool of 10 marble pictures, at most one path calculated per frame. Gate: at least 30 fps with 10 marbles on the Redmi 12; if not, the limit goes down in the config (5), not the clarity.

## Numbers (`balance.ui.marble`, starting values)
`maxInFlight` 10, `holdRepeatMs` 160, `mergeMs` 250, `winSoundGapMs` 70, `plusRiseMs` 700.

## The total of a series (MM-R80..R86, approved by the owner 2026-12-24, replaces the line of MM-R75)
Wish: a clear total after ten marbles that never bothers a player who fires one. One label under the machine that grows with the series; no dialog, no tap to close.

- **MM-R80 One marble.** No label at all: "+N" at the pocket and the coin counter say it. The result is still written for screen readers.
- **MM-R81 From `sumFromMarbles` (2) marbles.** A small label under the machine, where the result line is today, shows the running total of what has landed. It appears with the second landing of the series and counts up with every further one.
- **MM-R82 From `sumBigFromMarbles` (5) marbles.** *(Label and growth replaced by the banner, MM-R90.)* The label grows a step with each landing up to a limit and bounces lightly. When the last marble is down it pops once and becomes the final line: the total, and the marble picture with "x10" (pictures instead of words, so nothing has to be translated).
- **MM-R83 Coins to the counter.** Only for the big final line: a few coins fly from the label to the coin counter, which pulses. The counter already holds the coins (MM-R74), so its number does not change.
- **MM-R84 Never in the way.** The label takes no taps and covers neither PUSH nor a pocket. It stays `sumStayMs` (small) or `sumBigStayMs` (big) after the last landing, then fades. The next press removes a finished total at once, with its flying coins. A held stream is one series (at most ten marbles, MM-R71) and gets one final line.
- **MM-R85 Eggs.** The running total stays while marbles land; the final line comes after the last egg. It includes the coins of eggs, and new skins as the skin picture with "x1". Without any coins it shows the skins alone. Rare, Epic and "?" shards follow with their pieces and "+10" (ECO-R24).
- **MM-R86 Reduce Motion.** The number changes in place: no growing, bounce, pop or flying coins; it fades.

Starting values (`balance.ui.marble`): `sumFromMarbles` 2, `sumBigFromMarbles` 5, `sumStayMs` 1000, `sumBigStayMs` 2600, `sumCoinCount` 8, `sumCoinFlyMs` 500.

Added while building: `sumFadeMs` 250 (the fade after the stay) and `sumCoinStaggerMs` 60 (the coins leave one after another, not as one blob).

Settled while building:
- **Growth** counts landings: the fifth gives one step (×1.04), the tenth six (×1.24), the maximum is reached at the 14th. It grows downwards from its top edge; a bounce and the pop use `scale` on top of it.
- **Running total** shows coins only; the marble count and the new skins join in the final line. While the total is 0 (only Mystery marbles so far) nothing is drawn.
- **Small series (2..4):** the final line is the running total, plus the skin picture when a skin was won.
- **Counter:** while the dock is up its coin pill stands where the screen's chip was; the coins fly to whichever is drawn and the pulse is set on both.
- **Notice:** a finished total goes at once. A running one steps aside while the notice is up; if the series ends meanwhile, the final line follows the notice.
- **Without a flight** (Reduce Motion) the series ends when the last pocket light goes out, so `sumStayMs` / `sumBigStayMs` count from there.

Considered and rejected on 2026-12-24, changed by the owner on 2026-12-25 (MM-R90): a summary panel over the machine. It suits games that open ten at once and then stop; here it would interrupt a stream every few seconds, and the big moment belongs to the egg.

## Clear feedback (MM-R87..R91, mockup approved by the owner 2026-12-25)
The owner's five points: landed marbles stay on the board, the ten dots lie over the machine, the total deserves a banner, an egg hit shows nothing, the "?" fits nothing.

- **MM-R87 A landed marble goes.** It sinks into its pocket and is off the board after `landSinkMs`.
- **MM-R88 Running bar.** Under the machine, never on it: from the second landing the running total (MM-R81). It takes no taps. *(Owner 2026-12-30: no pictures of the running marbles and nothing that shows the limit of ten; the limit of MM-R71 itself stays.)* After a small series (2..4) the total stays alone in it for `sumStayMs`.
- **MM-R89 Egg hit (replaces the "?" of MM-R76).** The moment a marble lands in the Mystery pocket the egg jumps out of it with white rays, a ring, stars and "EGG HIT!" (`eggHitMs`), while the other marbles run on. The egg then waits above its pocket. A second hit plays it again and egg and words say "x2". One egg alone opens after `eggSoloLeadMs`, a series after `eggLeadMs`; the order and the taps of the eggs stay as in MM-R76. `eggHitMs` is never longer than either lead, so the show ends before the egg opens (2026-12-26). *(ECO-R21, 2026-12-30: the pocket shows a mystery egg. It jumps out large and shrinks to its waiting place, still a mystery; several stand side by side, the first to open in the middle; "x2" is only in the words. When no marble runs any more the machine goes dark, the eggs come forward in a row (two rows from the sixth), turn through the colours they can have (`draw*` in `ui.marble`) and stop `drawStaggerMs` apart, each with its name instead of "EGG HIT!". Then they go back in their colours; the first egg opens when this is over, so later than the leads if needed. A single egg that has just jumped out turns where it stands.)*
- **MM-R90 Total banner (replaces the big label of MM-R82 and its growth).** From `sumBigFromMarbles` (5) marbles, after the last egg: a banner in the middle of the screen. The coins count up (faster since 2026-12-26), then fly to the counter, both with their sounds (AUD-R16); below stand the marbles, the eggs and the new skins. It closes after `sumBigStayMs`; a tap closes it sooner, but not in the first `bannerGuardMs` (that tap was meant for PUSH). The dock stays hidden until it is gone. Shards are counted apart and the items wrap (ECO-R24).
- **MM-R91 Reduce Motion.** Egg, words and banner stand still, the final number shows at once, no rays, stars or flying coins; only fades stay. The egg stands at its place in its colour at once, with its name (ECO-R21).

Approaches: (1) keep the label under the machine and only restyle it: rejected by the owner, too easy to miss; (2) a banner after every series: would stop a player who fires two or three; (3) banner from five marbles (chosen).
Blast radius (GitNexus `impact`): every changed part has one caller, `marbleScreen.ts` `machineParts`, risk LOW.

## Settled while building
- **Numbers added** (`balance.ui.marble`): `fullShakeMs` 220 (the shake of a tap at the limit), `eggLeadMs` 800 (after a series the last answers stay readable before the first egg; a single Mystery marble opens at once, as before). `autoFireGapMs` is gone.
- **Coin counter:** the session total minus every reward still in a flying marble or an unopened egg.
- **"+N" labels:** one per pocket. A landing within `mergeMs` of the last one in that pocket counts into it ("+25 ×2"); a later one replaces it. Every other pocket's label stands one line higher, so neighbours never cover each other (at 360 x 640 the pockets are about 27 px apart).
- **Mystery:** two marbles in the Mystery pocket show "?×2". A further egg opens with the last of the three taps: the last crack and the loudest tap cue. Between two eggs the dim stays and only its content fades.
- **Sum:** one marble reads as before. A series with Mystery marbles shows its coins total; if it paid no coins, the skin line of its best result.
- **Without a flight** (Reduce Motion): a series lasts until the last pocket light goes out. The line shows the running total and the mascot reacts at the end.
- **Win sound:** no pitch rise. The audio engine has no pitch control and was not extended.

## Approaches considered
1. **Independent paths, one loop (chosen).** Uses today's simulation and replay per marble; the prize stays honest and testable.
2. One shared physics world with real collisions. Rejected: marbles would push each other into other pockets than the ones rolled and published.
3. A "x10" button that fires ten and shows only the sum. Rejected: the player would not see what each marble did.

## Consequence to know
Players spend marbles up to about ten times faster and see eggs sooner after each other. The amounts do not change; it belongs into the economy discussion.

## Affected code
After the split of `marbleScreen.ts`: the shot player (state per marble instead of one `flight`), the push button, the cabinet view (pool), the landing effects and the reveal queue. `src/meta/marbleMachine.ts` and the session do not change.
