# Marble machine S1 - outcome logic, config, save v5, session API - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Project override (AGENTS.md / worker-roles): tasks are run by Codex through `codex-task.sh`, Claude verifies.

**Goal:** Pure, tested rules for one marble shot (odds, pity, Mystery skin or duplicate coins), their balance config, save v5 (`marbles`, `pity`) and a session API the later slices call.

**Architecture:** `src/meta/marbleMachine.ts` holds `rollShot` (pure, caller-owned RNG, no storage). Balance gets a `marbleMachine` block validated in `parseBalance`. Save grows two integer fields with a 4 -> 5 migration. `Session` exposes `marbleModel()`, `shoot()` and `debugAddMarbles()`; `shoot()` saves before anything is animated (MM-R13).

**Tech Stack:** TypeScript strict, Vitest 5.1 (Windows: `--configLoader native --pool threads --maxWorkers 2`), existing seeded RNG `src/core/rng.ts`.

**Spec:** `docs/superpowers/specs/2026-12-10-marble-machine-design.md` (MM-R10..R15). Later slices (S2 DOM screen, S3 replay, S4 reveal/device gate) get their own plans at slice start.

## Global Constraints
- English only in repo text. Tuning numbers live in `config/balance.json`; no magic numbers in code (the slot count is the named constant `MARBLE_SLOTS`).
- `src/meta/` stays pure: no Phaser, no storage, no clock, no import from `src/core` (the RNG arrives as the structural type `ShotRng { int(n: number): number }`).
- `src/session/` imports `src/core` and `src/meta` only through their public `index.ts`.
- Requirement IDs (`MEC-010-...`, `MM-R..`) in test names and a one-line comment at the main function.
- Odds (GDD §8.2, owner 2026-12-10): slots `10 / 25 / Mystery / 25 / 10` coins; weights out of 1000: 300 / 175 / 50 / 175 / 300; pity 40; Mystery rarity weights `common 70 / rare 25` (no `epic`: MEC-011 has only default/common/rare skins; renormalised; owner agreed 2026-12-10); duplicate coins `common 25 / rare 100` (owner 2026-12-10).
- Pity resets on any Mystery result (skin or duplicate), otherwise a full collection would force Mystery forever (spec amended in Task 5).
- Branch: `feat/marble-meta` from `version/v0.4` (worktree). Commit per task, Conventional Commits. Do not push.
- Test scope while working: run only the file you touched; full `npm test` + `npm run typecheck` only in Task 5.

## Blast radius (GitNexus, 2026-12-10)
- `defaultSave` (`src/meta/save.ts`): 30 symbols impacted, risk MEDIUM, 4 direct callers; `SAVE_VERSION`: no code callers, but 87 occurrences across 11 test files hard-code version 4 or save defaults (`tests/meta/save.test.ts`, `tests/meta/progression.test.ts`, `tests/meta/settings.test.ts`, `tests/qa/p1-task2-meta.qa.test.ts`, `tests/qa/task6-save.qa.test.ts`, `tests/qa/p1-task8-session.qa.test.ts`, `tests/qa/task8-platform.qa.test.ts`, `tests/qa/task8-save-wiring.qa.test.ts`, `tests/game/boot.test.ts`, `tests/game/platform.test.ts`, `tests/session/nextCheckpoint.test.ts`). Task 3 fixes the expectations.
- `Balance` interface and `SPEC` (`src/core/balance.ts`): every test calling `loadBalance()` re-parses `config/balance.json`, so a bad edit fails everywhere; Task 1 keeps the JSON and the spec in one commit.
- `Session` interface: additive methods only; `tests/game/sceneShims.test.ts` and session mocks that build a `Session` literal may need the new members (typecheck will show).

## File structure
- Create `src/meta/marbleMachine.ts` - pure rules: `rollShot`, `oddsTable`, `rarityOdds`, types.
- Create `tests/meta/marbleMachine.test.ts`, `tests/core/marbleBalance.test.ts`, `tests/session/marble.test.ts`.
- Modify `config/balance.json`, `src/core/balance.ts` (interface, spec, cross-field checks), `src/core/index.ts` (export RNG), `src/meta/index.ts`, `src/meta/save.ts`, `src/session/session.ts`, existing save tests.

---

### Task 1: Balance config `marbleMachine`

**Files:**
- Modify: `config/balance.json` (add after the `skins` key, line ~199), `src/core/balance.ts` (interface near line 140, helper near line 246, SPEC near line 343, checks near line 471)
- Test: `tests/core/marbleBalance.test.ts`

**Interfaces:**
- Produces: `Balance['marbleMachine']` = `{ slots: { kind: 'coins' | 'mystery'; amount: number; weight: number }[]; weightTotal: number; pityLimit: number; shotCost: number; rarityWeights: { common: number; rare: number }; duplicateCoins: { common: number; rare: number }; debugMarbles: number }`.

