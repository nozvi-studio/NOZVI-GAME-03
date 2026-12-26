import { describe, it, expect, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    WEBGL: 2,
    CANVAS: 1,
    HEADLESS: 3,
  },
}));
import balanceJson from '../../config/balance.json';
import { createSim, type SimEvent, type SimSnapshot } from '../../src/core';
import { parseGameBalance, type GameBalance } from '../../src/game/config/gameBalance';
import {
  BOARD_RIG_REGISTRY,
  admitPoses,
  type BoardRigKind,
  type BoardRigPose,
} from '../../src/game/art/boardRigModel';
import {
  ghostPose,
  ghostsFromEvents,
  livePickupPose,
  pickupItems,
  shiftItems,
  type PickupItem,
} from '../../src/game/art/pickupRigModel';
import {
  BoardRigLayer,
  PICKUP_KINDS,
} from '../../src/game/art/boardRig';
import { drawMango } from '../../src/game/render/mango';
import { drawSkillObjects } from '../../src/game/render/skills';
import { LIGHT } from '../../src/game/render/palette';
import { DEFAULT_LOOK } from '../../src/game/render/biomePalette';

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
    snipWall: [],
    timeMs: 10000,
    ...overrides,
  };
}

function makeMockGraphics() {
  const calls: { method: string; args: unknown[] }[] = [];
  const g: Record<string, unknown> = {};
  const methods = [
    'clear',
    'fillStyle',
    'lineStyle',
    'fillCircle',
    'strokeCircle',
    'fillEllipse',
    'strokeEllipse',
    'fillRect',
    'strokeRect',
    'fillRoundedRect',
    'strokeRoundedRect',
    'beginPath',
    'closePath',
    'moveTo',
    'lineTo',
    'arc',
    'fillPath',
    'strokePath',
    'fillPoints',
    'strokePoints',
    'lineBetween',
    'fillTriangle',
    'strokeTriangle',
    'save',
    'restore',
    'translateCanvas',
    'rotateCanvas',
    'scaleCanvas',
  ];
  for (const m of methods) {
    g[m] = vi.fn((...args: unknown[]) => {
      calls.push({ method: m, args });
      return g;
    });
  }
  return { graphics: g as unknown as Phaser.GameObjects.Graphics, calls };
}

function makePose(overrides: Partial<BoardRigPose> & { key: string }): BoardRigPose {
  return {
    kind: 'mango',
    group: 'items',
    x: 0,
    y: 0,
    alpha: 1,
    priority: 1,
    settled: true,
    tracks: [{ track: 0, anim: 'idle', loop: true, timeSec: 0.5, alpha: 1 }],
    ...overrides,
  };
}

