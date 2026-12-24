# Marble machine: up to 10 marbles at once (MM-R70..R79)

**Status:** wish of the owner 2026-12-24 ("several marbles at once, 10 at most, and the player must always see what happened"); this design waits for the owner's OK. **Milestone:** v0.6. **Replaces:** MM-R25 (one marble in flight) and the waiting part of MM-R4 / MM-R44. **Unchanged:** odds, pity, prices and pay-out (MM-R10..R13): every marble is rolled and paid at the moment it is fired, in order.

## What the player sees
Every tap on PUSH fires a marble at once; holding PUSH fires a stream. Up to 10 marbles run at the same time. Every marble that lands lights its pocket, throws "+10" or "+25" up from it, and the coin counter jumps. When the last one is down, one line sums it up: "+85 coins".

## Rules
- **MM-R70 Firing.** One tap = one marble, without waiting for the last one. Holding fires one every `holdRepeatMs`. Each marble costs one marble at the press, and the marble counter drops at once.
- **MM-R71 Limit.** At most `maxInFlight` (10) marbles run. At the limit PUSH looks full; a further tap costs nothing and only shakes the button lightly.
- **MM-R72 Marbles do not touch each other.** Each follows its own path and may pass another. The prize of a marble is fixed when it is fired, so a collision could not change it honestly.
- **MM-R73 Answer to the press.** Within one frame: button dips, spring snaps, counter -1. A small row of 10 dots by the button shows how many marbles are running.
- **MM-R74 Answer to the landing.** Every marble gets its own: pocket light, "+N" rising from that pocket, coin counter. Several landings in one pocket within `mergeMs` become one bigger "+N x2". Win sounds rise a little in pitch while landings follow each other quickly, at most one per `winSoundGapMs`.
- **MM-R75 Sum.** When no marble is running, the result line shows the total of the series and the mascot reacts to it once.
- **MM-R76 Mystery.** A marble that lands in the Mystery pocket makes it glow and keep a "?"; firing stops. The marbles still running land first, then the egg opens. With several Mystery hits the eggs open one after the other, with "1 / 3" above.
- **MM-R77 Leaving, hidden tab.** All running marbles finish at once, nothing is lost (already paid). The dock stays hidden while a marble runs, as today.
- **MM-R78 Reduce Motion.** No flight: each press lights its pocket and shows "+N"; the sum and the eggs work the same.
- **MM-R79 Speed.** One animation loop for all marbles, a fixed pool of 10 marble pictures, at most one path calculated per frame. Gate: at least 30 fps with 10 marbles on the Redmi 12; if not, the limit goes down in the config (5), not the clarity.

## Numbers (`balance.ui.marble`, starting values)
`maxInFlight` 10, `holdRepeatMs` 160, `mergeMs` 250, `winSoundGapMs` 70, `plusRiseMs` 700.

## Approaches considered
1. **Independent paths, one loop (chosen).** Uses today's simulation and replay per marble; the prize stays honest and testable.
2. One shared physics world with real collisions. Rejected: marbles would push each other into other pockets than the ones rolled and published.
3. A "x10" button that fires ten and shows only the sum. Rejected: the player would not see what each marble did.

## Consequence to know
Players spend marbles up to about ten times faster and see eggs sooner after each other. The amounts do not change; it belongs into the economy discussion.

## Affected code
After the split of `marbleScreen.ts`: the shot player (state per marble instead of one `flight`), the push button, the cabinet view (pool), the landing effects and the reveal queue. `src/meta/marbleMachine.ts` and the session do not change.