- [ ] **Step 1: Write the failing test** - `tests/core/marbleBalance.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { loadBalance } from '../support/balance';

describe('MEC-010 marbleMachine balance', () => {
  it('MEC-010-R15 ships GDD 8.2 odds: 10/25/Mystery/25/10, weights out of 1000, pity 40', () => {
    const m = loadBalance().marbleMachine;
    expect(m.slots.map(s => s.kind)).toEqual(['coins', 'coins', 'mystery', 'coins', 'coins']);
    expect(m.slots.map(s => s.amount)).toEqual([10, 25, 0, 25, 10]);
    expect(m.slots.map(s => s.weight)).toEqual([300, 175, 50, 175, 300]);
    expect(m.weightTotal).toBe(1000); expect(m.pityLimit).toBe(40); expect(m.shotCost).toBe(1);
  });
  it('MEC-010-R15 rejects a slot list that is not 5 long', () => {
    expect(() => loadBalance(j => { j.marbleMachine.slots.pop(); })).toThrow(/marbleMachine\.slots/);
  });
  it('MEC-010-R15 rejects zero or two Mystery slots', () => {
    expect(() => loadBalance(j => { j.marbleMachine.slots[2].kind = 'coins'; })).toThrow(/exactly one mystery/);
    expect(() => loadBalance(j => { j.marbleMachine.slots[0].kind = 'mystery'; })).toThrow(/exactly one mystery/);
  });
  it('MEC-010-R15 rejects weights that do not add up to weightTotal', () => {
    expect(() => loadBalance(j => { j.marbleMachine.slots[0].weight = 299; })).toThrow(/weightTotal/);
  });
  it('MEC-010-R15 rejects an unknown slot kind and a zero rarity total', () => {
    expect(() => loadBalance(j => { j.marbleMachine.slots[0].kind = 'wheel'; })).toThrow(/coins|mystery/);
    expect(() => loadBalance(j => { j.marbleMachine.rarityWeights = { common: 0, rare: 0 }; })).toThrow(/rarityWeights/);
  });
});
```
- [ ] **Step 2: Run it, expect FAIL** - `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/core/marbleBalance.test.ts` -> fails (`marbleMachine` undefined).
- [ ] **Step 3: Implement.**
  1. `config/balance.json`, new key right after the `"skins": {...}` line:
```json
  "marbleMachine": {
    "slots": [
      { "kind": "coins", "amount": 10, "weight": 300 },
      { "kind": "coins", "amount": 25, "weight": 175 },
      { "kind": "mystery", "amount": 0, "weight": 50 },
      { "kind": "coins", "amount": 25, "weight": 175 },
      { "kind": "coins", "amount": 10, "weight": 300 }
    ],
    "weightTotal": 1000, "pityLimit": 40, "shotCost": 1,
    "rarityWeights": { "common": 70, "rare": 25 },
    "duplicateCoins": { "common": 25, "rare": 100 },
    "debugMarbles": 50
  },
```
  2. `src/core/balance.ts` interface, after the `skins:` member:
```ts
  /** MEC-010 marble machine odds, pity and duplicate conversion. */
  marbleMachine: {
    slots: { kind: 'coins' | 'mystery'; amount: number; weight: number }[]; weightTotal: number; pityLimit: number; shotCost: number;
    rarityWeights: { common: number; rare: number }; duplicateCoins: { common: number; rare: number }; debugMarbles: number;
  };
```
  3. After `const recordOf = ...` (line ~246):
```ts
const MARBLE_SLOTS = 5; // MEC-010-R7 five prize pockets
const slotKind = (v: unknown, path: string): void => { if (v !== 'coins' && v !== 'mystery') fail(path, 'must be "coins" or "mystery"'); };
```
  4. In `SPEC`, after the `skins:` line:
```ts
  marbleMachine: {
    slots: listOf({ kind: slotKind, amount: 'int0', weight: 'int+' }), weightTotal: 'int+', pityLimit: 'int+', shotCost: 'int+',
    rarityWeights: { common: 'int0', rare: 'int0' }, duplicateCoins: { common: 'int0', rare: 'int0' }, debugMarbles: 'int0',
  },
```
  5. In `parseBalance`, after the `skills.shield.terrainBreach.w` check:
