import { describe, expect, it } from 'vitest';
import { forcedShot, oddsTable, rarityOdds, rollShot, simulateOdds } from '../../src/meta/marbleMachine';
import type { MarbleState } from '../../src/meta/marbleMachine';
import { rngFrom, seedRng } from '../../src/core/rng';
import { loadBalance } from '../support/balance';
import { EPIC_FIXTURE } from '../support/skins';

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
    const r = rollShot(st(10, cfg.pityLimit - 1, ['snake', 'ginger', 'pup', 'tuxedo', 'duck', 'frog', 'panda', 'fox', 'pig']), cfg, skins, fixed(0));
    expect(r).toEqual({ ok: true, slot: 2, reward: { kind: 'duplicate', rarity: 'common', amount: cfg.duplicateCoins.common },
      state: { coins: cfg.duplicateCoins.common, ownedSkins: ['snake', 'ginger', 'pup', 'tuxedo', 'duck', 'frog', 'panda', 'fox', 'pig'], equippedSkin: 'snake', marbles: 9, pity: 0 } });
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

describe('MM-R54 forcedShot / simulateOdds', () => {
  it('MM-R54 a forced coins slot pays that pocket, costs a marble and adds 1 pity', () => {
    expect(forcedShot(st(10, 3), cfg, skins, { kind: 'slot', slot: 4 }, fixed())).toEqual({ ok: true, slot: 4,
      reward: { kind: 'coins', amount: cfg.slots[4]!.amount },
      state: { coins: cfg.slots[4]!.amount, ownedSkins: ['snake'], equippedSkin: 'snake', marbles: 9, pity: 4 } });
  });
  it('MM-R54 a forced Mystery slot resolves like a normal Mystery (rarity roll, unowned skin, pity reset)', () => {
    const r = forcedShot(st(10, 7), cfg, skins, { kind: 'slot', slot: 2 }, fixed(0, 0));
    expect(r).toMatchObject({ ok: true, slot: 2, reward: { kind: 'skin', skinId: 'ginger', rarity: 'common' } });
    expect(r.ok && r.state).toMatchObject({ pity: 0, marbles: 9, ownedSkins: ['snake', 'ginger'] });
  });
  it('MM-R54 mystery/skin gives an unowned skin and falls back to another rarity when the rolled one is owned', () => {
    const r = forcedShot(st(10, 5, ['snake', 'ginger', 'pup', 'tuxedo', 'duck', 'frog', 'panda', 'fox', 'pig']), cfg, skins, { kind: 'mystery', outcome: 'skin' }, fixed(0, 0));
    expect(r).toMatchObject({ ok: true, slot: 2, reward: { kind: 'skin', skinId: 'capy', rarity: 'rare' } });
    expect(r.ok && r.state.pity).toBe(0);
  });
  it('MM-R54 mystery/skin with every skin owned returns the duplicate', () => {
    const r = forcedShot(st(10, 5, skins.list.map(p => p.id)), cfg, skins, { kind: 'mystery', outcome: 'skin' }, fixed(0));
    expect(r).toMatchObject({ ok: true, reward: { kind: 'duplicate', rarity: 'common', amount: cfg.duplicateCoins.common } });
  });
  it('MM-R54 mystery/duplicate pays duplicate coins, keeps ownership and resets pity', () => {
    const r = forcedShot(st(10, 9), cfg, skins, { kind: 'mystery', outcome: 'duplicate' }, fixed(0));
    expect(r).toEqual({ ok: true, slot: 2, reward: { kind: 'duplicate', rarity: 'common', amount: cfg.duplicateCoins.common },
      state: { coins: cfg.duplicateCoins.common, ownedSkins: ['snake'], equippedSkin: 'snake', marbles: 9, pity: 0 } });
  });
  it('MM-R54 every force is rejected at 0 marbles like rollShot', () => {
    for (const f of [{ kind: 'slot', slot: 0 }, { kind: 'slot', slot: 2 }, { kind: 'mystery', outcome: 'skin' }, { kind: 'mystery', outcome: 'duplicate' }] as const)
      expect(forcedShot(st(0), cfg, skins, f, fixed())).toEqual({ ok: false, reason: 'marbles' });
  });
  it('MM-R54 an out-of-range or NaN forced slot throws RangeError (debug-only), never a fake "no marbles"', () => {
    for (const slot of [-1, cfg.slots.length, 99, Number.NaN, 1.5])
      expect(() => forcedShot(st(10), cfg, skins, { kind: 'slot', slot }, fixed())).toThrow(RangeError);
  });
  it('MM-R54 simulateOdds runs n rolls on a copy: totals add up, input untouched, observed near expected', () => {
    const s = st(0, 0), before = JSON.stringify(s);
    const rep = simulateOdds(s, cfg, skins, 1000, live(42));
    expect(JSON.stringify(s)).toBe(before);
    expect(rep.rolls).toBe(1000);
    expect(rep.perSlot.reduce((n, p) => n + p.observed, 0)).toBeCloseTo(100);
    expect(rep.perSlot.map(p => p.expected)).toEqual(oddsTable(cfg).map(o => o.percent));
    rep.perSlot.forEach(p => expect(Math.abs(p.observed - p.expected)).toBeLessThan(5));
    expect(rep.mystery.skin + rep.mystery.duplicate).toBe(rep.mystery.common + rep.mystery.rare);
    expect(rep.mystery.skin + rep.mystery.duplicate).toBeCloseTo(rep.perSlot[2]!.observed * 10, 5);
  });
  it('MM-R54 simulateOdds counts pity-forced Mysteries', () => {
    const noMystery = { ...cfg, slots: cfg.slots.map(sl => sl.kind === 'mystery' ? { ...sl, weight: 0 } : sl), weightTotal: cfg.weightTotal - 50 };
    const rep = simulateOdds(st(0), noMystery, skins, 200, live(1));
    expect(rep.pityFired).toBeGreaterThan(0);
  });
});