describe('QA Lab Rigs Slice 1 — Case 4: Fallback, Reduce Motion & Ripeness Arc (RIG-BOARD-R7/R8, ANIM-PICKUP-R6)', () => {
  it('ANIM-PICKUP-R6: drawMango draws ripeness arc on procedural path, suppresses mango & arc when rigged, and always keeps rottenRocks', () => {
    const snap = makeSnapshot({
      mango: { x: 4, y: 5, golden: false, leftMs: 2000, totalMs: 8000, ageMs: 6000 },
      rottenRocks: [{ x: 1, y: 1, state: 'solid', leftMs: 3000 }],
    });
    const items = pickupItems(snap, balance);
    expect(items).toHaveLength(1);
    const mangoKey = items[0].key;

    // 1. Procedural / fallback path (empty rigged set): draws mango AND ripeness arc
    const proc = makeMockGraphics();
    drawMango(proc.graphics, snap, 32, LIGHT, DEFAULT_LOOK, 10000, false, 1, new Set());
    const procArcs = proc.calls.filter((c) => c.method === 'arc');
    expect(procArcs.length).toBeGreaterThan(0);

    // 2. Rigged path (mangoKey in rigged): suppresses mango AND ripeness arc
    const riggedOnly = makeMockGraphics();
    const snapNoRock = { ...snap, rottenRocks: [] };
    drawMango(riggedOnly.graphics, snapNoRock, 32, LIGHT, DEFAULT_LOOK, 10000, false, 1, new Set([mangoKey]));
    expect(riggedOnly.calls.filter((c) => c.method === 'arc')).toHaveLength(0);
    // No procedural drawing calls for the rigged mango at all
    const drawOps = riggedOnly.calls.filter((c) =>
      ['fillCircle', 'strokeCircle', 'fillEllipse', 'strokeEllipse', 'fillPath', 'strokePath', 'arc'].includes(c.method),
    );
    expect(drawOps).toHaveLength(0);

    // 3. Rigged mango + rottenRock present: rottenRock is still drawn procedurally, ripeness arc still absent
    const riggedWithRock = makeMockGraphics();
    drawMango(riggedWithRock.graphics, snap, 32, LIGHT, DEFAULT_LOOK, 10000, false, 1, new Set([mangoKey]));
    expect(riggedWithRock.calls.filter((c) => c.method === 'arc')).toHaveLength(0);
    const rockDrawOps = riggedWithRock.calls.filter((c) =>
      ['fillCircle', 'strokeCircle', 'fillEllipse', 'fillRoundedRect', 'fillPath', 'fillPoints'].includes(c.method),
    );
    expect(rockDrawOps.length).toBeGreaterThan(0);
  });

  it('RIG-BOARD-R7: drawSkillObjects suppresses only rigged orbs/rain mangoes and leaves unrigged items + snipWall drawn procedurally', () => {
    const snap = makeSnapshot({
      orbs: [
        { x: 2, y: 2, leftMs: 5000 },
        { x: 5, y: 5, leftMs: 5000 },
      ],
      rainMangoes: [{ x: 3, y: 4, leftMs: 6000 }],
      snipWall: [{ x: 7, y: 7, state: 'solid', leftMs: 2000 }],
    });
    const items = pickupItems(snap, balance);
    const allKeys = new Set(items.map((i) => i.key));
    const oneOrbKey = items.find((i) => i.kind === 'orb' && i.x === 2 && i.y === 2)!.key;

    // All pickups rigged, no snipWall -> zero draw ops
    const allRiggedNoWall = makeMockGraphics();
    drawSkillObjects(
      allRiggedNoWall.graphics,
      { ...snap, snipWall: [] },
      32,
      LIGHT,
      DEFAULT_LOOK,
      balance,
      10000,
      allKeys,
    );
    const opsWhenAllRigged = allRiggedNoWall.calls.filter((c) =>
      ['fillCircle', 'strokeCircle', 'fillEllipse', 'fillRect', 'fillRoundedRect', 'fillPath', 'strokePath'].includes(c.method),
    );
    expect(opsWhenAllRigged).toHaveLength(0);

    // All pickups rigged, snipWall present -> snipWall is still drawn
    const allRiggedWithWall = makeMockGraphics();
    drawSkillObjects(allRiggedWithWall.graphics, snap, 32, LIGHT, DEFAULT_LOOK, balance, 10000, allKeys);
    const wallOps = allRiggedWithWall.calls.filter((c) =>
      ['fillCircle', 'strokeCircle', 'fillRect', 'fillRoundedRect', 'fillPath', 'lineBetween'].includes(c.method),
    );
    expect(wallOps.length).toBeGreaterThan(0);

    // Partial rigged (only 1 of 2 orbs rigged) -> fewer draw ops than none rigged, more than all rigged
    const noneRigged = makeMockGraphics();
    drawSkillObjects(noneRigged.graphics, { ...snap, snipWall: [] }, 32, LIGHT, DEFAULT_LOOK, balance, 10000, new Set());
    const partialRigged = makeMockGraphics();
    drawSkillObjects(
      partialRigged.graphics,
      { ...snap, snipWall: [] },
      32,
      LIGHT,
      DEFAULT_LOOK,
      balance,
      10000,
      new Set([oneOrbKey]),
    );
    expect(partialRigged.calls.length).toBeGreaterThan(0);
    expect(partialRigged.calls.length).toBeLessThan(noneRigged.calls.length);
  });

  it('RIG-BOARD-R8: toggling Reduce Motion off mid-run does not replay appear for items already on the board', () => {
    // Items already on board for >= appearMs (400ms) when Reduce Motion is turned off
    const snap = makeSnapshot({
      mango: { x: 4, y: 5, golden: false, leftMs: 6000, totalMs: 8000, ageMs: 2000 },
      rainMangoes: [{ x: 2, y: 3, leftMs: 6500 }], // ageMs = 8000 - 6500 = 1500
      orbs: [{ x: 7, y: 1, leftMs: 5000 }], // ageMs = 8000 - 5000 = 3000
    });

    const items = pickupItems(snap, balance);
    expect(items).toHaveLength(3);
    for (const item of items) {
      const pose = livePickupPose(item, balance);
      const t0 = pose.tracks.find((t) => t.track === 0);
      expect(t0?.anim, `item ${item.key} (ageMs=${item.ageMs}) must start in idle, not appear`).toBe('idle');
      expect(t0?.loop).toBe(true);
    }
  });

  it('RIG-BOARD-R8: BoardRigLayer with empty loaded kinds (Reduce Motion / non-WebGL / missing assets) falls back cleanly for all pickups', () => {
    const fakeScene = {
      renderer: { type: 0 },
      cache: { json: { exists: () => false }, text: { exists: () => false } },
      textures: { exists: () => false },
    } as unknown as Phaser.Scene;
    const fakeBoard = {
      getIndex: () => 0,
      addAt: vi.fn(),
      remove: vi.fn(),
    } as unknown as Phaser.GameObjects.Container;

    expect(BoardRigLayer.isWebGL(fakeScene)).toBe(false);
    expect(BoardRigLayer.loadedKinds(fakeScene, PICKUP_KINDS).size).toBe(0);

    const layer = new BoardRigLayer(fakeScene, fakeBoard, {}, balance, new Set<BoardRigKind>());
    const snap = makeSnapshot({
      mango: { x: 4, y: 5, golden: false, leftMs: 6000, totalMs: 8000, ageMs: 2000 },
      orbs: [{ x: 7, y: 1, leftMs: 5000 }],
      rainMangoes: [{ x: 2, y: 3, leftMs: 6000 }],
    });

    layer.sync(snap, 32);
    expect(layer.rigged.size).toBe(0);
    expect(layer.liveCount).toBe(0);
    // R12: fallbackCount counts only poses dropped by the maxLive budget, not unloaded/procedural kinds (R8)
    expect(layer.fallbackCount).toBe(0);

    layer.destroy();
  });
});

