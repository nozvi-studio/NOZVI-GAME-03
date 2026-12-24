import { describe, it, expect, vi } from 'vitest';
import balanceJson from '../../config/balance.json';
import { createSim, type SimEvent, type SimSnapshot } from '../../src/core';
import { parseGameBalance, type GameBalance } from '../../src/game/config/gameBalance';
import { rampIn, rampOut, smooth01, type RigTrack } from '../../src/game/art/boardRigModel';
import {
  ghostPose,
  ghostsFromEvents,
  livePickupPose,
  pickupItems,
  type PickupGhost,
  type PickupItem,
} from '../../src/game/art/pickupRigModel';

const balance: GameBalance = parseGameBalance(balanceJson);

function makeSnapshot(overrides: Partial<SimSnapshot> = {}): SimSnapshot {
  const sim = createSim(balance, 42, { startLevel: 16 });
  const base = sim.snapshot();
  return {
    ...base,
    mango: null,
    orbs: [],
    rainMangoes: [],
    rottenRocks: [],
    timeMs: 10000,
    ...overrides,
  };
}

function findTrack(tracks: readonly RigTrack[], index: number): RigTrack | undefined {
  return tracks.find((t) => t.track === index);
}

describe('QA Lab Rigs Slice 1 — Case 1: Pickup poses & tracks (ANIM-PICKUP-R1..R3)', () => {
  it('ANIM-PICKUP-R1: pickupItems maps regular mango, golden mango, rain mango, and orb with expected kinds, ages, and lifetimes', () => {
    const snap = makeSnapshot({
      mango: { x: 4, y: 5, golden: false, leftMs: 6000, totalMs: 8000, ageMs: 2000 },
      rainMangoes: [{ x: 2, y: 3, leftMs: 5500 }],
      orbs: [{ x: 7, y: 1, leftMs: 3000 }],
    });

    const items = pickupItems(snap, balance);
    expect(items).toHaveLength(3);

    const mango = items.find((i) => i.x === 4 && i.y === 5);
    const rain = items.find((i) => i.x === 2 && i.y === 3);
    const orb = items.find((i) => i.x === 7 && i.y === 1);

    expect(mango).toMatchObject({ kind: 'mango', x: 4, y: 5, ageMs: 2000, lifeMs: 8000 });
    expect(rain).toMatchObject({
      kind: 'mango',
      x: 2,
      y: 3,
      lifeMs: balance.skills.mangoRain.mangoLifeMs,
      ageMs: balance.skills.mangoRain.mangoLifeMs - 5500,
    });
    expect(orb).toMatchObject({
      kind: 'orb',
      x: 7,
      y: 1,
      lifeMs: balance.energy.orbLifeMs,
      ageMs: balance.energy.orbLifeMs - 3000,
    });

    // Keys must be distinct across all items on the board
    expect(new Set(items.map((i) => i.key)).size).toBe(3);

    // Golden mango maps to kind 'golden'
    const goldenSnap = makeSnapshot({
      mango: { x: 4, y: 5, golden: true, leftMs: 3000, totalMs: 4000, ageMs: 1000 },
    });
    const goldenItems = pickupItems(goldenSnap, balance);
    expect(goldenItems).toHaveLength(1);
    expect(goldenItems[0]).toMatchObject({ kind: 'golden', ageMs: 1000, lifeMs: 4000 });
  });

  it('ANIM-PICKUP-R2: mango plays appear (0.40s) then idle loop (2.4s); track 1 countdown is never used', () => {
    const base: PickupItem = { kind: 'mango', key: 'mango:4,5', x: 4, y: 5, ageMs: 0, lifeMs: 8000 };

    // Start of appear
    const p0 = livePickupPose({ ...base, ageMs: 0 }, balance);
    expect(p0.group).toBe('items');
    expect(findTrack(p0.tracks, 1)).toBeUndefined();
    expect(findTrack(p0.tracks, 0)).toMatchObject({
      track: 0,
      anim: 'appear',
      loop: false,
      timeSec: 0,
      alpha: 1,
    });

    // Mid appear
    const pMid = livePickupPose({ ...base, ageMs: 200 }, balance);
    expect(findTrack(pMid.tracks, 0)).toMatchObject({
      track: 0,
      anim: 'appear',
      loop: false,
      timeSec: 0.2,
      alpha: 1,
    });
    expect(findTrack(pMid.tracks, 1)).toBeUndefined();

    // End of appear boundary (399ms still appear, 400ms transitions to idle)
    const p399 = livePickupPose({ ...base, ageMs: 399 }, balance);
    expect(findTrack(p399.tracks, 0)?.anim).toBe('appear');

    const p400 = livePickupPose({ ...base, ageMs: 400 }, balance);
    expect(findTrack(p400.tracks, 0)).toMatchObject({
      track: 0,
      anim: 'idle',
      loop: true,
      alpha: 1,
    });
    expect(findTrack(p400.tracks, 0)!.timeSec).toBeCloseTo(0, 5);
    expect(findTrack(p400.tracks, 1)).toBeUndefined();

    // Idle loop wraps at 2.4s (400ms + 2400ms + 500ms = 3300ms -> 0.5s into idle)
    const pLoop = livePickupPose({ ...base, ageMs: 3300 }, balance);
    expect(findTrack(pLoop.tracks, 0)?.anim).toBe('idle');
    expect(findTrack(pLoop.tracks, 0)?.loop).toBe(true);
    expect(findTrack(pLoop.tracks, 0)!.timeSec).toBeCloseTo(0.5, 5);
  });

  it('ANIM-PICKUP-R2: golden loops idle at 2.4s and orb loops idle at 2.0s', () => {
    const goldenLoop = livePickupPose(
      { kind: 'golden', key: 'mango:1,1', x: 1, y: 1, ageMs: 400 + 2400 + 300, lifeMs: 8000 },
      balance,
    );
    expect(findTrack(goldenLoop.tracks, 0)?.anim).toBe('idle');
    expect(findTrack(goldenLoop.tracks, 0)!.timeSec).toBeCloseTo(0.3, 5);

    const orbLoop = livePickupPose(
      { kind: 'orb', key: 'orb:1,1', x: 1, y: 1, ageMs: 400 + 2000 + 300, lifeMs: 8000 },
      balance,
    );
    expect(findTrack(orbLoop.tracks, 0)?.anim).toBe('idle');
    expect(findTrack(orbLoop.tracks, 0)!.timeSec).toBeCloseTo(0.3, 5);
  });

  it('ANIM-PICKUP-R3: mango urgent track 2 only starts in last 30% of life, anchored at 30% crossing with 0.15s ramp-in and 0.60s loop', () => {
    // lifeMs = 8000 -> 30% left = 2400ms -> anchor at ageMs = 5600ms
    const base: PickupItem = { kind: 'mango', key: 'mango:4,5', x: 4, y: 5, ageMs: 0, lifeMs: 8000 };

    // Just before 30% left (ageMs = 5599 -> left = 2401 -> 30.0125%)
    const before = livePickupPose({ ...base, ageMs: 5599 }, balance);
    expect(findTrack(before.tracks, 2)).toBeUndefined();
    expect(findTrack(before.tracks, 3)).toBeUndefined();

    // Right at 30% crossing (ageMs = 5600 -> sinceAnchor = 0)
    const atCross = livePickupPose({ ...base, ageMs: 5600 }, balance);
    const t2Cross = findTrack(atCross.tracks, 2);
    // At exact 0s ramp-in, either omitted (alpha 0) or alpha === 0
    if (t2Cross) {
      expect(t2Cross.anim).toBe('urgent');
      expect(t2Cross.loop).toBe(true);
      expect(t2Cross.timeSec).toBeCloseTo(0, 5);
      expect(t2Cross.alpha).toBeCloseTo(0, 5);
    }

    // Halfway through 0.15s ramp-in (sinceAnchor = 0.075s -> ageMs = 5675)
    const midRamp = livePickupPose({ ...base, ageMs: 5675 }, balance);
    const t2Mid = findTrack(midRamp.tracks, 2);
    expect(t2Mid).toBeDefined();
    expect(t2Mid!.anim).toBe('urgent');
    expect(t2Mid!.loop).toBe(true);
    expect(t2Mid!.timeSec).toBeCloseTo(0.075, 5);
    expect(t2Mid!.alpha).toBeGreaterThan(0);
    expect(t2Mid!.alpha).toBeLessThan(1);
    expect(t2Mid!.alpha).toBeCloseTo(rampIn(0.075, 0.15), 5);

    // After ramp-in completes (sinceAnchor = 0.15s -> ageMs = 5750)
    const fullRamp = livePickupPose({ ...base, ageMs: 5750 }, balance);
    const t2Full = findTrack(fullRamp.tracks, 2);
    expect(t2Full).toBeDefined();
    expect(t2Full!.alpha).toBeCloseTo(1, 5);
    expect(t2Full!.timeSec).toBeCloseTo(0.15, 5);

    // Looping at 0.60s period (sinceAnchor = 0.75s -> ageMs = 6350 -> timeSec = 0.15)
    const looped = livePickupPose({ ...base, ageMs: 6350 }, balance);
    const t2Loop = findTrack(looped.tracks, 2);
    expect(t2Loop).toBeDefined();
    expect(t2Loop!.timeSec).toBeCloseTo(0.15, 5);
    expect(t2Loop!.alpha).toBeCloseTo(1, 5);

    // Mango NEVER gets track 3 urgent_blink even at 5% life left
    const nearDeath = livePickupPose({ ...base, ageMs: 7600 }, balance);
    expect(findTrack(nearDeath.tracks, 2)).toBeDefined();
    expect(findTrack(nearDeath.tracks, 3)).toBeUndefined();
    expect(findTrack(nearDeath.tracks, 1)).toBeUndefined();
  });

  it('ANIM-PICKUP-R3: golden mango with shorter lifeMs anchors urgent at its own 30% mark and runs at real sim-second 0.60s loop', () => {
    // lifeMs = 4000 -> 30% left = 1200ms -> anchor at ageMs = 2800ms
    const base: PickupItem = { kind: 'golden', key: 'mango:2,2', x: 2, y: 2, ageMs: 0, lifeMs: 4000 };

    expect(findTrack(livePickupPose({ ...base, ageMs: 2799 }, balance).tracks, 2)).toBeUndefined();

    // 0.70s after anchor (ageMs = 3500) -> 0.70 % 0.60 = 0.10s
    const pose = livePickupPose({ ...base, ageMs: 3500 }, balance);
    const t2 = findTrack(pose.tracks, 2);
    expect(t2).toBeDefined();
    expect(t2!.timeSec).toBeCloseTo(0.1, 5);
    expect(t2!.alpha).toBeCloseTo(1, 5);
    expect(findTrack(pose.tracks, 3)).toBeUndefined();
  });

  it('ANIM-PICKUP-R3: orb adds track 3 urgent_blink from 25% life left, sharing track 2 urgency clock with its own 0.15s ramp-in', () => {
    // lifeMs = 8000 -> 30% anchor at ageMs = 5600; 25% blink start at ageMs = 6000
    const base: PickupItem = { kind: 'orb', key: 'orb:6,6', x: 6, y: 6, ageMs: 0, lifeMs: 8000 };

    // At 28% left (ageMs = 5760): track 2 urgent active (sinceAnchor = 0.16s, alpha = 1), NO track 3
    const p28 = livePickupPose({ ...base, ageMs: 5760 }, balance);
    expect(findTrack(p28.tracks, 2)?.alpha).toBeCloseTo(1, 5);
    expect(findTrack(p28.tracks, 3)).toBeUndefined();

    // Just before 25% left (ageMs = 5999): still NO track 3
    expect(findTrack(livePickupPose({ ...base, ageMs: 5999 }, balance).tracks, 3)).toBeUndefined();

    // At 75ms after 25% crossing (ageMs = 6075):
    // - Urgency clock since 30% anchor = 6075 - 5600 = 475ms = 0.475s (within 0.60s loop)
    // - Track 2 alpha = 1.0
    // - Track 3 timeSec MUST match track 2 timeSec (0.475s), alpha = rampIn(0.075, 0.15)
    const pBlinkRamp = livePickupPose({ ...base, ageMs: 6075 }, balance);
    const t2 = findTrack(pBlinkRamp.tracks, 2);
    const t3 = findTrack(pBlinkRamp.tracks, 3);
    expect(t2).toBeDefined();
    expect(t3).toBeDefined();
    expect(t3!.anim).toBe('urgent_blink');
    expect(t3!.loop).toBe(true);
    expect(t3!.timeSec).toBeCloseTo(t2!.timeSec, 5);
    expect(t3!.timeSec).toBeCloseTo(0.475, 5);
    expect(t2!.alpha).toBeCloseTo(1, 5);
    expect(t3!.alpha).toBeCloseTo(rampIn(0.075, 0.15), 5);
    expect(t3!.alpha).toBeGreaterThan(0);
    expect(t3!.alpha).toBeLessThan(1);

    // At 200ms after 25% crossing (ageMs = 6200):
    // - Urgency clock since 30% anchor = 600ms -> wraps to 0.0s!
    // - Track 3 ramp-in complete (alpha = 1.0)
    const pBlinkFull = livePickupPose({ ...base, ageMs: 6200 }, balance);
    const t2Full = findTrack(pBlinkFull.tracks, 2);
    const t3Full = findTrack(pBlinkFull.tracks, 3);
    expect(t3Full).toBeDefined();
    expect(t3Full!.timeSec).toBeCloseTo(t2Full!.timeSec, 5);
    expect(t3Full!.timeSec).toBeCloseTo(0, 5);
    expect(t3Full!.alpha).toBeCloseTo(1, 5);
  });

  it('smooth01 / rampIn / rampOut math boundaries', () => {
    expect(smooth01(-1)).toBe(0);
    expect(smooth01(0)).toBe(0);
    expect(smooth01(0.5)).toBeCloseTo(0.5, 5);
    expect(smooth01(1)).toBe(1);
    expect(smooth01(2)).toBe(1);

    expect(rampIn(0, 0.15)).toBe(0);
    expect(rampIn(0.15, 0.15)).toBe(1);
    expect(rampIn(0.3, 0.15)).toBe(1);

    expect(rampOut(0, 0.12)).toBe(1);
    expect(rampOut(0.12, 0.12)).toBe(0);
    expect(rampOut(0.3, 0.12)).toBe(0);
  });
});