```ts
  // MEC-010-R15 five slots, exactly one Mystery, weights add up to weightTotal, a rolled rarity needs weight.
  const mm = b.marbleMachine;
  if (mm.slots.length !== MARBLE_SLOTS) fail('marbleMachine.slots', `must list ${MARBLE_SLOTS} slots`);
  if (mm.slots.filter(s => s.kind === 'mystery').length !== 1) fail('marbleMachine.slots', 'must contain exactly one mystery slot');
  if (mm.slots.reduce((n, s) => n + s.weight, 0) !== mm.weightTotal) fail('marbleMachine.weightTotal', 'must equal the sum of the slot weights');
  if (mm.rarityWeights.common + mm.rarityWeights.rare <= 0) fail('marbleMachine.rarityWeights', 'need a positive total');
```
- [ ] **Step 4: Run the test, expect PASS**, then `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/core/balance` (existing balance tests still pass) and `npm run typecheck`.
- [ ] **Step 5: Commit** - `git add config/balance.json src/core/balance.ts tests/core/marbleBalance.test.ts && git commit -m "feat(marble): marbleMachine balance block with odds, pity and duplicate coins (MEC-010-R15)"`

---

### Task 2: Pure rules `rollShot`, `oddsTable`, `rarityOdds`

**Files:**
- Create: `src/meta/marbleMachine.ts`
- Modify: `src/meta/index.ts` (add exports after line 16)
- Test: `tests/meta/marbleMachine.test.ts`

**Interfaces:**
- Consumes: `SkinState`, `SkinsConfig`, `DEFAULT_SKIN`, `skinRarity` from `./skins`; `Balance['marbleMachine']` shape (declared locally as `MarbleMachineConfig`, structurally identical).
- Produces (exact):
```ts
export type MarbleSlotKind = 'coins' | 'mystery';
export interface MarbleSlot { kind: MarbleSlotKind; amount: number; weight: number }
export interface MarbleMachineConfig { slots: readonly MarbleSlot[]; weightTotal: number; pityLimit: number; shotCost: number;
  rarityWeights: { common: number; rare: number }; duplicateCoins: { common: number; rare: number }; debugMarbles: number }
export interface MarbleState extends SkinState { marbles: number; pity: number }
export type WonRarity = 'common' | 'rare';
export type ShotReward = { kind: 'coins'; amount: number } | { kind: 'skin'; skinId: string; rarity: WonRarity }
  | { kind: 'duplicate'; rarity: WonRarity; amount: number };
export type ShotResult = { ok: true; slot: number; reward: ShotReward; state: MarbleState } | { ok: false; reason: 'marbles' };
export interface ShotRng { int(n: number): number }
export function rollShot(state: MarbleState, cfg: MarbleMachineConfig, skins: SkinsConfig, rng: ShotRng): ShotResult;
export interface OddsRow { slot: number; kind: MarbleSlotKind; amount: number; percent: number }
export function oddsTable(cfg: MarbleMachineConfig): OddsRow[];
export function rarityOdds(cfg: MarbleMachineConfig): { common: number; rare: number };
```