describe('QA Lab Rigs Slice 1 — Case 5: Budget, priority admission & freezing (RIG-BOARD-R7)', () => {
  it('RIG-BOARD-R7: livePickupPose and ghostPose priorities order ghosts & appear > urgent > idle, and mark idle as settled', () => {
    const appearPose = livePickupPose(
      { kind: 'mango', key: 'mango:1,1', x: 1, y: 1, ageMs: 100, lifeMs: 8000 },
      balance,
    );
    const idlePose = livePickupPose(
      { kind: 'mango', key: 'mango:2,2', x: 2, y: 2, ageMs: 2000, lifeMs: 8000 },
      balance,
    );
    const urgentPose = livePickupPose(
      { kind: 'mango', key: 'mango:3,3', x: 3, y: 3, ageMs: 6000, lifeMs: 8000 },
      balance,
    );
    const ghost = ghostPose(
      { kind: 'mango', key: 'mango:4,4', x: 4, y: 4, ageMs: 8000, lifeMs: 8000, startMs: 10000 },
      10050,
      balance,
    )!;

    expect(ghost.priority).toBeGreaterThan(urgentPose.priority);
    expect(appearPose.priority).toBeGreaterThan(urgentPose.priority);
    expect(urgentPose.priority).toBeGreaterThan(idlePose.priority);

    // Excess idle poses are eligible to be frozen (settled: true); active/appear/urgent/ghost are not settled
    expect(idlePose.settled).toBe(true);
    expect(appearPose.settled).toBe(false);
    expect(urgentPose.settled).toBe(false);
    expect(ghost.settled).toBe(false);
  });

  it('RIG-BOARD-R7: admitPoses enforces maxLive cap, priority admission, and row-major (y, x) tie-breaking', () => {
    const poses: BoardRigPose[] = [
      makePose({ key: 'idle-b', x: 5, y: 2, priority: 1, settled: true }),
      makePose({ key: 'idle-a', x: 1, y: 2, priority: 1, settled: true }),
      makePose({ key: 'idle-top', x: 9, y: 0, priority: 1, settled: true }),
      makePose({ key: 'urgent-1', x: 8, y: 8, priority: 2, settled: false }),
      makePose({ key: 'appear-1', x: 7, y: 7, priority: 3, settled: false }),
      makePose({ key: 'ghost-1', x: 6, y: 6, priority: 3, settled: false }),
    ];

    const res = admitPoses(poses, 4, 4);
    expect(res.drawn).toHaveLength(4);
    const drawnKeys = res.drawn.map((p) => p.key);

    // Must admit ghost-1, appear-1, urgent-1, and row-major first idle (idle-top at y=0)
    expect(drawnKeys).toContain('ghost-1');
    expect(drawnKeys).toContain('appear-1');
    expect(drawnKeys).toContain('urgent-1');
    expect(drawnKeys).toContain('idle-top');
    expect(drawnKeys).not.toContain('idle-a');
    expect(drawnKeys).not.toContain('idle-b');

    // Check row-major tie break among equal priority at same y
    const res5 = admitPoses(poses, 5, 5);
    const drawnKeys5 = res5.drawn.map((p) => p.key);
    expect(drawnKeys5).toContain('idle-a'); // (1, 2) before (5, 2)
    expect(drawnKeys5).not.toContain('idle-b');
  });

  it('RIG-BOARD-R7: maxApply caps state.apply calls by freezing excess settled idle poses without dropping them from drawn', () => {
    const poses: BoardRigPose[] = [
      makePose({ key: 'ghost', x: 0, y: 0, priority: 3, settled: false }),
      makePose({ key: 'urgent', x: 1, y: 0, priority: 2, settled: false }),
      makePose({ key: 'idle-1', x: 2, y: 0, priority: 1, settled: true }),
      makePose({ key: 'idle-2', x: 3, y: 0, priority: 1, settled: true }),
      makePose({ key: 'idle-3', x: 4, y: 0, priority: 1, settled: true }),
    ];

    // maxLive = 5 (all 5 drawn, none half-drawn/dropped), maxApply = 3 (only 3 get apply, 2 excess idle frozen)
    const res = admitPoses(poses, 5, 3);
    expect(res.drawn).toHaveLength(5);
    expect(res.apply.size).toBe(3);
    expect(res.apply.has('ghost')).toBe(true);
    expect(res.apply.has('urgent')).toBe(true);
    expect(res.apply.has('idle-1')).toBe(true);
    expect(res.apply.has('idle-2')).toBe(false);
    expect(res.apply.has('idle-3')).toBe(false);
  });

  it('RIG-BOARD-R7: maxLive = 0 draws nothing and applies nothing', () => {
    const poses: BoardRigPose[] = [
      makePose({ key: 'ghost', x: 0, y: 0, priority: 3, settled: false }),
    ];
    const res = admitPoses(poses, 0, 10);
    expect(res.drawn).toHaveLength(0);
    expect(res.apply.size).toBe(0);
  });
});