describe('QA Lab Rigs Slice 1 — Case 2: Removal matrix & expire ghosts (ANIM-PICKUP-R4)', () => {
  it('ANIM-PICKUP-R4: rotted (leftRock false and true) creates an expire ghost', () => {
    for (const leftRock of [false, true]) {
      const prev: PickupItem[] = [
        { kind: 'mango', key: 'mango:4,5', x: 4, y: 5, ageMs: 8000, lifeMs: 8000 },
      ];
      const snap = makeSnapshot({ mango: null, timeMs: 12000 });
      const events: SimEvent[] = [{ type: 'rotted', x: 4, y: 5, leftRock }];

      const res = ghostsFromEvents(prev, events, snap, 12000);
      expect(res.ghosts).toHaveLength(1);
      expect(res.ghosts[0]).toMatchObject({
        kind: 'mango',
        x: 4,
        y: 5,
        startMs: 12000,
      });
    }
  });

  it('ANIM-PICKUP-R4: orbExpired and rainMangoExpired each create an expire ghost', () => {
    const prev: PickupItem[] = [
      { kind: 'orb', key: 'orb:3,7', x: 3, y: 7, ageMs: 8000, lifeMs: 8000 },
      { kind: 'mango', key: 'rain:8,2', x: 8, y: 2, ageMs: 8000, lifeMs: 8000 },
    ];
    const snap = makeSnapshot({ orbs: [], rainMangoes: [], timeMs: 15000 });
    const events: SimEvent[] = [
      { type: 'orbExpired', x: 3, y: 7 },
      { type: 'rainMangoExpired', x: 8, y: 2 },
    ];

    const res = ghostsFromEvents(prev, events, snap, 15000);
    expect(res.ghosts).toHaveLength(2);
    expect(res.ghosts.find((g) => g.x === 3 && g.y === 7)).toMatchObject({
      kind: 'orb',
      startMs: 15000,
    });
    expect(res.ghosts.find((g) => g.x === 8 && g.y === 2)).toMatchObject({
      kind: 'mango',
      startMs: 15000,
    });
  });

  it('ANIM-PICKUP-R4: ate, orbEaten, rain eaten, mangoStolen, mangoDisplaced, runWon, and silent eviction create NO ghost', () => {
    const scenarios: { name: string; prev: PickupItem[]; events: SimEvent[] }[] = [
      {
        name: 'ate (mango)',
        prev: [{ kind: 'mango', key: 'mango:4,5', x: 4, y: 5, ageMs: 6500, lifeMs: 8000 }],
        events: [{ type: 'ate', x: 4, y: 5, golden: false, points: 1, progressGain: 1, source: 'mango' }],
      },
      {
        name: 'ate (golden)',
        prev: [{ kind: 'golden', key: 'mango:4,5', x: 4, y: 5, ageMs: 3200, lifeMs: 4000 }],
        events: [{ type: 'ate', x: 4, y: 5, golden: true, points: 3, progressGain: 2, source: 'mango' }],
      },
      {
        name: 'ate (rain)',
        prev: [{ kind: 'mango', key: 'rain:2,3', x: 2, y: 3, ageMs: 6500, lifeMs: 8000 }],
        events: [{ type: 'ate', x: 2, y: 3, golden: false, points: 1, progressGain: 1, source: 'rain' }],
      },
      {
        name: 'orbEaten',
        prev: [{ kind: 'orb', key: 'orb:7,1', x: 7, y: 1, ageMs: 6500, lifeMs: 8000 }],
        events: [{ type: 'orbEaten', x: 7, y: 1, gained: 15 }],
      },
      {
        name: 'mangoStolen',
        prev: [{ kind: 'mango', key: 'mango:4,5', x: 4, y: 5, ageMs: 6500, lifeMs: 8000 }],
        events: [{ type: 'mangoStolen', x: 4, y: 5 }],
      },
      {
        name: 'mangoDisplaced',
        prev: [{ kind: 'mango', key: 'mango:4,5', x: 4, y: 5, ageMs: 6500, lifeMs: 8000 }],
        events: [{ type: 'mangoDisplaced', from: { x: 4, y: 5 }, to: { x: 9, y: 9 } }],
      },
      {
        name: 'runWon',
        prev: [{ kind: 'mango', key: 'mango:4,5', x: 4, y: 5, ageMs: 6500, lifeMs: 8000 }],
        events: [{ type: 'runWon', score: 100, timeMs: 60000 }],
      },
      {
        name: 'terrain eviction (no expire event)',
        prev: [{ kind: 'orb', key: 'orb:7,1', x: 7, y: 1, ageMs: 6500, lifeMs: 8000 }],
        events: [],
      },
    ];

    for (const sc of scenarios) {
      const snap = makeSnapshot({ timeMs: 20000 });
      const res = ghostsFromEvents(sc.prev, sc.events, snap, 20000);
      expect(res.ghosts, `scenario "${sc.name}" must produce 0 ghosts`).toHaveLength(0);
    }
  });

  it('ANIM-PICKUP-R4: ghostPose plays expire (0.45s), mixed from idle over 0.20s, and ramps out urgent tracks 2/3 over 0.12s', () => {
    // Orb that expired at full lifeMs = 8000 (both urgent and urgent_blink were active at weight 1)
    // Urgency anchor was at ageMs = 5600 -> at expiry (ageMs = 8000), urgency elapsed = 2.40s -> phase = 0.0s (2.40 % 0.60)
    const ghost: PickupGhost = {
      kind: 'orb',
      key: 'orb:3,7',
      x: 3,
      y: 7,
      ageMs: 8000,
      lifeMs: 8000,
      startMs: 10000,
    };

    // At t = 0ms (start of expire)
    const p0 = ghostPose(ghost, 10000, balance);
    expect(p0).not.toBeNull();
    const t0Start = findTrack(p0!.tracks, 0);
    expect(t0Start).toBeDefined();
    expect(t0Start!.anim).toBe('expire');
    expect(t0Start!.loop).toBe(false);
    expect(t0Start!.timeSec).toBeCloseTo(0, 5);
    expect(t0Start!.mixFrom?.anim).toBe('idle');
    expect(t0Start!.mixSec).toBeCloseTo(0, 5);
    expect(t0Start!.mixDurSec).toBeCloseTo(0.2, 5);

    const t2Start = findTrack(p0!.tracks, 2);
    const t3Start = findTrack(p0!.tracks, 3);
    expect(t2Start?.alpha).toBeCloseTo(1, 5);
    expect(t3Start?.alpha).toBeCloseTo(1, 5);

    // At t = 60ms (halfway through 0.12s urgent ramp-out, inside 0.20s idle->expire mix)
    const p60 = ghostPose(ghost, 10060, balance);
    expect(p60).not.toBeNull();
    const t0Mid = findTrack(p60!.tracks, 0)!;
    expect(t0Mid.timeSec).toBeCloseTo(0.06, 5);
    expect(t0Mid.mixFrom?.anim).toBe('idle');
    expect(t0Mid.mixSec).toBeCloseTo(0.06, 5);
    expect(t0Mid.mixDurSec).toBeCloseTo(0.2, 5);

    const t2Mid = findTrack(p60!.tracks, 2);
    const t3Mid = findTrack(p60!.tracks, 3);
    expect(t2Mid).toBeDefined();
    expect(t3Mid).toBeDefined();
    expect(t2Mid!.alpha).toBeCloseTo(rampOut(0.06, 0.12), 5);
    expect(t3Mid!.alpha).toBeCloseTo(rampOut(0.06, 0.12), 5);
    expect(t2Mid!.alpha).toBeGreaterThan(0);
    expect(t2Mid!.alpha).toBeLessThan(1);

    // At t = 120ms (urgent ramp-out finished; idle->expire mix still active)
    const p120 = ghostPose(ghost, 10120, balance);
    expect(p120).not.toBeNull();
    expect(findTrack(p120!.tracks, 0)!.mixFrom?.anim).toBe('idle');
    expect(findTrack(p120!.tracks, 0)!.mixSec).toBeCloseTo(0.12, 5);
    const t2Done = findTrack(p120!.tracks, 2);
    const t3Done = findTrack(p120!.tracks, 3);
    if (t2Done) expect(t2Done.alpha).toBeCloseTo(0, 5);
    if (t3Done) expect(t3Done.alpha).toBeCloseTo(0, 5);

    // At t = 200ms (idle->expire mix complete)
    const p200 = ghostPose(ghost, 10200, balance);
    expect(p200).not.toBeNull();
    const t0PostMix = findTrack(p200!.tracks, 0)!;
    expect(t0PostMix.timeSec).toBeCloseTo(0.2, 5);
    // Once mixSec >= mixDurSec, mixFrom is dropped or mixSec >= mixDurSec
    if (t0PostMix.mixFrom) {
      expect(t0PostMix.mixSec).toBeGreaterThanOrEqual(t0PostMix.mixDurSec!);
    }

    // At t = 449ms (still alive)
    const p449 = ghostPose(ghost, 10449, balance);
    expect(p449).not.toBeNull();
    expect(findTrack(p449!.tracks, 0)!.timeSec).toBeCloseTo(0.449, 5);

    // At t = 450ms and 499ms (holds empty last frame for 0.05s after 0.45s clip), then null after 500ms
    expect({
      at450: ghostPose(ghost, 10450, balance) !== null,
      at499: ghostPose(ghost, 10499, balance) !== null,
      at501: ghostPose(ghost, 10501, balance) !== null,
      at600: ghostPose(ghost, 10600, balance) !== null,
    }).toEqual({ at450: true, at499: true, at501: false, at600: false });
  });

  it('ANIM-PICKUP-R4: expire ghost key does not collide with a newly spawned live pickup on the same cell', () => {
    const snapBefore = makeSnapshot({
      mango: { x: 4, y: 5, golden: false, leftMs: 0, totalMs: 8000, ageMs: 8000 },
      timeMs: 10000,
    });
    const prev = pickupItems(snapBefore, balance);
    const snapAfter = makeSnapshot({
      mango: { x: 4, y: 5, golden: false, leftMs: 8000, totalMs: 8000, ageMs: 0 },
      timeMs: 10000,
    });
    const res = ghostsFromEvents(prev, [{ type: 'rotted', x: 4, y: 5, leftRock: false }], snapAfter, 10000);
    expect(res.ghosts).toHaveLength(1);
    const liveAfter = pickupItems(snapAfter, balance);
    expect(liveAfter).toHaveLength(1);
    const gPose = ghostPose(res.ghosts[0], 10050, balance)!;
    const lPose = livePickupPose(liveAfter[0], balance);
    expect(gPose.key).not.toBe(lPose.key);
  });

  it('ANIM-PICKUP-R4: ghost urgent ramps out from its current partial weight when item expires during urgent ramp-in', () => {
    // lifeMs = 200ms -> 30% left = 60ms -> at ageMs = 200ms, sinceUrgent = 0.06s < 0.15s
    const expectedStartWeight = rampIn(0.06, 0.15);
    expect(expectedStartWeight).toBeGreaterThan(0);
    expect(expectedStartWeight).toBeLessThan(1);

    const ghost: PickupGhost = {
      kind: 'mango',
      key: 'mango:4,5',
      x: 4,
      y: 5,
      ageMs: 200,
      lifeMs: 200,
      startMs: 10000,
    };
    const p0 = ghostPose(ghost, 10000, balance)!;
    const t2At0 = findTrack(p0.tracks, 2)!;
    expect(t2At0.alpha).toBeCloseTo(expectedStartWeight, 5);

    const p60 = ghostPose(ghost, 10060, balance)!;
    const t2At60 = findTrack(p60.tracks, 2)!;
    expect(t2At60.alpha).toBeCloseTo(expectedStartWeight * rampOut(0.06, 0.12), 5);
  });

  it('ANIM-PICKUP-R4: expire event with no matching prev item does not throw and emits no ghost', () => {
    const snap = makeSnapshot({ timeMs: 12000 });
    const res = ghostsFromEvents([], [{ type: 'rotted', x: 4, y: 5, leftRock: false }], snap, 12000);
    expect(res.ghosts).toHaveLength(0);
  });

  it('ANIM-PICKUP-R4: mango expire ghost does NOT have track 3 urgent_blink', () => {
    const ghost: PickupGhost = {
      kind: 'mango',
      key: 'mango:4,5',
      x: 4,
      y: 5,
      ageMs: 8000,
      lifeMs: 8000,
      startMs: 10000,
    };
    const p30 = ghostPose(ghost, 10030, balance);
    expect(p30).not.toBeNull();
    expect(findTrack(p30!.tracks, 2)).toBeDefined();
    expect(findTrack(p30!.tracks, 3)).toBeUndefined();
  });
});

