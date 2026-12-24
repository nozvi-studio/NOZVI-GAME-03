// Pure session: wires save, sim and run log (P1-D1). Imports only the core and meta public entries.
import { createSim, unlockedSkills, slotCount, unlockTable, rngFrom, seedRng } from '../core/index';
import type { Balance, CauseKey, Loadout, Sim, SimEvent, SimSnapshot, SkillId, TileKind } from '../core/index';
import {
  load, save as writeSave, validSettings, applyLevelReached, applyRunWon, carryEnergy, nextMilestone, sanitizeLoadout,
  loadLog, nextRun, appendRecord, appendError, flushLog, buySkin as buy, equipSkin as equip, skinPrice, skinRarity,
  rollShot, oddsTable, rarityOdds, forcedShot, simulateOdds, DEFAULT_SKIN, defaultSettings,
} from '../meta/index';
import type { KeyValueStore, LogRecord, RunLog, SaveDataV2, Settings, SkinRarity, SkinState, MarbleState, OddsRow, ShotResult, ShotForce, OddsReport } from '../meta/index';

export interface SessionDeps { balance: Balance; store: KeyValueStore; newSeed(): number; now(): number }
export interface HomeModel {
  marbleUnlocked: boolean; marbles: number;
  checkpoints: number[]; defaultStart: number; carriedEnergy: number;
  nextMilestone: { reach: number; requiresClear: boolean } | null; showLoadout: boolean;
}
export interface SkinsModel { coins: number; equipped: string; skins: { id: string; rarity: SkinRarity; price: number; owned: boolean }[] }
export interface MarbleModel { marbleUnlocked: boolean; marbles: number; coins: number; equipped: string; odds: OddsRow[]; rarityOdds: { common: number; rare: number }; pityLimit: number }
export type SessionShot = ShotResult & { seed: number };
export interface LoadoutModel { unlocked: SkillId[]; slotCount: 1 | 2; selection: Loadout }
export interface RunSummary {
  won: boolean; cause: CauseKey | 'clear' | 'quit'; level: number; startLevel: number;
  levelsCleared: number; score: number; bestScore: number; newBest: boolean; carriedEnergy: number;
  context?: TileKind;
  /** Mangos eaten this run, the biome reached, checkpoint starts unlocked during this run (ascending), and whether no best score was stored yet. */
  eaten: number; biome: number; newCheckpoints: number[]; firstRun: boolean;
  marblesEarned: number; marblesTotal: number; // MEC-009-R4
}
export interface Session {
  homeModel(): HomeModel;
  loadoutModel(): LoadoutModel;
  confirmLoadout(l: Loadout): void;
  /** MEC-011 skins: catalogue with ownership, buy, equip; every change is saved at once (R13). */
  skinsModel(): SkinsModel;
  buySkin(id: string): { ok: boolean; reason?: 'owned' | 'coins' | 'unknown' };
  equipSkin(id: string): boolean;
  /** DBG-R3 re-reads the save from the store after something outside the session rewrote it. */
  reload(): void;
  marbleModel(): MarbleModel;
  /** MM-R13 saves before returning; seed drove the roll and supplies the S3 physics seed. */
  shoot(): SessionShot;
  /** MEC-010-R13 adds balance.marbleMachine.debugMarbles; the caller checks `?debug=1`. */
  debugAddMarbles(): void;
  /** MM-R54 debug only: the next shoot() uses this force once, then it clears (null clears it now). */
  debugForceNext(force: ShotForce | null): void;
  /** MM-R54 debug only: n simulated rolls on a copy of the save with its own seeded RNG; saves nothing. */
  debugOdds(n: number): OddsReport;
  /** MM-R54 debug only: owned = default skin only, equipped = default; saves. */
  debugResetSkins(): void;
  /** MM-R54 debug only: pity back to 0; saves. */
  debugClearPity(): void;
  startRun(startLevel: number, entry?: 'home' | 'results', debug?: boolean): void;
  lastStartLevel(): number | null;
  frame(ms: number): SimEvent[];
  /** MEC-003-R19 counts accepted turns; D3-R25 returns whether the sim queued it. */
  turn(dx: -1 | 0 | 1, dy: -1 | 0 | 1): boolean;
  useSkill(slot: 0 | 1): void;
  /** MEC-003-R21 debug only: level-up into `level` (> current); marks the run debug. Returns false when refused. */
  debugSkipTo(level: number): boolean;
  snapshot(): Readonly<SimSnapshot>;
  pause(): void; hidden(): void; quit(): void;
  summary(): RunSummary | null;
  save(): Readonly<SaveDataV2>;
  setSound(on: boolean): void;
  /** P3b3-R4 merge, validate field by field and persist immediately. */
  updateSettings(patch: Partial<Settings>): void;
  exportLog(): string;
  /** TI-57 MEC-003-R22 appends a crash record to this session's log and flushes it; false when the write failed. */
  recordError(message: string, stack: string): boolean;
}

