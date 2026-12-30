# Economy v2, step 1: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, with superpowers:test-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** All rules of economy v2 exist, are tested and are saved, while the player sees and gets exactly what they get today.
**Architecture:** A new config section `economy` beside the old keys; pure rules in `src/meta/economy*.ts`, `shards.ts`, `eggs.ts`, `dailyGift.ts`; save version 7; a small `session.economy` command object that nothing in the game calls yet. Step 2 switches the screens over and deletes the old rules.
**Tech stack:** TypeScript strict, Vitest. No new dependency.
**Spec:** [design ECO-R1..R34](../specs/features/2026-12-29-economy-v2-design.md), [review](2026-12-30-economy-v2-review.md) section 3.

## Global constraints
- Read "Code rules" in CONTRIBUTING.md: file at most 300 lines, line 140 columns, one statement per line, no magic numbers. The lists in `tests/architecture/codeRules.test.ts` may only get shorter; `LONG_LINES` must not grow.
- `src/core` and `src/meta` do not import each other. No `Date` in `core`, `meta`, `session`. No Phaser there.
- Requirement IDs (`ECO-Rn`) in test names and at the implementing function. English only.
- **Nothing changes for the player:** a new save has 0 marbles and 0 guarantee count; a Common costs 300; one marble per mango; `rollShot`, `buySkin`, `endRun` and every old config key stay as they are. If an old test about behaviour fails, the code is wrong, not the test. Tests that name save version 6 as the current one may say 7.
- State is never changed in place: every rule returns a new state, nested objects included.
- Tests on Windows: `npx vitest run --configLoader native --pool threads --maxWorkers 4 <path>`. Full suite: four shards at the same time (`--shard=1/4` to `4/4`), with `npm run typecheck` beside them.

## Review focus
1. A damaged save with 89 shards of an unowned Rare: becomes 70, never a skin (task 3).
2. A double tap on the exchange with 50 "?": the second call is refused (task 5, 7).
3. The odds trial of the debug panel copies the save loosely: rules must work on frozen input (task 4, 5, 6).
4. The phone clock set 3 days ahead and back: the next real day works (task 4, 7).
5. The colour completes in the middle of ten shots: later eggs follow the new state (task 6).

## Blast radius (GitNexus, 2026-12-30)
`defaultSave` CRITICAL (46 symbols, 4 flows), `validSettings` HIGH (31), `validated` LOW (9, but runs at every start), `parseBalance` LOW (6), `createSession` LOW (1 direct in src; 36 test files). New fields only; no existing signature changes except `SaveRules`, which gets a required `economy`. It is built in `src/session/session.ts`, `src/game/main.ts`, `src/debug/save.ts` and 15 test files.

## Files
| File | Holds |
|---|---|
| `src/core/economyBalance.ts` (new) | `EconomyBalance`, `ECONOMY_SPEC`, `checkEconomy`; also the marble machine checks moved out of `balance.ts` |
| `src/meta/economyState.ts` (new) | Types `EconomyConfig`, `EconomyState`; `defaultEconomy`, `sanitizeEconomy` |
| `src/meta/dailyGift.ts` (new) | Days, gift, marbles of a run |
| `src/meta/shards.ts` (new) | Packs, target, purchases, exchange |
| `src/meta/eggs.ts` (new) | Colour, prize, gift egg |
| `src/meta/economyShot.ts` (new) | One paid shot under the new rules |
| `src/session/economy.ts` (new) | Commands: check, change, one save |
| `src/game/platform/today.ts` (new) | Day number of the phone's calendar |

---

### Task 1: Config section `economy`
**Files:** create `src/core/economyBalance.ts`, `tests/core/economyBalance.test.ts`; change `src/core/balance.ts`, `src/core/index.ts`, `config/balance.json`, `tests/architecture/codeRules.test.ts`.
**Produces:**
```ts
export interface EconomyBalance {
  mangoesPerMarble: number; welcomeMarbles: number; welcomePity: number;
  eggWeights: Record<'common' | 'rare' | 'epic', number>; eggCoins: Record<'common' | 'rare' | 'epic', number>;
  eggWild: Record<'rare' | 'epic', number>; commonPrice: number;
  shards: { pack: number; need: Record<'rare' | 'epic', number>; packPrice: Record<'rare' | 'epic', number>;
    wildPrice: Record<'rare' | 'epic', number>; wildMax: number };
  dailyGift: { marbles: number; coins: number; days: number };
}
export const ECONOMY_SPEC: Spec;
export function checkMarbleMachine(mm: Balance['marbleMachine']): void; // moved, same messages
export function checkEconomy(e: EconomyBalance, mm: { pityLimit: number; shotCost: number }, list: readonly { id: string; tier: string }[]): void;
```
Values: 2, 15, 25; weights 60 / 30 / 10; coins 160 / 200 / 400; wild 10 / 20; Common 800; pack 10, need 80 / 200, packPrice 600 / 1200, wildPrice 50 / 100, wildMax 500; gift 3, 30, 7.