describe('SKA-R18 Epic skins are shop-only', () => {
  const epicSkins = loadBalance(j => { j.skins.list.push(EPIC_FIXTURE); }).skins;
  const allButEpic = skins.list.map(p => p.id); // every shipped skin (wave 1: 15, none Epic)
  it('SKA-R18 a Mystery with every common and rare skin owned pays duplicate coins, never the Epic skin', () => {
    const common = rollShot(st(10, cfg.pityLimit - 1, allButEpic), cfg, epicSkins, fixed(0));
    expect(common).toMatchObject({ ok: true, reward: { kind: 'duplicate', rarity: 'common', amount: cfg.duplicateCoins.common } });
    const rare = rollShot(st(10, cfg.pityLimit - 1, allButEpic), cfg, epicSkins, fixed(cfg.rarityWeights.common));
    expect(rare).toMatchObject({ ok: true, reward: { kind: 'duplicate', rarity: 'rare', amount: cfg.duplicateCoins.rare } });
  });
  it('SKA-R18 the debug force "Mystery: new skin" never falls back to an Epic skin', () => {
    const r = forcedShot(st(10, 0, allButEpic), cfg, epicSkins, { kind: 'mystery', outcome: 'skin' }, fixed(0, 0));
    expect(r).toMatchObject({ ok: true, reward: { kind: 'duplicate' } });
    expect(r.ok && r.state.ownedSkins).not.toContain('koi');
  });
  it('SKA-R18 2000 live rolls from a fresh save never award the Epic skin', () => {
    let s = st(2000, 0, ['snake']); const rng = live(11);
    for (let i = 0; i < 2000; i++) {
      const r = rollShot(s, cfg, epicSkins, rng);
      if (!r.ok) break;
      if (r.reward.kind === 'skin') expect(r.reward.skinId).not.toBe('koi');
      s = r.state;
    }
    expect(s.ownedSkins).not.toContain('koi');
  });
});

describe('SKA-W1 shipped shop', () => {
  it('SKA-W1 the shop lists 15 skins and the marble machine never awards an Epic', () => {
    expect(skins.list).toHaveLength(15);
    expect(skins.list.filter(p => p.tier === 'epic')).toEqual([]);
    const ids = new Set(skins.list.map(p => p.id));
    let s = st(3000, 0, ['snake']); const rng = live(7);
    for (let i = 0; i < 3000; i++) {
      const r = rollShot(s, cfg, skins, rng);
      if (!r.ok) break;
      if (r.reward.kind === 'skin') { expect(ids.has(r.reward.skinId)).toBe(true); expect(r.reward.rarity).not.toBe('epic'); }
      s = r.state;
    }
    expect(s.ownedSkins.length).toBe(15);
  });
});
