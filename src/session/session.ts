// Pure session: wires save, sim and run log (P1-D1). Imports only the core and meta public entries.
import { createSim, unlockedSkills, slotCount, unlockTable } from '../core/index';
import type { Balance, CauseKey, Loadout, Sim, SimEvent, SimSnapshot, TileKind } from '../core/index';
import {
  load, save as writeSave, validSettings, applyLevelReached, applyRunWon, carryEnergy, nextMilestone, sanitizeLoadout,
  loadLog, nextRun, appendRecord, appendError, flushLog, equipSkin as equip,
  defaultSettings, firstRunOpen, nextStep, payRun, repairDays, settleRun, skippedStep,
} from '../meta/index';
import type { KeyValueStore, LogRecord, RunLog, SaveDataV2, Settings, SkinState } from '../meta/index';
import { createEconomy, economyStateOf } from './economy';
import type { EconomyCommands, SessionShot, ShotSource } from './economy';
import { giftModel, marbleModel, skinsModel } from './models';
import type { GiftModel, HomeModel, LoadoutModel, MarbleModel, OnboardingModel, RunSummary, SkinsModel } from './models';
import { endFirstRun } from './onboarding';
import { saveRulesOf } from './saveRules';

export interface SessionDeps {
  balance: Balance; store: KeyValueStore; newSeed(): number; now(): number;
  /** ECO-R19 day number of the phone's calendar. */
  today(): number;
  /** DBG-R3 optional; production passes none. */
  shots?: ShotSource;
}

export interface Session {
  homeModel(): HomeModel;
  loadoutModel(): LoadoutModel;
  confirmLoadout(l: Loadout): void;
  /** MEC-011 skins: catalogue with ownership, buy, equip; every change is saved at once (R13). */
  skinsModel(): SkinsModel;
  /** ECO-R11 a Common, whole. */
  buySkin: EconomyCommands['buyCommon'];
  /** ECO-R12 today's pack of shards for a locked Rare or Epic; ECO-R13 the same for "?" shards. */
  buyPack: EconomyCommands['buyPack'];
  exchange: EconomyCommands['exchange'];
  /** ECO-R9 */
  equipSkin(id: string): boolean;
  /** DBG-R3 re-reads the save from the store after something outside the session rewrote it. */
  reload(): void;
  marbleModel(): MarbleModel;
  giftModel(): GiftModel;
  /** ECO-R20 the date may have changed: a screen opens, or the app is in front again. */
  refreshDays(): number;
  /** The money commands; `shoot` and `openGiftEgg` below are the same ones. */
  readonly economy: EconomyCommands;
  /** MM-R13 saves before returning. */
  shoot(): SessionShot;
  /** ECO-R17 opens one waiting egg of the daily gift; saved before it returns. */
  openGiftEgg: EconomyCommands['openGiftEgg'];
  /** MEC-003-R21 `unranked` may start on a locked level and writes no checkpoint, best level or clear; a retry of it stays unranked. */
  startRun(startLevel: number, entry?: 'home' | 'results', unranked?: boolean): void;
  lastStartLevel(): number | null;
  frame(ms: number): SimEvent[];
  /** MEC-003-R19 counts accepted turns; D3-R25 returns whether the sim queued it. */
  turn(dx: -1 | 0 | 1, dy: -1 | 0 | 1): boolean;
  useSkill(slot: 0 | 1): void;
  /** MEC-003-R21 level-up into `level` (> current) and make the run unranked; false when refused. */
  skipTo(level: number): boolean;
  snapshot(): Readonly<SimSnapshot>;
  pause(): void; hidden(): void; quit(): void;
  summary(): RunSummary | null;
  /** ONB-R3, R4; every change is saved at once. */
  onboarding(): OnboardingModel; advanceOnboarding(): void; skipOnboarding(): void;
  save(): Readonly<SaveDataV2>;
  setSound(on: boolean): void;
  /** P3b3-R4 merge, validate field by field and persist immediately. */
  updateSettings(patch: Partial<Settings>): void;
  exportLog(): string;
  /** TI-57 MEC-003-R22 appends a crash record to this session's log and flushes it; false when the write failed. */
  recordError(message: string, stack: string): boolean;
}