- [ ] Failing tests, one per refusal (ECO-R34), each by patching `loadBalance`: `need.rare` 85, `eggWild.epic` 15, `wildMax` 505, `wildPrice.rare` 55 (not whole packs); `pack` 0; `welcomePity` 40 (not below `pityLimit`); `welcomeMarbles` 14 and `shotCost` 2 (guarantee not reachable: `welcomePity + floor(welcomeMarbles / shotCost) >= pityLimit`); `eggWeights.common` 0; a list whose only Common is `snake`; `dailyGift.days` 1. The shipped config passes and holds the values above; `skins.prices.common` is still 300 and `marblesPerMango` 1.
- [ ] Run: they fail. Implement; move the MEC-010-R15 checks. `balance.ts` ends below its old 319 lines: lower or remove its entry in `LONG_FILES`.
- [ ] `tests/core tests/architecture` and typecheck pass. Commit `feat(economy): config of economy v2 beside the old keys (ECO-R34)`.

### Task 2: Settings switch
**Files:** `src/meta/settings.ts`, `tests/meta/settings.test.ts`, fixtures that list all settings.
**Produces:** `Settings.dailyGift: boolean`, default `true`, missing or bad value = `true` (ECO-R18). No row in the Settings screen yet: keep it out of `SettingsToggle` and of the rows.
- [ ] Failing tests: missing -> true, `false` kept, `'no'` -> true. Implement, run `tests/meta tests/game/dom`, commit `feat(economy): saved switch for the daily gift (ECO-R18)`.

### Task 3: Save version 7
**Files:** create `src/meta/economyState.ts`, `tests/meta/economyState.test.ts`; change `src/meta/{save,index}.ts`, `src/session/session.ts`, `src/game/main.ts`, `src/debug/save.ts`, `tests/meta/save.test.ts` and the tests that build `SaveRules` or name version 6.
**Produces:**
```ts
export type ShardTier = 'rare' | 'epic';
export interface EconomyFields {
  mangoCarry: number; shards: Readonly<Record<string, number>>; collect: Readonly<Record<ShardTier, string | null>>;
  wild: number; packDay: Readonly<Record<ShardTier, number>>; giftStep: number; giftDay: number; giftEggs: number;
}
export interface EconomyConfig { /* same shape as EconomyBalance */ }
export interface EconomyState extends MarbleState, EconomyFields {}
export const defaultEconomy: () => EconomyFields; // zeros, {}, nulls
export function sanitizeEconomy(raw: Record<string, unknown>, ownedSkins: readonly string[], cfg: EconomyConfig, skins: SkinsConfig): EconomyFields;
```
`SaveDataV2` gets `EconomyFields`; `SaveRules` gets `economy: EconomyConfig` and optional `welcome?: { marbles: number; pity: number }`. `defaultSave()` stays at 0 marbles and 0 pity. `load` uses `welcome` only when the store has **no** save (`raw === null`). No production caller passes it in this step; say so in a comment.
- [ ] Failing tests: a real version 6 save keeps coins, skins, marbles, pity and gets the neutral fields; the backup `.v6.bak` is written once and not changed by a second load; versions 1 to 5 still arrive; version 8 is not overwritten. ECO-R33 repair: 89 shards of a locked Rare -> 70, 200 of a locked Epic -> 190, 15 -> 10, 9 -> entry gone, shards of an owned / unknown / Common skin gone, `collect` pointing to an owned skin or the wrong tier -> null, `wild` 517 -> 500 and 45 -> 40, negative, text and NaN -> 0, `giftStep` 9 -> 0, `mangoCarry` 5 -> 0, `shards: null` -> `{}`. Welcome: empty store with `welcome` {15, 25} -> 15 / 25; empty store without -> 0 / 0; broken JSON with `welcome` -> 0 / 0; existing save with 0 marbles with `welcome` -> 0.
- [ ] Implement, run `tests/meta tests/session tests/debug tests/qa tests/game/i18n`, typecheck, commit `feat(save): version 7 with the fields of economy v2 (ECO-R33)`.