interface RunState {
  sim: Sim; runId: number; startLevel: number; startEnergy: number; loadout: Loadout;
  over: boolean; summary: RunSummary | null; turns: number;
  /** MEC-003-R21 debug start: no checkpoint or best-level progress is written during this run. */
  debug: boolean;
  /** Checkpoint starts unlocked during this run. */
  newCps: number[];
}

type RecordBody = LogRecord extends infer R ? R extends LogRecord ? Omit<R, 't' | 'runId'> : never : never;

const handlers = new WeakMap<Session, (events: SimEvent[]) => void>();

/** The frame() event handler (P1 design section 8). Tests only; not re-exported from index.ts. */
export function processEvents(session: Session, events: SimEvent[]): void {
  const h = handlers.get(session);
  if (!h) throw new Error('processEvents: not a session');
  h(events);
}

// P1-D1 session flow: MEC-008-R1..R7, MEC-007-R1..R13, MEC-003-R19/R20.
export function createSession(deps: SessionDeps): Session {
  const b = deps.balance;
  const rules = { skillIds: b.loadout.order, maxLevel: b.level.maxLevel, carryMax: b.checkpoints.carryMax, skins: b.skins };
  let data: SaveDataV2 = load(deps.store, rules);
  let log: RunLog = loadLog(deps.store);
  let run: RunState | null = null;
  let lastStart: number | null = null;
  let lastDebug = false;
  let forceNext: ShotForce | null = null;
  // AUD-R12 remember each channel's last non-zero volume for M-key unmute in this session.
  let lastMusic = data.settings.musicVolume || defaultSettings().musicVolume;
  let lastSfx = data.settings.sfxVolume || defaultSettings().sfxVolume;

  const skinState = (): SkinState => ({ coins: data.coins, ownedSkins: data.ownedSkins, equippedSkin: data.equippedSkin });
  const marbleState = (): MarbleState => ({ ...skinState(), marbles: data.marbles, pity: data.pity });
  const persist = (d: SaveDataV2) => { data = d; writeSave(deps.store, data); };
  const record = (rec: RecordBody) => {
    if (!run) return;
    log = appendRecord(log, { ...rec, t: deps.now(), runId: run.runId } as LogRecord, b.log.maxEntries);
  };
  const bestLevel = () => Math.max(1, data.bestLevel);
  const currentLoadout = (): Loadout => sanitizeLoadout(data.lastLoadout, bestLevel(), unlockTable(b));

  const reached = (level: number) => {
    if (run?.debug) return; // MEC-003-R21 debug runs never unlock progress
    const r = applyLevelReached(data, level, b);
    if (r.data.bestLevel !== data.bestLevel || r.newCheckpoints.length > 0) persist(r.data);
    if (run) run.newCps.push(...r.newCheckpoints);
    for (const cp of r.newCheckpoints) record({ type: 'checkpoint_unlocked', level: cp, reachedLevel: level });
  };

  // MEC-008-R6 / MEC-003-R19/R20 run end: carry, best score, run_end record, save and flush.
  const endRun = (cause: CauseKey | 'clear' | 'quit', context?: TileKind) => {
    if (!run || run.over) return;
    const snap = run.sim.snapshot();
    const won = cause === 'clear';
    const endData = won && !run.debug ? applyRunWon(data, b).data : data;
    const carried = carryEnergy(snap.energy, b);
    const newBest = snap.score > data.bestScore;
    const firstRun = data.bestScore === 0;
    // MEC-009-R1/R2: death and clear pay; quit (including startRun abandonment) pays nothing.
    const marblesEarned = cause === 'quit' ? 0 : snap.eatenInRun * b.marbleMachine.marblesPerMango;
    // MEC-009-R3 payout and run-end progression share one save write.
    persist({ ...endData, carriedEnergy: carried, bestScore: Math.max(data.bestScore, snap.score),
      marbles: data.marbles + marblesEarned, marbleUnlocked: true }); // MEC-009-R5
    record({ type: 'run_end', level: snap.level, score: snap.score, cause, durationMs: snap.timeMs,
      startLevel: snap.startLevel, levelsCleared: snap.levelsCleared, won, turns: run.turns, marbles: marblesEarned, // MEC-009-R4
      ...(context === undefined ? {} : { context }) });
    flushLog(deps.store, log);
    run.over = true;
    run.summary = { won, cause, level: snap.level, startLevel: snap.startLevel, levelsCleared: snap.levelsCleared,
      score: snap.score, bestScore: data.bestScore, newBest, carriedEnergy: carried,
      marblesEarned, marblesTotal: data.marbles, // persist() above reassigned data: this is the post-payout total
      eaten: snap.eatenInRun, biome: snap.biome, newCheckpoints: [...run.newCps].sort((x, y) => x - y), firstRun,
      ...(context === undefined ? {} : { context }) };
  };

  const handle = (events: SimEvent[]) => {
    for (const e of events) {
      if (!run || run.over) return;
      switch (e.type) {
        case 'levelUp': // MEC-008-R1/R3 and MEC-003-R19 level_up
          reached(e.level);
          record({ type: 'level_up', level: e.level, levelTimeMs: e.clearedLevelTimeMs });
          break;
        case 'skillUsed':
          record({ type: 'skill_used', skill: e.skill, level: e.level, energyBefore: e.energyBefore });
          break;
        case 'runWon': endRun('clear'); break;
        case 'died': endRun(e.cause, e.context); break;
        default: break;
      }
    }
  };

  // MEC-008-R7 provisional carry plus log flush; no-op without an active run.
  const provisional = () => {
    if (!run || run.over) return;
    persist({ ...data, carriedEnergy: carryEnergy(run.sim.snapshot().energy, b) });
    flushLog(deps.store, log);
  };

  const session: Session = {
    homeModel() {
      const checkpoints = [...data.unlockedCheckpoints];
      return {
        checkpoints,
        defaultStart: checkpoints.length > 0 ? Math.max(...checkpoints) : 1, // MEC-008-R4
        carriedEnergy: data.carriedEnergy,
        marbleUnlocked: data.marbleUnlocked, marbles: data.marbles, // MEC-009-R5
        nextMilestone: nextMilestone(data, b),
        showLoadout: unlockedSkills(b, bestLevel()).length > 0, // MEC-007-R1
      };
    },
    loadoutModel() { // MEC-007-R3
      return { unlocked: unlockedSkills(b, bestLevel()), slotCount: slotCount(b, bestLevel()), selection: currentLoadout() };
    },
    skinsModel() { // MEC-011-R5
      return { coins: data.coins, equipped: data.equippedSkin,
        skins: b.skins.list.map(({ id }) => ({ id, rarity: skinRarity(b.skins, id), price: skinPrice(b.skins, id), owned: data.ownedSkins.includes(id) })) };
    },
    buySkin(id) { // MEC-011-R6, R13
      const r = buy(skinState(), id, b.skins);
      if (!r.ok) return { ok: false, reason: r.reason };
      persist({ ...data, ...r.state }); return { ok: true };
    },
    equipSkin(id) { // MEC-011-R7, R13
      const r = equip(skinState(), id);
      if (r.ok && r.state.equippedSkin !== data.equippedSkin) persist({ ...data, ...r.state });
      return r.ok;
    },
    reload() { // DBG-R3
      data = load(deps.store, rules);
      if (data.settings.musicVolume > 0) lastMusic = data.settings.musicVolume;
      if (data.settings.sfxVolume > 0) lastSfx = data.settings.sfxVolume;
    },
    marbleModel: () => ({ marbleUnlocked: data.marbleUnlocked, marbles: data.marbles, coins: data.coins, equipped: data.equippedSkin, odds: oddsTable(b.marbleMachine),
      rarityOdds: rarityOdds(b.marbleMachine), pityLimit: b.marbleMachine.pityLimit }),
    shoot() { // MEC-010-R13 / MM-R13 the result is saved before the caller animates it
      const seed = deps.newSeed();
      const rng = rngFrom(seedRng(seed));
      const force = forceNext; // MM-R54 a debug force applies to one paid shot only
      const r = force ? forcedShot(marbleState(), b.marbleMachine, b.skins, force, rng) : rollShot(marbleState(), b.marbleMachine, b.skins, rng);
      if (r.ok) forceNext = null;
      if (r.ok) persist({ ...data, coins: r.state.coins, ownedSkins: r.state.ownedSkins, marbles: r.state.marbles, pity: r.state.pity });
      return { ...r, seed };
    },
    debugAddMarbles() { persist({ ...data, marbles: data.marbles + b.marbleMachine.debugMarbles }); }, // MEC-010-R13
    debugForceNext(force) { forceNext = force; }, // MM-R54
    debugOdds: n => simulateOdds(marbleState(), b.marbleMachine, b.skins, n, rngFrom(seedRng(deps.newSeed()))), // MM-R54 no persist
    debugResetSkins() { persist({ ...data, ownedSkins: [DEFAULT_SKIN], equippedSkin: DEFAULT_SKIN }); }, // MM-R54
    debugClearPity() { persist({ ...data, pity: 0 }); }, // MM-R54
    confirmLoadout(l) { persist({ ...data, lastLoadout: [l[0], l[1]] }); }, // MEC-007-R9
    startRun(startLevel, entry = 'home', debug = false) { // MEC-008-R5, MEC-007-R10, MEC-003-R21 debug start
      const dbg = debug || (entry === 'results' && lastDebug && startLevel === lastStart);
      if (dbg) {
        if (!Number.isInteger(startLevel) || startLevel < 1 || startLevel > b.level.maxLevel)
          throw new RangeError('startRun: debug level ' + startLevel + ' is out of range');
      } else if (startLevel !== 1 && !data.unlockedCheckpoints.includes(startLevel))
        throw new RangeError('startRun: level ' + startLevel + ' is not an unlocked start');
      if (run && !run.over) endRun('quit'); // P3b2-R2 an abandoned active run ends like a quit: run_end, R6 carry, flush
      const best = bestLevel();
      const loadout = currentLoadout();
      const startEnergy = data.carriedEnergy;
      persist({ ...data, carriedEnergy: 0 });
      const sim = createSim(b, deps.newSeed(), { startLevel, startEnergy, loadout, bestLevel: best });
      const n = nextRun(log); log = n.log;
      run = { sim, runId: n.runId, startLevel, startEnergy, loadout, over: false, summary: null, turns: 0, debug: dbg, newCps: [] };
      lastStart = startLevel; lastDebug = dbg;
      reached(startLevel);
      record({ type: 'run_start', startLevel, startEnergy, loadout: [loadout[0], loadout[1]], entry, ...(dbg ? { debug: true } : {}) });
    },
    lastStartLevel: () => lastStart,
    frame(ms) {
      if (!run || run.over) return [];
      run.sim.advance(ms);
      const events = run.sim.drainEvents();
      handle(events);
      return events;
    },
    turn(dx, dy) { // MEC-003-R19 turns, D3-R25 accepted flag
      if (!run || run.over || !run.sim.turn(dx, dy)) return false;
      run.turns++; return true;
    },
    useSkill(slot) { if (run && !run.over) run.sim.useSkill(slot); }, // MEC-007-R14
    debugSkipTo(level) { // MEC-003-R21 converts a normal run to debug on first use; stats and progress stay clean
      const from = run && !run.over ? run.sim.snapshot().level : 0;
      if (!run || run.over || !run.sim.debugSkipTo(level)) return false;
      if (!run.debug) { run.debug = true; lastDebug = true; }
      record({ type: 'debug_skip', from, to: level });
      return true;
    },
    snapshot() {
      if (!run) throw new Error('snapshot: no run');
      return run.sim.snapshot();
    },
    pause: provisional,
    hidden: provisional,
    quit() { endRun('quit'); }, // MEC-003-R20
    summary: () => run?.summary ?? null,
    save: () => data,
    updateSettings(patch) {
      const settings = validSettings({ ...data.settings, ...patch });
      if (settings.musicVolume > 0) lastMusic = settings.musicVolume;
      if (settings.sfxVolume > 0) lastSfx = settings.sfxVolume;
      persist({ ...data, settings });
    },
    // AUD-R12 compatibility for the M-key caller; sliders use updateSettings directly.
    setSound(on) { session.updateSettings({ musicVolume: on ? lastMusic : 0, sfxVolume: on ? lastSfx : 0 }); },
    exportLog: () => JSON.stringify(log),
    recordError(message, stack) { // TI-57 the session owns the log: a write beside it would be overwritten by the next flush
      log = appendError(log, message, stack, deps.now(), b.log.maxEntries);
      return flushLog(deps.store, log);
    },
  };
  handlers.set(session, handle);
  return session;
}