interface RunState {
  /** ONB-R4 */ first: boolean;
  sim: Sim; runId: number; startLevel: number; startEnergy: number; loadout: Loadout;
  over: boolean; summary: RunSummary | null; turns: number;
  /** MEC-003-R21 no checkpoint or best-level progress is written during this run. */
  unranked: boolean;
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
  const rules = saveRulesOf(b);
  let data: SaveDataV2 = load(deps.store, rules);
  let log: RunLog = loadLog(deps.store);
  let run: RunState | null = null;
  let lastStart: number | null = null;
  let lastUnranked = false;
  // AUD-R12 remember each channel's last non-zero volume for M-key unmute in this session.
  let lastMusic = data.settings.musicVolume || defaultSettings().musicVolume;
  let lastSfx = data.settings.sfxVolume || defaultSettings().sfxVolume;

  const skinState = (): SkinState => ({ coins: data.coins, ownedSkins: data.ownedSkins, equippedSkin: data.equippedSkin });

  const persist = (d: SaveDataV2) => { data = d; writeSave(deps.store, data); };
  const record = (rec: RecordBody) => {
    if (!run) return;
    log = appendRecord(log, { ...rec, t: deps.now(), runId: run.runId } as LogRecord, b.log.maxEntries);
  };
  const bestLevel = () => Math.max(1, data.bestLevel);
  const currentLoadout = (): Loadout => sanitizeLoadout(data.lastLoadout, bestLevel(), unlockTable(b));