- [ ] **Step 1: Write the failing tests** - `tests/meta/marbleMachine.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { oddsTable, rarityOdds, rollShot } from '../../src/meta/marbleMachine';
import type { MarbleState } from '../../src/meta/marbleMachine';
import { rngFrom, seedRng } from '../../src/core/rng';
import { loadBalance } from '../support/balance';

const b = loadBalance(), cfg = b.marbleMachine, skins = b.skins;
const st = (marbles = 10, pity = 0, owned: string[] = ['snake']): MarbleState =>
  ({ coins: 0, ownedSkins: owned, equippedSkin: 'snake', marbles, pity });
/** An RNG that replays fixed values (clamped to n - 1) then zeros. */
const fixed = (...vals: number[]) => { let i = 0; return { int: (n: number) => Math.min(vals[i++] ?? 0, n - 1) }; };
const live = (seed: number) => rngFrom(seedRng(seed));

describe('MEC-010 rollShot', () => {
  it('MEC-010-R12 refuses with fewer marbles than shotCost and changes nothing', () => {
    expect(rollShot(st(0), cfg, skins, fixed())).toEqual({ ok: false, reason: 'marbles' });
  });
  it('MEC-010-R10 a coin slot pays its amount, costs shotCost and adds 1 pity', () => {
    const r = rollShot(st(10, 3), cfg, skins, fixed(0));                      // weight roll 0 -> slot 0 (10 coins)
    expect(r).toEqual({ ok: true, slot: 0, reward: { kind: 'coins', amount: 10 },
      state: { coins: 10, ownedSkins: ['snake'], equippedSkin: 'snake', marbles: 9, pity: 4 } });
  });
  it('MEC-010-R10 weights map onto slots in order (300 | 175 | 50 | 175 | 300)', () => {
    const slotFor = (roll: number) => { const r = rollShot(st(), cfg, skins, fixed(roll, 0, 0)); return r.ok ? r.slot : -1; };
    expect([0, 299, 300, 474, 475, 524, 525, 699, 700, 999].map(slotFor)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
  it('MEC-010-R11 pity at pityLimit - 1 forces the Mystery slot without drawing a slot roll', () => {
    const r = rollShot(st(10, cfg.pityLimit - 1), cfg, skins, fixed(0, 0));     // first int is the rarity roll
    expect(r).toMatchObject({ ok: true, slot: 2, reward: { kind: 'skin', skinId: 'ginger', rarity: 'common' } });
    expect(r.ok && r.state).toMatchObject({ pity: 0, ownedSkins: ['snake', 'ginger'], coins: 0, equippedSkin: 'snake', marbles: 9 });
  });
  it('MEC-010-R11 a rarity roll at or above the common weight picks a rare skin', () => {
    const r = rollShot(st(10, cfg.pityLimit - 1), cfg, skins, fixed(cfg.rarityWeights.common, 0));
    expect(r).toMatchObject({ reward: { kind: 'skin', skinId: 'capy', rarity: 'rare' } });
  });
  it('MEC-010-R11 only unowned skins of the rolled rarity can be won', () => {
    const r = rollShot(st(10, cfg.pityLimit - 1, ['snake', 'ginger']), cfg, skins, fixed(0, 0));
    expect(r).toMatchObject({ reward: { kind: 'skin', skinId: 'pup' } });
  });
  it('MEC-010-R11 a full set of the rolled rarity converts to duplicate coins and still resets pity', () => {
    const r = rollShot(st(10, cfg.pityLimit - 1, ['snake', 'ginger', 'pup', 'tuxedo']), cfg, skins, fixed(0));
    expect(r).toEqual({ ok: true, slot: 2, reward: { kind: 'duplicate', rarity: 'common', amount: cfg.duplicateCoins.common },
      state: { coins: cfg.duplicateCoins.common, ownedSkins: ['snake', 'ginger', 'pup', 'tuxedo'], equippedSkin: 'snake', marbles: 9, pity: 0 } });
  });
  it('MEC-010-R10 the same seed gives the same 200 shots', () => {
    const run = (seed: number) => { const rng = live(seed); let s = st(200); const out: unknown[] = [];
      for (let i = 0; i < 200; i++) { const r = rollShot(s, cfg, skins, rng); out.push(r); if (r.ok) s = r.state; } return out; };
    expect(run(7)).toEqual(run(7)); expect(run(7)).not.toEqual(run(8));
  });
  it('MEC-010-R10 measured slot frequencies match the published weights (100k shots, pity off)', () => {
    const noPity = { ...cfg, pityLimit: Number.MAX_SAFE_INTEGER };
    const rng = live(12345); let s = st(100_000); const hits = [0, 0, 0, 0, 0];
    for (let i = 0; i < 100_000; i++) { const r = rollShot(s, noPity, skins, rng); if (!r.ok) throw new Error('out of marbles'); hits[r.slot]!++; s = r.state; }
    hits.forEach((n, i) => expect(Math.abs(n / 100_000 - cfg.slots[i]!.weight / cfg.weightTotal)).toBeLessThan(0.01));
  });
  it('MEC-010-R11 pity guarantees a Mystery result at least every pityLimit shots', () => {
    const rng = live(99); let s = st(50_000), since = 0, worst = 0;
    for (let i = 0; i < 50_000; i++) { const r = rollShot(s, cfg, skins, rng); if (!r.ok) throw new Error('out of marbles'); s = r.state;
      since = r.reward.kind === 'coins' ? since + 1 : 0; worst = Math.max(worst, since); }
    expect(worst).toBeLessThanOrEqual(cfg.pityLimit - 1);
  });
  it('MEC-010-R6 the public odds table sums to 100 and mirrors the config', () => {
    const t = oddsTable(cfg);
    expect(t.map(r => r.percent)).toEqual([30, 17.5, 5, 17.5, 30]);
    expect(t.reduce((n, r) => n + r.percent, 0)).toBeCloseTo(100);
    expect(t[2]).toMatchObject({ kind: 'mystery' });
    const r = rarityOdds(cfg); expect(r.common + r.rare).toBeCloseTo(100);
  });
});
```
- [ ] **Step 2: Run, expect FAIL** (module missing): `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/meta/marbleMachine.test.ts`
- [ ] **Step 3: Implement** `src/meta/marbleMachine.ts`
```ts
// MEC-010 marble machine outcome rules. Pure: no Phaser, no storage, no clock; the caller owns the RNG.
import { DEFAULT_SKIN, skinRarity } from './skins';
import type { SkinsConfig, SkinState } from './skins';

export type MarbleSlotKind = 'coins' | 'mystery';
export interface MarbleSlot { kind: MarbleSlotKind; amount: number; weight: number }
export interface MarbleMachineConfig {
  slots: readonly MarbleSlot[]; weightTotal: number; pityLimit: number; shotCost: number;
  rarityWeights: { common: number; rare: number }; duplicateCoins: { common: number; rare: number }; debugMarbles: number;
}
/** The skin state plus the two numbers the machine owns. */
export interface MarbleState extends SkinState { marbles: number; pity: number }
export type WonRarity = 'common' | 'rare';
export type ShotReward =
  | { kind: 'coins'; amount: number }
  | { kind: 'skin'; skinId: string; rarity: WonRarity }
  | { kind: 'duplicate'; rarity: WonRarity; amount: number };
export type ShotResult = { ok: true; slot: number; reward: ShotReward; state: MarbleState } | { ok: false; reason: 'marbles' };
/** The only randomness the rules need; the core `Rng` satisfies it. */
export interface ShotRng { int(n: number): number }

function pickWeighted(weights: readonly number[], total: number, rng: ShotRng): number {
  let r = rng.int(total);
  for (let i = 0; i < weights.length; i++) { r -= weights[i] as number; if (r < 0) return i; }
  return weights.length - 1;
}

// MEC-010-R10..R12 one shot: pay a marble, pick the slot (pity forces Mystery), resolve the reward, return the next state.
export function rollShot(state: MarbleState, cfg: MarbleMachineConfig, skins: SkinsConfig, rng: ShotRng): ShotResult {
  if (state.marbles < cfg.shotCost) return { ok: false, reason: 'marbles' };
  const mystery = cfg.slots.findIndex(s => s.kind === 'mystery');
  const forced = state.pity >= cfg.pityLimit - 1;
  const slot = forced ? mystery : pickWeighted(cfg.slots.map(s => s.weight), cfg.weightTotal, rng);
  const marbles = state.marbles - cfg.shotCost;
  const chosen = cfg.slots[slot] as MarbleSlot;
  if (chosen.kind === 'coins') {
    return { ok: true, slot, reward: { kind: 'coins', amount: chosen.amount },
      state: { ...state, marbles, coins: state.coins + chosen.amount, pity: state.pity + 1 } };
  }
  const { common, rare } = cfg.rarityWeights;
  const rarity: WonRarity = pickWeighted([common, rare], common + rare, rng) === 0 ? 'common' : 'rare';
  const pool = skins.order.filter(id => id !== DEFAULT_SKIN && skinRarity(skins, id) === rarity && !state.ownedSkins.includes(id));
  if (pool.length === 0) { // every skin of this rarity is owned: coins instead, the guarantee still counts as paid
    const amount = cfg.duplicateCoins[rarity];
    return { ok: true, slot, reward: { kind: 'duplicate', rarity, amount }, state: { ...state, marbles, coins: state.coins + amount, pity: 0 } };
  }
  const skinId = pool[rng.int(pool.length)] as string;
  return { ok: true, slot, reward: { kind: 'skin', skinId, rarity },
    state: { ...state, marbles, ownedSkins: [...state.ownedSkins, skinId], pity: 0 } };
}

export interface OddsRow { slot: number; kind: MarbleSlotKind; amount: number; percent: number }
const PERCENT = 100;
// MEC-010-R6 the public odds table is derived from the same config the roll uses.
export const oddsTable = (cfg: MarbleMachineConfig): OddsRow[] =>
  cfg.slots.map((s, slot) => ({ slot, kind: s.kind, amount: s.amount, percent: PERCENT * s.weight / cfg.weightTotal }));
export function rarityOdds(cfg: MarbleMachineConfig): { common: number; rare: number } {
  const total = cfg.rarityWeights.common + cfg.rarityWeights.rare;
  return { common: PERCENT * cfg.rarityWeights.common / total, rare: PERCENT * cfg.rarityWeights.rare / total };
}
```
  and in `src/meta/index.ts` after line 16:
