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