  const reached = (level: number) => {
    if (run?.unranked) return; // MEC-003-R21 unranked runs never unlock progress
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
    const endData = won && !run.unranked ? applyRunWon(data, b).data : data;
    const carried = carryEnergy(snap.energy, b);
    const newBest = snap.score > data.bestScore;
    const firstRun = run.first && cause !== 'quit'; // ONB-R14 a run that was broken off is played again
    // MEC-009-R1/R2, ECO-R1, R14: death and clear pay; quit (including startRun abandonment) pays nothing and brings no gift.
    const before = economyStateOf(data);
    const { state, marblesEarned, gift } = cause === 'quit' ? { state: before, marblesEarned: 0, gift: null }
      : firstRun ? { ...payRun(before, snap.eatenInRun, deps.today(), b.economy), gift: null } // ONB-R15
      : settleRun(before, snap.eatenInRun, deps.today(), b.economy);
    // MEC-009-R3 payout, gift and run-end progression share one save write.
    const paid: SaveDataV2 = { ...endData, ...state, carriedEnergy: carried, bestScore: Math.max(data.bestScore, snap.score),
      marbleUnlocked: data.marbleUnlocked || !run.first }; // MEC-009-R5
    persist(firstRun ? endFirstRun(paid, b) : paid);
    record({ type: 'run_end', level: snap.level, score: snap.score, cause, durationMs: snap.timeMs,
      startLevel: snap.startLevel, levelsCleared: snap.levelsCleared, won, turns: run.turns, marbles: marblesEarned, // MEC-009-R4
      ...(gift ? { gift } : {}),
      ...(context === undefined ? {} : { context }) });
    flushLog(deps.store, log);
    run.over = true;
    run.summary = { won, cause, level: snap.level, startLevel: snap.startLevel, levelsCleared: snap.levelsCleared,
      score: snap.score, bestScore: data.bestScore, newBest, carriedEnergy: data.carriedEnergy,
      marblesEarned, marblesTotal: data.marbles, gift, giftEggs: data.giftEggs, // persist() above reassigned data: after the payout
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
          if (!data.skillCast) persist({ ...data, skillCast: true }); // ONB-R23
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

  const economy = createEconomy({
    read: () => data, write: persist, newSeed: () => deps.newSeed(), balance: b, today: () => deps.today(), shots: deps.shots,
  });
  const session: Session = {
    homeModel() {
      const checkpoints = [...data.unlockedCheckpoints];
      return {
        checkpoints,
        defaultStart: checkpoints.length > 0 ? Math.max(...checkpoints) : 1, // MEC-008-R4
        carriedEnergy: data.carriedEnergy,
        marbleUnlocked: data.marbleUnlocked, marbles: data.marbles, // MEC-009-R5
        nextMilestone: nextMilestone(data, b),
        showLoadout: !firstRunOpen(data.onboarding), // MEC-007-R1, ONB-R22
      };
    },
    loadoutModel() { // MEC-007-R3
      if (firstRunOpen(data.onboarding)) return { unlocked: [], slotCount: 1, selection: [null, null] }; // ONB-R9
      const untouched = data.onboarding === 'skill' && data.lastLoadout.every(id => id === null); // ONB-R17 the first EQUIP is the player's
      return { unlocked: unlockedSkills(b, bestLevel()), slotCount: slotCount(b, bestLevel()), selection: untouched ? [null, null] : currentLoadout() };
    },
    skinsModel() { // MEC-011-R5
      const today = deps.today();
      return skinsModel(repairDays(economyStateOf(data), today), today, b);
    },
    buySkin: id => economy.buyCommon(id), // MEC-011-R6, R13
    buyPack: id => economy.buyPack(id),
    exchange: id => economy.exchange(id),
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
    marbleModel: () => marbleModel(data, b),
    shoot: () => economy.shoot(), // MEC-010-R13 / MM-R13 the result is saved before the caller animates it
    openGiftEgg: () => economy.openGiftEgg(),
    giftModel() {
      const today = deps.today();
      return giftModel(repairDays(economyStateOf(data), today), today, b);
    },
    refreshDays: () => economy.refreshDays(),
    economy,
    confirmLoadout(l) { persist({ ...data, lastLoadout: [l[0], l[1]] }); }, // MEC-007-R9
    startRun(startLevel, entry = 'home', unranked = false) { // MEC-008-R5, MEC-007-R10, MEC-003-R21
      const free = unranked || (entry === 'results' && lastUnranked && startLevel === lastStart);
      if (free) {
        if (!Number.isInteger(startLevel) || startLevel < 1 || startLevel > b.level.maxLevel)
          throw new RangeError('startRun: level ' + startLevel + ' is out of range');
      } else if (startLevel !== 1 && !data.unlockedCheckpoints.includes(startLevel))
        throw new RangeError('startRun: level ' + startLevel + ' is not an unlocked start');
      if (run && !run.over) endRun('quit'); // P3b2-R2 an abandoned active run ends like a quit: run_end, R6 carry, flush
      const best = bestLevel();
      const first = !free && firstRunOpen(data.onboarding); // ONB-R4, R27 a debug run is none
      const loadout: Loadout = first ? [null, null] : currentLoadout();
      const startEnergy = first ? 0 : data.carriedEnergy;
      persist({ ...data, carriedEnergy: 0 });
      const sim = createSim(b, deps.newSeed(), { startLevel, startEnergy, loadout, bestLevel: best, skillsOff: first });
      const n = nextRun(log); log = n.log;
      run = { first, sim, runId: n.runId, startLevel, startEnergy, loadout, over: false, summary: null, turns: 0, unranked: free, newCps: [] };
      lastStart = startLevel; lastUnranked = free;
      reached(startLevel);
      record({ type: 'run_start', startLevel, startEnergy, loadout: [loadout[0], loadout[1]], entry, ...(free ? { debug: true } : {}) }); // the log keeps its field name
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
    skipTo(level) { // MEC-003-R21 the first skip makes a normal run unranked; stats and progress stay clean
      const from = run && !run.over ? run.sim.snapshot().level : 0;
      if (!run || run.over || !run.sim.skipTo(level)) return false;
      if (!run.unranked) { run.unranked = true; lastUnranked = true; }
      record({ type: 'debug_skip', from, to: level });
      return true;
    },
    snapshot() {
      if (!run) throw new Error('snapshot: no run');
      return run.sim.snapshot();
    },
    onboarding: () => ({ step: data.onboarding, firstRun: firstRunOpen(data.onboarding), skillCast: data.skillCast }),
    advanceOnboarding() { persist({ ...data, onboarding: nextStep(data.onboarding) }); },
    skipOnboarding() { persist({ ...data, onboarding: skippedStep(data.onboarding) }); },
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