```ts
export { rollShot, oddsTable, rarityOdds } from './marbleMachine';
export type { MarbleMachineConfig, MarbleSlot, MarbleSlotKind, MarbleState, ShotReward, ShotResult, ShotRng, WonRarity, OddsRow } from './marbleMachine';
```
- [ ] **Step 4: Run the test, expect PASS** (all 10), then `npm run typecheck`.
- [ ] **Step 5: Commit** - `git add src/meta/marbleMachine.ts src/meta/index.ts tests/meta/marbleMachine.test.ts && git commit -m "feat(marble): pure rollShot with odds, pity, Mystery skin and duplicate coins (MEC-010-R10..R12)"`

---

### Task 3: Save v5 (`marbles`, `pity`) and migration

**Files:**
- Modify: `src/meta/save.ts` (lines 7, 17, 23-24, 31-35, 56), the 11 test files in "Blast radius"
- Test: `tests/meta/save.test.ts` (add cases)

**Interfaces:**
- Produces: `SAVE_VERSION = 5`; `SaveDataV2` gains `marbles: number; pity: number`; `MIGRATIONS[4]`.

- [ ] **Step 1: Write the failing tests** - append to `tests/meta/save.test.ts` (reuse its existing imports/helpers: open the file, copy the `memoryStore`/`rules` setup it already uses)
```ts
describe('MEC-010 save v5', () => {
  it('MEC-010-R14 a fresh save has marbles 0 and pity 0 and is version 5', () => {
    const d = defaultSave(); expect(d.marbles).toBe(0); expect(d.pity).toBe(0); expect(SAVE_VERSION).toBe(5);
  });
  it('MEC-010-R14 a v4 envelope migrates with marbles 0, pity 0, keeps coins and skins, and leaves a .v4.bak', () => {
    const store = memoryStore();
    store.set(SAVE_KEY, JSON.stringify({ version: 4, data: { ...defaultSave(), coins: 70, ownedSkins: ['snake', 'pup'], equippedSkin: 'pup', marbles: undefined, pity: undefined } }));
    const d = load(store, rules);
    expect(d).toMatchObject({ coins: 70, ownedSkins: ['snake', 'pup'], equippedSkin: 'pup', marbles: 0, pity: 0 });
    expect(store.get(`${SAVE_KEY}.v4.bak`)).not.toBeNull();
  });
  it('MEC-010-R14 marbles and pity survive a save/load round trip', () => {
    const store = memoryStore(); save(store, { ...defaultSave(), marbles: 41, pity: 27 });
    expect(load(store, rules)).toMatchObject({ marbles: 41, pity: 27 });
  });
  it('MEC-010-R14 invalid marbles or pity repair to 0 field by field', () => {
    const store = memoryStore();
    store.set(SAVE_KEY, JSON.stringify({ version: 5, data: { ...defaultSave(), coins: 9, marbles: -3, pity: 'x' } }));
    expect(load(store, rules)).toMatchObject({ coins: 9, marbles: 0, pity: 0 });
  });
});
```
  (If `rules`, `memoryStore`, `SAVE_KEY` are named differently in that file, use the file's own names; do not invent new helpers.)
- [ ] **Step 2: Run, expect FAIL**: `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/meta/save.test.ts`
- [ ] **Step 3: Implement** in `src/meta/save.ts`:
  - line 7: `export const SAVE_VERSION = 5;`
  - in `SaveDataV2` after the `coins` line: `/** MEC-010-R14 */ marbles: number; pity: number;`
  - `defaultSave`: append `, marbles: 0, pity: 0` after `...defaultSkinState()`.
  - `MIGRATIONS`: add `4: d => object(d) ? { ...d, marbles: 0, pity: 0 } : null, // MEC-010-R14`
  - in `validated`, after `Object.assign(out, sanitizeSkins(...))`: 
```ts
  out.marbles = bounded(data.marbles, Number.MAX_SAFE_INTEGER); // MEC-010-R14 whole numbers, never negative
  out.pity = bounded(data.pity, Number.MAX_SAFE_INTEGER);
```
- [ ] **Step 4: Fix the older tests.** Run `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/meta tests/qa tests/session tests/game/boot.test.ts tests/game/platform.test.ts`. For every failure that asserts version `4`, the exact default-save shape, or the envelope version, change the literal to `SAVE_VERSION` (import it) or add `marbles: 0, pity: 0` to the expected object. Do not weaken an assertion about behaviour. Re-run until green.
- [ ] **Step 5: Commit** - `git add -A src/meta/save.ts tests && git commit -m "feat(marble): save v5 with marbles and pity, 4->5 migration (MEC-010-R14)"`

---

### Task 4: Session API `marbleModel`, `shoot`, `debugAddMarbles`

**Files:**
- Modify: `src/core/index.ts` (export `seedRng`, `rngFrom`, `Rng`), `src/session/session.ts` (imports line 4-8, interface near line 33, implementation next to `debugAddCoins`)
- Test: `tests/session/marble.test.ts`

**Interfaces:**
- Consumes: `rollShot`, `oddsTable`, `rarityOdds`, `MarbleState`, `ShotResult`, `OddsRow` from `../meta/index`; `rngFrom`, `seedRng` from `../core/index`.
- Produces:
```ts
export interface MarbleModel { marbles: number; coins: number; equipped: string; odds: OddsRow[]; rarityOdds: { common: number; rare: number }; pityLimit: number }
export type SessionShot = ShotResult & { seed: number };
// Session:
marbleModel(): MarbleModel;
shoot(): SessionShot;          // saves before returning (MM-R13); `seed` is the one that drove the roll, S3 derives the physics seed from it
debugAddMarbles(): void;       // adds balance.marbleMachine.debugMarbles; the caller checks ?debug=1
```

- [ ] **Step 1: Write the failing tests** - `tests/session/marble.test.ts`
```ts
import { describe, expect, it } from 'vitest';
import { createSession } from '../../src/session';
import { memoryStore, SAVE_KEY } from '../../src/meta';
import { loadBalance } from '../support/balance';

const make = (seed = 1) => { const store = memoryStore(), balance = loadBalance();
  return { store, balance, session: createSession({ balance, store, newSeed: () => seed, now: () => 0 }) }; };
const stored = (store: ReturnType<typeof memoryStore>) => JSON.parse(store.get(SAVE_KEY)!).data;

describe('MEC-010 session marble machine', () => {
  it('MEC-010-R13 a fresh session shows 0 marbles, the equipped skin and the public odds', () => {
    const m = make().session.marbleModel();
    expect(m).toMatchObject({ marbles: 0, coins: 0, equipped: 'snake', pityLimit: 40 });
    expect(m.odds.map(r => r.percent)).toEqual([30, 17.5, 5, 17.5, 30]);
  });
  it('MEC-010-R12 a shot with no marbles is refused and saves nothing new', () => {
    const { session } = make();
    expect(session.shoot()).toMatchObject({ ok: false, reason: 'marbles' });
    expect(session.save().marbles).toBe(0);
  });
  it('MEC-010-R13 the debug grant adds balance.marbleMachine.debugMarbles and saves', () => {
    const { session, store, balance } = make();
    session.debugAddMarbles();
    expect(session.marbleModel().marbles).toBe(balance.marbleMachine.debugMarbles);
    expect(stored(store).marbles).toBe(balance.marbleMachine.debugMarbles);
  });
  it('MEC-010-R13 a shot is saved before it returns: marbles, coins and pity are already on disk', () => {
    const { session, store, balance } = make(5);
    session.debugAddMarbles();
    const r = session.shoot();
    expect(r.ok).toBe(true); expect(r.seed).toBe(5);
    if (!r.ok) return;
    expect(stored(store)).toMatchObject({ marbles: balance.marbleMachine.debugMarbles - 1, coins: r.state.coins, pity: r.state.pity, ownedSkins: r.state.ownedSkins });
    expect(session.marbleModel().coins).toBe(r.state.coins);
  });
  it('MEC-010-R13 the same seed rolls the same slot', () => {
    const slots = [make(9), make(9)].map(({ session }) => { session.debugAddMarbles(); const r = session.shoot(); return r.ok ? r.slot : -1; });
    expect(slots[0]).toBe(slots[1]);
  });
  it('MEC-010-R11 winning a skin does not change the equipped skin', () => {
    const { session, store } = make(3);
    for (let i = 0; i < 4; i++) session.debugAddMarbles(); // 200 marbles: pity must hit Mystery within 40 shots
    for (let i = 0; i < 80; i++) session.shoot();
    expect(stored(store).equippedSkin).toBe('snake'); expect(stored(store).ownedSkins.length).toBeGreaterThan(1);
  });
});
```
- [ ] **Step 2: Run, expect FAIL**: `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/session/marble.test.ts`
- [ ] **Step 3: Implement.**
  1. `src/core/index.ts`: add `export { seedRng, rngFrom } from './rng'; export type { Rng, RngState } from './rng';` (open the file first; if it already re-exports from `./rng` another way, reuse that).
  2. `src/session/session.ts`: add to the `../core/index` import `rngFrom, seedRng`; add to the `../meta/index` import `rollShot, oddsTable, rarityOdds`; add types `MarbleState, OddsRow, ShotResult` to the meta type import. Declare after `SkinsModel`:
```ts
export interface MarbleModel { marbles: number; coins: number; equipped: string; odds: OddsRow[]; rarityOdds: { common: number; rare: number }; pityLimit: number }
export type SessionShot = ShotResult & { seed: number };
```
     add the three members to `interface Session` after `debugAddCoins(): void;` (doc comments as in the Interfaces block). Inside `createSession`, next to `skinState`:
```ts
  const marbleState = (): MarbleState => ({ ...skinState(), marbles: data.marbles, pity: data.pity });
```
     and in the returned object next to the `debugAddCoins` implementation:
```ts
    marbleModel: () => ({ marbles: data.marbles, coins: data.coins, equipped: data.equippedSkin, odds: oddsTable(b.marbleMachine),
      rarityOdds: rarityOdds(b.marbleMachine), pityLimit: b.marbleMachine.pityLimit }),
    shoot() { // MEC-010-R13 the result is saved before the caller animates it
      const seed = deps.newSeed();
      const r = rollShot(marbleState(), b.marbleMachine, b.skins, rngFrom(seedRng(seed)));
      if (r.ok) persist({ ...data, coins: r.state.coins, ownedSkins: r.state.ownedSkins, marbles: r.state.marbles, pity: r.state.pity });
      return { ...r, seed };
    },
    debugAddMarbles() { persist({ ...data, marbles: data.marbles + b.marbleMachine.debugMarbles }); },
```
  3. Export `MarbleModel`, `SessionShot` from `src/session/index.ts` next to `SkinsModel` (open it and mirror that line).
- [ ] **Step 4: Run the test, expect PASS**; then `npm run typecheck` and fix any `Session` literal in tests/mocks that now lacks the three members (add them as `vi.fn()`-style stubs matching the file's pattern).
- [ ] **Step 5: Commit** - `git add -A src tests && git commit -m "feat(marble): session marbleModel, shoot (saved before animation) and debug grant (MEC-010-R13)"`

---

### Task 5: Docs, full verification, merge

**Files:**
- Modify: `docs/superpowers/specs/2026-12-10-marble-machine-design.md` (MM-R11, MM-R12), `docs/CODEMAP.md` (`src/meta/` and `src/session/` rows, config row if present), `docs/DECISIONS.md`, `CHANGELOG.md`, `docs/STATUS.md`

- [ ] **Step 1: Spec amendments.** MM-R11: rarities are `common` and `rare` only (MEC-011 has no epic skins); weights `70 / 25` renormalised, a future epic skin only needs a config key. MM-R12: "reset to 0 on any Mystery result (skin or duplicate coins)".
- [ ] **Step 2: CODEMAP.** In the `src/meta/` row add `marbleMachine.ts (MEC-010: rollShot, oddsTable, rarityOdds)` and `Save v5 (marbles, pity)`; in the `src/session/` row add `marbleModel/shoot/debugAddMarbles (MEC-010)`; tests `tests/meta/marbleMachine.test.ts`, `tests/session/marble.test.ts`, `tests/core/marbleBalance.test.ts`.
- [ ] **Step 3: DECISIONS entry** `## 2026-12-10 - Marble machine S1: rarity set, pity reset, save v5` : no epic skins so rarity weights are common 70 / rare 25; pity resets on duplicate coins too; save bumped to 5 (not an additive-only change) so a `.v4.bak` backup protects the currency fields; duplicate coin amounts are the owner's: common 25, rare 100 (2026-12-10).
- [ ] **Step 4: CHANGELOG** under `## [Unreleased]`: `- feat(marble): marble machine S1 - balance block, pure rollShot (odds, pity, Mystery skin or duplicate coins), save v5 (marbles, pity), session marbleModel/shoot/debugAddMarbles (MEC-010-R10..R15).`
- [ ] **Step 5: STATUS.md** update the marble bullet (S1 done, S2 next, sim re-measure pending).
- [ ] **Step 6: Full verification** (sequentially, nothing else running): `npm test` then `npm run typecheck`. `tests/core/fairness/fullTable.test.ts` may time out under full load: if it is the only failure, run it alone (`npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/core/fairness/fullTable.test.ts`) and record that in STATUS.
- [ ] **Step 7: Scope check** - `mcp__gitnexus__detect_changes` against the plan's file list; one line in the verify report.
- [ ] **Step 8: Commit and merge** - `git add -A docs CHANGELOG.md && git commit -m "docs(marble): S1 docs, spec amendments and decision record"`; then `git checkout version/v0.4 && git merge --no-ff feat/marble-meta`.

## Self-review (against the spec)
- MM-R10 (`rollShot`, seeded, weights, pity forces Mystery): Task 2. MM-R11 (rarity, unowned pick, duplicate -> coins): Task 2 + spec amendment in Task 5. MM-R12 (pity +1 / reset, 1 marble per shot, 0 marbles rejected): Task 2. MM-R13 (commit and save before animation): Task 4 test "saved before it returns". MM-R14 (save v5 migration, marbles default 0): Task 3. MM-R15 (config in `balance.json`): Task 1. MM-R6 (odds table from config): `oddsTable` Task 2 and `marbleModel().odds` Task 4.
- Not in S1 (own later plans): MM-R1..R8 screen (S2), MM-R20..R27 animation and sim re-measure (S3), reveal / auto-fire / Reduce Motion / device gate (S4), MEC-009 marble income from runs (until then marbles only come from `debugAddMarbles`).
- Types: `MarbleState`, `ShotResult`, `OddsRow`, `MarbleModel`, `SessionShot` are defined once (Task 2 / Task 4) and used with the same names in later tasks.