describe('QA Lab Rigs Slice 1 — Case 6: Lifecycle (reset, boardResized) & Config (RIG-BOARD-R9/R11)', () => {
  it('RIG-BOARD-R9: shiftItems shifts coordinates and cell keys by boardResized offset', () => {
    const snap = makeSnapshot({
      mango: { x: 4, y: 5, golden: false, leftMs: 6000, totalMs: 8000, ageMs: 2000 },
      orbs: [{ x: 3, y: 7, leftMs: 4000 }],
      rainMangoes: [{ x: 8, y: 2, leftMs: 5000 }],
    });
    const before = pickupItems(snap, balance);
    const shifted = shiftItems(before, 2);

    // Coordinates shifted by +2
    expect(shifted.map((i) => [i.x, i.y])).toEqual(before.map((i) => [i.x + 2, i.y + 2]));

    // Shifted keys must match pickupItems on the resized board snapshot so identity is preserved!
    const resizedSnap = makeSnapshot({
      mango: { x: 6, y: 7, golden: false, leftMs: 6000, totalMs: 8000, ageMs: 2000 },
      orbs: [{ x: 5, y: 9, leftMs: 4000 }],
      rainMangoes: [{ x: 10, y: 4, leftMs: 5000 }],
    });
    const after = pickupItems(resizedSnap, balance);
    expect(shifted.map((i) => i.key)).toEqual(after.map((i) => i.key));

    // Negative offset (board shrink) also shifts cleanly
    const shrunk = shiftItems(after, -2);
    expect(shrunk.map((i) => [i.x, i.y])).toEqual(before.map((i) => [i.x, i.y]));
    expect(shrunk.map((i) => i.key)).toEqual(before.map((i) => i.key));
  });

  it('RIG-BOARD-R9: ghostsFromEvents applies boardResized in event order relative to expire events', () => {
    const prev: PickupItem[] = [
      { kind: 'mango', key: 'mango:4,5', x: 4, y: 5, ageMs: 8000, lifeMs: 8000 },
      { kind: 'orb', key: 'orb:2,3', x: 2, y: 3, ageMs: 8000, lifeMs: 8000 },
    ];
    // Event order: mango rots at (4,5), THEN boardResized (+1), THEN orb expires at new coord (3,4)
    const events: SimEvent[] = [
      { type: 'rotted', x: 4, y: 5, leftRock: false },
      { type: 'boardResized', cols: 13, rows: 13, offset: 1 },
      { type: 'orbExpired', x: 3, y: 4 },
    ];
    const snap = makeSnapshot({ timeMs: 12000 });
    const res = ghostsFromEvents(prev, events, snap, 12000);

    expect(res.ghosts).toHaveLength(2);
    const mangoGhost = res.ghosts.find((g) => g.kind === 'mango');
    const orbGhost = res.ghosts.find((g) => g.kind === 'orb');
    // Mango ghost was created before resize -> shifted to (5, 6)
    expect(mangoGhost).toMatchObject({ x: 5, y: 6 });
    // Orb was shifted in prev by resize to (3, 4), then expired at (3, 4) -> ghost stays at (3, 4)
    expect(orbGhost).toMatchObject({ x: 3, y: 4 });
  });

  it('RIG-BOARD-R9: BoardRigLayer.reset() clears pending ghosts on run start / restart', () => {
    const fakeScene = {
      renderer: { type: 0 },
      cache: { json: { exists: () => false }, text: { exists: () => false } },
      textures: { exists: () => false },
    } as unknown as Phaser.Scene;
    const fakeBoard = {
      getIndex: () => 0,
      addAt: vi.fn(),
      remove: vi.fn(),
    } as unknown as Phaser.GameObjects.Container;

    const layer = new BoardRigLayer(fakeScene, fakeBoard, {}, balance, new Set<BoardRigKind>());

    // Seed an item, then rot it to create a pending ghost
    const snap1 = makeSnapshot({
      mango: { x: 4, y: 5, golden: false, leftMs: 100, totalMs: 8000, ageMs: 7900 },
      timeMs: 10000,
    });
    layer.sync(snap1, 32);
    const snap2 = makeSnapshot({ mango: null, timeMs: 10100 });
    layer.onEvents([{ type: 'rotted', x: 4, y: 5, leftRock: false }], snap2);
    layer.sync(snap2, 32);

    // Reset (new run / checkpoint restart) -> ghosts cleared, sync with empty board reports 0 live & 0 fallback
    layer.reset();
    layer.sync(makeSnapshot({ timeMs: 10200 }), 32);
    expect(layer.liveCount).toBe(0);
    expect(layer.fallbackCount).toBe(0);
    expect(layer.rigged.size).toBe(0);

    layer.destroy();
  });

  it('RIG-BOARD-R11: balance.json matches spec tuning constants and parseBalance rejects invalid boardRig/pickupRig values', () => {
    expect(balance.ui.boardRig.maxLive).toBeGreaterThan(0);
    expect(balance.ui.boardRig.maxApply).toBeGreaterThan(0);
    expect(balance.ui.boardRig.cellUnits).toEqual({ mango: 200, golden: 200, orb: 200 });

    expect(balance.ui.pickupRig).toEqual({
      appearMs: 400,
      idleMs: { mango: 2400, golden: 2400, orb: 2000 },
      urgentLoopMs: 600,
      urgentLeft: 0.3,
      orbBlinkLeft: 0.25,
      mixInMs: 150,
      mixOutMs: 120,
      expireMs: 450,
      expireMixMs: 200,
    });

    // Registry covers all pickup kinds
    expect(PICKUP_KINDS).toEqual(['mango', 'golden', 'orb']);
    for (const k of PICKUP_KINDS) {
      expect(BOARD_RIG_REGISTRY[k].key).toBeTruthy();
      expect(BOARD_RIG_REGISTRY[k].skeleton).toBeTruthy();
      expect(BOARD_RIG_REGISTRY[k].atlas).toBeTruthy();
    }

    // Validator rejects invalid values
    const badMaxLive = structuredClone(balanceJson);
    badMaxLive.ui.boardRig.maxLive = 0;
    expect(() => parseGameBalance(badMaxLive)).toThrow();

    const badUrgentLeft = structuredClone(balanceJson);
    badUrgentLeft.ui.pickupRig.urgentLeft = 1.5;
    expect(() => parseGameBalance(badUrgentLeft)).toThrow();

    const badAppearMs = structuredClone(balanceJson);
    badAppearMs.ui.pickupRig.appearMs = -10;
    expect(() => parseGameBalance(badAppearMs)).toThrow();
  });
});