### Task 4: Days, gift, marbles of a run
**Files:** create `src/meta/dailyGift.ts`, `src/game/platform/today.ts` and tests `tests/meta/dailyGift.test.ts`, `tests/game/platform/today.test.ts`.
**Produces:**
```ts
export const laterDay = (stored: number, today: number): boolean => today > stored;
export function repairDays(s: EconomyState, today: number): EconomyState; // ECO-R20; the same object when nothing changes
export type Gift = { day: number; of: number } & ({ kind: 'coins'; marbles: number; coins: number } | { kind: 'egg' });
export function settleRun(s: EconomyState, mangoes: number, giftOn: boolean, today: number, cfg: EconomyConfig): { state: EconomyState; marblesEarned: number; gift: Gift | null };
export function dayNumber(d: Date): number; // today.ts: Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000), the constant named
```
`marblesEarned` is only the run's own marbles, without the gift's.
- [ ] Failing tests, on frozen input: ECO-R1 5 mangoes with carry 0 -> 2 and carry 1, then 5 more -> 3 and carry 0; 0 mangoes keep the carry and still give the gift. ECO-R14 seven days in a row: day 1 to 6 +3 marbles +30 coins, day 7 `giftEggs` + 1 and nothing else, `giftStep` back to 0, `gift.day` 7; the second run of a day gives none. ECO-R15 a gap of 10 days: next is day n + 1. ECO-R18 off: no gift, `giftDay` and `giftStep` unchanged; on again the same day: gift. ECO-R20 `giftDay` = today + 3 -> today, today + 1 stays; the same for both `packDay`. `dayNumber`: 23:59 and 00:01 differ by 1, also over a change of summer time and a new year.
- [ ] Implement, run, commit `feat(economy): daily gift, days and two mangoes a marble as pure rules (ECO-R1, R14-R20)`.

### Task 5: Shards
**Files:** create `src/meta/shards.ts`, `tests/meta/shards.test.ts`.
**Produces:**
```ts
export interface ShardGain { tier: ShardTier; skinId: string; from: number; to: number; need: number; unlocked: boolean }
export function openSkins(s: SkinState, skins: SkinsConfig, tier: SkinTier): string[]; // locked, shop order, never the default skin
export function targetOf(s: EconomyState, skins: SkinsConfig, tier: ShardTier): string | null; // ECO-R9
export function addPack(s: EconomyState, skinId: string, cfg: EconomyConfig, skins: SkinsConfig): { state: EconomyState; gain: ShardGain };
export type ShopRefusal = 'unknown' | 'tier' | 'owned' | 'today' | 'coins' | 'wild';
export type ShopResult = { ok: true; state: EconomyState; gain: ShardGain | null } | { ok: false; reason: ShopRefusal };
export function buyCommon(s, id, cfg, skins): ShopResult;            // ECO-R11
export function buyPack(s, id, today, cfg, skins): ShopResult;       // ECO-R12
export function exchangeWild(s, id, cfg, skins): ShopResult;         // ECO-R13
export function setCollect(s, id, skins): ShopResult;                // ECO-R9
```
Checks run in the order of `ShopRefusal`. `buyPack` also makes the skin the chosen one; `exchangeWild` does not. The last pack owns the skin, removes its shard entry and clears `collect` of its tier only if it pointed there. `buyCommon`, and the last pack by coins or "?", also equip (ECO-R28); the last pack of an egg does not.
- [ ] Failing tests on frozen input: 70 + 10 of 80 unlocks, 190 + 10 of 200 unlocks, 60 + 10 does not; target: valid choice, else most shards, else first in shop order, `null` with nothing open; an owned or wrong-tier choice is ignored; other skins keep their shards after a change (ECO-R10); Rare **and** Epic pack on one day, second Rare pack that day `'today'`, next day fine; Common through `buyPack` `'tier'`, Rare through `buyCommon` `'tier'`; 599 coins `'coins'`; exchange with 50 "?" twice: second `'wild'`, choice unchanged; a refusal returns no state.
- [ ] Implement, run, commit `feat(economy): shards, packs and exchange as pure rules (ECO-R8-R13)`.