describe('QA Lab Rigs Slice 1 — Case 3: Sim clock freezing & sim-second progression', () => {
  it('RIG-BOARD Clock: poses freeze when sim time does not advance (pause) and ignore wall clock', () => {
    const nowSpy = vi.spyOn(Date, 'now');
    const perfSpy = vi.spyOn(performance, 'now');
    try {
      nowSpy.mockReturnValue(1_000_000);
      perfSpy.mockReturnValue(1000);

      const sim = createSim(balance, 99, { startLevel: 1 });
      sim.advance(250);
      const snap1 = sim.snapshot();
      const items1 = pickupItems(snap1, balance);
      expect(items1.length).toBeGreaterThan(0);
      const pose1 = livePickupPose(items1[0], balance);

      // Wall clock advances 5 seconds while sim is paused (no sim.advance)
      nowSpy.mockReturnValue(1_005_000);
      perfSpy.mockReturnValue(6000);

      const snap2 = sim.snapshot();
      const items2 = pickupItems(snap2, balance);
      const pose2 = livePickupPose(items2[0], balance);

      expect(pose2.tracks).toEqual(pose1.tracks);

      // Ghost pose also freezes when sim nowMs does not advance
      const ghost: PickupGhost = {
        kind: 'mango',
        key: 'mango:1,1',
        x: 1,
        y: 1,
        ageMs: 8000,
        lifeMs: 8000,
        startMs: snap1.timeMs,
      };
      const g1 = ghostPose(ghost, snap1.timeMs + 100, balance);
      nowSpy.mockReturnValue(1_010_000);
      perfSpy.mockReturnValue(11000);
      const g2 = ghostPose(ghost, snap1.timeMs + 100, balance);
      expect(g2).toEqual(g1);
    } finally {
      nowSpy.mockRestore();
      perfSpy.mockRestore();
    }
  });

  it('RIG-BOARD Clock: poses advance in sim seconds when sim advances', () => {
    const sim = createSim(balance, 99, { startLevel: 1 });
    sim.advance(100);
    const itemsA = pickupItems(sim.snapshot(), balance);
    const poseA = livePickupPose(itemsA[0], balance);

    sim.advance(150);
    const itemsB = pickupItems(sim.snapshot(), balance);
    const poseB = livePickupPose(itemsB[0], balance);

    const tA = findTrack(poseA.tracks, 0)!.timeSec;
    const tB = findTrack(poseB.tracks, 0)!.timeSec;
    expect(tB - tA).toBeCloseTo(0.15, 5);
  });
});
