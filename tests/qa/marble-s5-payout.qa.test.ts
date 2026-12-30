import { describe, it, expect } from 'vitest';
import { createSession } from '../../src/session';
import { load, save, SAVE_KEY, SAVE_VERSION, memoryStore } from '../../src/meta';
import type { KeyValueStore, RunLog } from '../../src/meta';
import { loadBalance } from '../support/balance';
import { playerStore } from '../support/playerStore';

function makeDeps(opts?: {
  store?: KeyValueStore;
  seed?: number;
  patchBalance?: (json: any) => void;
}) {
  let seed = opts?.seed ?? 101;
  let nowMs = 1_000_000;
  const store = opts?.store ?? playerStore();
  const balance = loadBalance(opts?.patchBalance);
  return {
    balance,
    store,
    newSeed: () => seed++,
    now: () => (nowMs += 100),
    today: () => 20_000,
  };
}



/**
 * Safely steers the snake toward the mango while avoiding walls and its own body,
 * using only public session.snapshot(), session.turn(), and session.frame().
 */
function steerToEat(
  session: ReturnType<typeof createSession>,
  targetEaten: number,
  maxFrames = 800,
): number {
  let eaten = 0;
  for (let i = 0; i < maxFrames; i++) {
    if (session.summary()) break;
    const snap = session.snapshot() as any;
    if (snap.over) break;
    const head = snap.snake?.[0];
    const mango = snap.mango ?? snap.food;
    const size: number = snap.size ?? snap.gridSize ?? 17;
    if (head && mango) {
      const body = new Set<string>(
        (snap.snake as Array<{ x: number; y: number }>)
          .slice(0, -1)
          .map((s) => `${s.x},${s.y}`),
      );
      const dir = snap.dir ?? { x: 1, y: 0 };
      const dirs: Array<[-1 | 0 | 1, -1 | 0 | 1]> = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      // Filter out 180-degree reversal, walls, and body cells
      const safe = dirs.filter(([cx, cy]) => {
        if (cx === -dir.x && cy === -dir.y) return false;
        const nx = head.x + cx;
        const ny = head.y + cy;
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) return false;
        if (body.has(`${nx},${ny}`)) return false;
        return true;
      });
      if (safe.length > 0) {
        safe.sort((a, b) => {
          const da = Math.abs(head.x + a[0] - mango.x) + Math.abs(head.y + a[1] - mango.y);
          const db = Math.abs(head.x + b[0] - mango.x) + Math.abs(head.y + b[1] - mango.y);
          return da - db;
        });
        session.turn(safe[0][0], safe[0][1]);
      }
    }
    const events = session.frame(50);
    for (const ev of events) {
      if ((ev as any).type === 'ate') eaten++;
    }
    if (session.summary()) break;
    if (eaten >= targetEaten) break;
  }
  return eaten;
}

/** Runs frames straight ahead until the snake hits a wall/hazard and dies. */
function runUntilDeath(session: ReturnType<typeof createSession>, maxFrames = 800): void {
  for (let i = 0; i < maxFrames; i++) {
    if (session.summary()) return;
    session.frame(100);
  }
}