### Task 6: Eggs and the shot
**Files:** create `src/meta/eggs.ts`, `src/meta/economyShot.ts`, `tests/meta/eggs.test.ts`, `tests/meta/economyShot.test.ts`; `src/meta/index.ts`; export `pickWeighted` from `marbleMachine.ts`.
**Produces:**
```ts
export type EggPrize = { kind: 'skin'; skinId: string } | { kind: 'shards'; gain: ShardGain }
  | { kind: 'wild'; amount: number; total: number } | { kind: 'coins'; amount: number; reason: 'complete' | 'full' };
export interface EggResult { rolled: SkinTier; colour: SkinTier; prize: EggPrize }
export function eggOdds(skins: SkinsConfig, cfg: EconomyConfig): Record<SkinTier, number>; // percent; a colour without skins is 0
export function openEgg(s: EconomyState, rolled: SkinTier, from: 'machine' | 'gift', cfg, skins, rng: ShotRng): { state: EconomyState; egg: EggResult };
export function giftEggColour(s: EconomyState, skins: SkinsConfig): SkinTier; // what a waiting egg shows now
export function openGiftEgg(s, cfg, skins, rng): { ok: true; state: EconomyState; egg: EggResult } | { ok: false; reason: 'eggs' };
export type EconomyShot = { ok: false; reason: 'marbles' }
  | { ok: true; slot: number; pocket: 'coins'; amount: number; state: EconomyState } | { ok: true; slot: number; pocket: 'egg'; egg: EggResult; state: EconomyState };
export function rollEconomyShot(s: EconomyState, machine: MarbleMachineConfig, cfg: EconomyConfig, skins: SkinsConfig, rng: ShotRng): EconomyShot;
```
Colour rules (ECO-R5, R16): green with a Common open -> skin; complete -> machine 160 coins, gift goes on as purple. Purple with a Rare open -> pack for `targetOf`; else an Epic open -> gold; else 10 "?". Gold with an Epic open -> pack; else 20 "?". "?" that do not all fit under 500 -> 200 / 400 coins, reason `'full'`, stock unchanged. With only the default skin owned a machine egg is green without a colour roll (ECO-R3). A gift egg starts green, takes one from `giftEggs`, leaves marbles and pity.
- [ ] Failing tests on frozen input: every row of ECO-R5 and both gift rows; 480 + gold -> 500; 490 + gold -> 490 and 400 coins; 490 + purple -> 500; 500 + purple -> 200 coins; `eggOdds` 66.7 / 33.3 / 0 without and 60 / 30 / 10 with an Epic; `snake` never won; 1,000 seeds from 15 marbles and pity 25: a green egg within 15 shots, always a new Common; 14 misses then marble 15 is forced; Mystery sets pity 0; ten shots in a row where the third completes the last Rare (70 of 80) and a later purple egg turns gold or gives "?"; 20,000 shots: colours within 2 points of `eggOdds`; `giftEggColour` equals the colour of `openGiftEgg` in all four ownership cases.
- [ ] Implement, run, commit `feat(economy): egg colours, prizes and the new shot as pure rules (ECO-R3-R7, R16, R17)`.

### Task 7: Session commands without a caller
**Files:** create `src/session/economy.ts`, `tests/session/economy.test.ts`; change `src/session/{session,index}.ts`, `src/game/scenes/BootScene.ts`.
**Produces:**
```ts
export interface EconomyCommands {
  view(): Readonly<EconomyState>;
  shoot(): EconomyShot & { seed: number };
  openGiftEgg(): ReturnType<typeof openGiftEgg>;
  buyCommon(id: string): ShopAnswer; buyPack(id: string): ShopAnswer; exchange(id: string): ShopAnswer; setCollect(id: string): ShopAnswer;
}
export type ShopAnswer = { ok: true; gain: ShardGain | null } | { ok: false; reason: ShopRefusal };
export function createEconomy(io: { read(): SaveDataV2; write(d: SaveDataV2): void; today(): number; newSeed(): number; balance: Balance }): EconomyCommands;
```
`Session.economy: EconomyCommands`. `SessionDeps.today?(): number`, passed by BootScene as `() => dayNumber(new Date())`; without it a command throws `session: today() is missing` (step 2 makes it required). Every command: `repairDays`, rule, then **one** write, only if something changed; a repaired day is saved even when the command is refused. `endRun` stays on the old rules.
- [ ] Failing tests with a store that counts writes: one write per success, none on a refusal without repair, result survives a new session on the same store, double exchange, double pack, clock 3 days ahead then back, gift egg with 0 marbles. **Unchanged game (guard for the whole step):** new session has 0 marbles; `buySkin` takes 300 for a Common; a run with 5 mangoes pays 5 marbles, no gift; `shoot` never touches `shards` or `wild`.
- [ ] Implement, `session.ts` stays at or below 300 lines, run, commit `feat(session): commands of economy v2, not used by the game yet (ECO-R7, R12-R17)`.

### Task 8: Simulation on the real rules, maps
**Files:** `tools/economy/simulate.mjs`, `tests/tools/economySimulation.test.ts` if a test of a tool fits there, `docs/CODEMAP.md`, `CHANGELOG.md`, `docs/STATUS.md`, design section 5.2 (section `economy` instead of keys spread over three places).
- [ ] The script imports `settleRun`, `rollEconomyShot`, `openGiftEgg`, `buyCommon`, `buyPack` from `src/meta` and reads `config/balance.json`; the players and the table stay. Player policy: opens every egg at once, spends on Commons first, then every pack allowed that day. It runs in at most a minute.
- [ ] Medians within 10 % (at least one day) of section 1 of the design; if not, find the reason before changing anything and report it.
- [ ] Full suite, typecheck, `detect-changes`, maps updated. Commit `chore(economy): the simulation plays the real rules`.