describe('MEC-009 Marble payout & unlock (Black-box QA)', () => {
  it('MEC-009-R5: HomeModel.marbleUnlocked is false before any run, true after first run end', () => {
    const deps = makeDeps();
    const session = createSession(deps);

    expect(session.homeModel().marbleUnlocked).toBe(false);
    expect(session.homeModel().marbles).toBe(0);

    session.startRun(1, 'home');
    // Still false mid-run (before run end)
    expect(session.homeModel().marbleUnlocked).toBe(false);

    session.quit();
    expect(session.homeModel().marbleUnlocked).toBe(true);
  });

  it('MEC-009-R1/R2/R4 ECO-R1: death run end pays a marble per mangoesPerMarble and populates summary + log', () => {
    const deps = makeDeps();
    const session = createSession(deps);
    const mangoes = deps.balance.economy.mangoesPerMarble;
    expect(mangoes).toBe(2);

    session.startRun(1, 'home');
    const eatenBeforeDeath = steerToEat(session, 2);
    expect(eatenBeforeDeath).toBe(2);
    expect(session.summary()).toBeNull();

    runUntilDeath(session);
    const sum = session.summary();
    expect(sum).not.toBeNull();
    expect(sum!.won).toBe(false);
    expect(sum!.cause).not.toBe('quit');
    expect(sum!.cause).not.toBe('clear');
    expect(sum!.eaten).toBeGreaterThanOrEqual(2);
    expect(sum!.marblesEarned).toBe(Math.floor(sum!.eaten / mangoes));
    expect(sum!.marblesTotal).toBe(sum!.marblesEarned);
    expect(session.homeModel().marbles).toBe(sum!.marblesTotal);

    const log: RunLog = JSON.parse(session.exportLog());
    const runEnd = log.entries.find((r) => r.type === 'run_end');
    expect(runEnd).toBeDefined();
    expect(runEnd && runEnd.type === 'run_end' ? runEnd.marbles : -1).toBe(sum!.marblesEarned);
  });

  it('MEC-009-R1/R2: quit pays nothing with a configured multiplier', () => {
    const deps = makeDeps({
      patchBalance: (b) => {
        b.economy.mangoesPerMarble = 1;
      },
    });
    const session = createSession(deps);

    session.startRun(1, 'home');
    const eaten = steerToEat(session, 2);
    expect(eaten).toBe(2);
    expect(session.summary()).toBeNull();

    session.quit();
    const sum = session.summary()!;
    expect(sum.cause).toBe('quit');
    expect(sum.eaten).toBe(2);
    // MEC-009-R2 owner 2026-12-13: quit pays nothing at any multiplier.
    expect(sum.marblesEarned).toBe(0);
    expect(sum.marblesTotal).toBe(0);
  });

  it('MEC-009-R2 ECO-R1: win (clear) run end pays a marble per mangoesPerMarble', () => {
    const deps = makeDeps({
      patchBalance: (b) => {
        b.director.enabled = false;
      },
    });
    const session = createSession(deps);

    session.startRun(1, 'home');
    const skipped = session.skipTo(deps.balance.level.maxLevel);
    expect(skipped).toBe(true);
    steerToEat(session, 100, 6000);

    const sum = session.summary();
    expect(sum).not.toBeNull();
    expect(sum!.won).toBe(true);
    expect(sum!.cause).toBe('clear');
    expect(sum!.eaten).toBeGreaterThanOrEqual(1);
    expect(sum!.marblesEarned).toBe(Math.floor(sum!.eaten / deps.balance.economy.mangoesPerMarble));
    expect(sum!.marblesTotal).toBe(sum!.marblesEarned);
  });

  it('MEC-009-R2: quit pays nothing', () => {
    const deps = makeDeps();
    const session = createSession(deps);

    session.startRun(1, 'home');
    const eaten = steerToEat(session, 2);
    expect(eaten).toBe(2);
    expect(session.summary()).toBeNull();

    session.quit();
    const sum = session.summary()!;
    expect(sum.cause).toBe('quit');
    expect(sum.eaten).toBe(2);
    // MEC-009-R2 owner 2026-12-13 replaces the earlier quit-pays rule.
    expect(sum.marblesEarned).toBe(0);
    expect(sum.marblesTotal).toBe(sum.marblesEarned);
  });

  it('MEC-009-R2: double quit pays nothing', () => {
    const deps = makeDeps();
    const session = createSession(deps);

    session.startRun(1, 'home');
    const eaten = steerToEat(session, 2);
    expect(eaten).toBe(2);
    expect(session.summary()).toBeNull();

    session.quit();
    const afterFirst = session.homeModel().marbles;
    // MEC-009-R2 owner 2026-12-13: neither quit pays.
    expect(afterFirst).toBe(0);

    session.quit();
    expect(session.homeModel().marbles).toBe(afterFirst);
    expect(session.save().marbles).toBe(afterFirst);
  });

  it('MEC-009-R2: abandoned run (startRun while active) pays nothing', () => {
    const deps = makeDeps();
    const session = createSession(deps);

    session.startRun(1, 'home');
    const eaten1 = steerToEat(session, 2);
    expect(eaten1).toBe(2);
    expect(session.summary()).toBeNull();

    // Abandon active run by starting a new one
    session.startRun(1, 'results');
    // MEC-009-R2 owner 2026-12-13: abandoning an active run pays nothing.
    const expectedAfterFirst = 0;
    expect(session.save().marbles).toBe(expectedAfterFirst);
    expect(session.homeModel().marbleUnlocked).toBe(true);

    // Quit second run with 0 eaten -> total should stay expectedAfterFirst
    session.quit();
    const sum2 = session.summary()!;
    expect(sum2.eaten).toBe(0);
    expect(sum2.marblesEarned).toBe(0);
    expect(sum2.marblesTotal).toBe(expectedAfterFirst);
    expect(session.save().marbles).toBe(expectedAfterFirst);
  });

  it('MEC-009-R1: 0 mangoes eaten pays 0 marbles and still unlocks marble machine', () => {
    const deps = makeDeps();
    const session = createSession(deps);

    session.startRun(1, 'home');
    session.frame(16);
    session.quit();

    const sum = session.summary()!;
    expect(sum.eaten).toBe(0);
    expect(sum.marblesEarned).toBe(0);
    expect(sum.marblesTotal).toBe(0);
    expect(session.homeModel().marbles).toBe(0);
    expect(session.homeModel().marbleUnlocked).toBe(true);
  });

  it('MEC-009-R2: unended run pays nothing to storage', () => {
    const deps = makeDeps();
    const session = createSession(deps);

    session.startRun(1, 'home');
    const eaten = steerToEat(session, 2);
    expect(eaten).toBe(2);
    expect(session.summary()).toBeNull();

    // Simulate app killed mid-run: reload from store without calling quit/death
    const reloaded = createSession(makeDeps({ store: deps.store }));
    expect(reloaded.homeModel().marbles).toBe(0);
    expect(reloaded.homeModel().marbleUnlocked).toBe(false);
  });

  it('MEC-009-R2: debug quit pays nothing as well', () => {
    const deps = makeDeps();
    const session = createSession(deps);

    session.startRun(1, 'home', true);
    const eaten = steerToEat(session, 2);
    expect(eaten).toBe(2);
    expect(session.summary()).toBeNull();

    session.quit();
    const sum = session.summary()!;
    expect(sum.cause).toBe('quit');
    // MEC-009-R2 owner 2026-12-13 also excludes debug quit.
    expect(sum.marblesEarned).toBe(0);
    expect(sum.marblesTotal).toBe(sum.marblesEarned);
  });

  it('MEC-009-R2/R3: quit preserves marbles in one save write and across reload', () => {
    const raw = playerStore();
    const saveWrites: string[] = [];
    const spyStore: KeyValueStore = {
      get: (k) => raw.get(k),
      set: (k, v) => {
        if (k === SAVE_KEY) saveWrites.push(v);
        raw.set(k, v);
      },
    };

    const deps = makeDeps({ store: spyStore });
    const session = createSession(deps);

    session.startRun(1, 'home');
    const eaten = steerToEat(session, 2);
    expect(eaten).toBe(2);
    expect(session.summary()).toBeNull();

    saveWrites.length = 0;
    session.quit();

    expect(saveWrites.length).toBe(1);
    const persisted = JSON.parse(saveWrites[0]);
    expect(persisted.version).toBe(SAVE_VERSION);
    // MEC-009-R2 owner 2026-12-13: quit still persists, with no payout.
    expect(persisted.data.marbles).toBe(0);
    expect(persisted.data.marbleUnlocked).toBe(true);
    expect(Number.isInteger(persisted.data.marbles)).toBe(true);
    expect(persisted.data.marbles).toBeGreaterThanOrEqual(0);

    // Reload in a fresh session and verify persistence without quit payouts
    const session2 = createSession(makeDeps({ store: raw }));
    expect(session2.homeModel().marbles).toBe(0);
    expect(session2.homeModel().marbleUnlocked).toBe(true);

    session2.startRun(1, 'home');
    const eaten2 = steerToEat(session2, 1);
    expect(eaten2).toBe(1);
    expect(session2.summary()).toBeNull();
    session2.quit();

    const sum2 = session2.summary()!;
    expect(sum2.marblesEarned).toBe(0);
    expect(sum2.marblesTotal).toBe(0);
  });

  it('MEC-009-R5: v5 save migrates to v7 with marbleUnlocked per R5 and creates .v5.bak backup', () => {
    const balance = loadBalance();
    const rules = {
      skillIds: Object.keys(balance.skills),
      maxLevel: balance.level.maxLevel,
      carryMax: balance.checkpoints.carryMax,
      skins: balance.skins, economy: balance.economy,
    };

    expect(SAVE_VERSION).toBe(7);

    const cases = [
      { label: 'bestScore > 0, marbles 0', bestScore: 120, marbles: 0, expectedUnlocked: true },
      { label: 'bestScore 0, marbles > 0', bestScore: 0, marbles: 5, expectedUnlocked: true },
      { label: 'bestScore > 0, marbles > 0', bestScore: 50, marbles: 3, expectedUnlocked: true },
      { label: 'bestScore 0, marbles 0', bestScore: 0, marbles: 0, expectedUnlocked: false },
    ];

    for (const c of cases) {
      const store = memoryStore();
      const v5Payload = JSON.stringify({
        version: 5,
        data: {
          bestScore: c.bestScore,
          bestLevel: 1,
          fullClear: false,
          unlockedCheckpoints: [],
          carriedEnergy: 0,
          lastLoadout: [null, null],
          coins: 0,
          ownedSkins: ['mango'],
          equippedSkin: 'mango',
          marbles: c.marbles,
          pity: 0,
          settings: {},
        },
      });
      store.set(SAVE_KEY, v5Payload);

      const loaded = load(store, rules);
      expect(loaded.marbleUnlocked, c.label).toBe(c.expectedUnlocked);
      expect(loaded.marbles, c.label).toBe(c.marbles);

      // Backup key created with original v5 payload
      const backup = store.get(`${SAVE_KEY}.v5.bak`);
      expect(backup, `${c.label} backup`).toBe(v5Payload);

      // Saving writes v7 with the migrated marbleUnlocked value
      save(store, loaded);
      const migratedRaw = JSON.parse(store.get(SAVE_KEY)!);
      expect(migratedRaw.version, c.label).toBe(7);
      expect(migratedRaw.data.marbleUnlocked, c.label).toBe(c.expectedUnlocked);
    }
  });

  it('MEC-009-R5: save() and load() round-trip marbles and marbleUnlocked', () => {
    const balance = loadBalance();
    const rules = {
      skillIds: Object.keys(balance.skills),
      maxLevel: balance.level.maxLevel,
      carryMax: balance.checkpoints.carryMax,
      skins: balance.skins, economy: balance.economy,
    };
    const store = memoryStore();
    const initial = load(store, rules);
    initial.marbles = 42;
    initial.marbleUnlocked = true;
    save(store, initial);

    const reloaded = load(store, rules);
    expect(reloaded.marbles).toBe(42);
    expect(reloaded.marbleUnlocked).toBe(true);
  });
});
