// @vitest-environment happy-dom
// TI-57 MEC-003-R22 the listeners the app installs, a real session and one shared store.
import { describe, expect, it } from 'vitest';
import { ERROR_STACK_MAX, loadLog, memoryStore, type KeyValueStore, type LogRecord } from '../../src/meta';
import { createSession, type Session } from '../../src/session';
import { installCrashLog } from '../../src/game/platform/crashLog';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const WALL_DEATH_MS = 1260;

function app(store: KeyValueStore = memoryStore(), maxEntries = b.log.maxEntries) {
  let session: Session | undefined;
  const target = new EventTarget();
  installCrashLog(target, { session: () => session, store: () => store, now: () => 5, maxEntries });
  const boot = (): Session => (session = createSession({ balance: { ...b, log: { ...b.log, maxEntries } }, store, newSeed: () => 7, today: () => 20_000, now: () => 9 }));
  const raise = (message: string, stack = 'at x'): void => {
    target.dispatchEvent(new ErrorEvent('error', { message, error: { stack } as Error }));
  };
  const reject = (reason: unknown): void => {
    target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason }));
  };
  return { store, boot, raise, reject };
}
type ErrorRecord = Extract<LogRecord, { type: 'error' }>;
const errors = (entries: readonly LogRecord[]): ErrorRecord[] => entries.filter((r): r is ErrorRecord => r.type === 'error');
const exported = (s: Session): ErrorRecord[] => errors((JSON.parse(s.exportLog()) as { entries: LogRecord[] }).entries);

describe('TI-57 crash records', () => {
  it('TI-57 an error during a run survives pause, quit, reload and a new session', () => {
    const a = app(), s = a.boot();
    s.startRun(1);
    a.raise('boom');
    s.pause();
    expect(errors(loadLog(a.store).entries)).toHaveLength(1);
    s.quit();
    s.reload();
    expect(errors(loadLog(a.store).entries)).toHaveLength(1);
    expect(exported(s)).toEqual([{ type: 'error', t: 9, runId: 1, message: 'boom', stack: 'at x' }]);
    const next = a.boot();
    next.startRun(1);
    next.quit();
    expect(exported(next)).toHaveLength(1);
  });

  it('TI-57 a rejection during a run survives death', () => {
    const a = app(), s = a.boot();
    s.startRun(1);
    a.reject(new Error('lost promise'));
    s.frame(WALL_DEATH_MS);
    expect(s.summary()?.cause).toBe('wall');
    expect(errors(loadLog(a.store).entries).map(e => e.message)).toEqual(['lost promise']);
  });

  it('TI-57 an error raised before the session exists survives the session', () => {
    const a = app();
    a.raise('early');
    const s = a.boot();
    s.startRun(1);
    s.quit();
    expect(exported(s).map(e => e.message)).toEqual(['early']);
    expect(errors(loadLog(a.store).entries)).toHaveLength(1);
  });

  it('TI-57 the session path keeps the field limits and maxEntries trimming', () => {
    const a = app(memoryStore(), 3), s = a.boot();
    s.startRun(1);
    for (let i = 0; i < 5; i++) a.raise(`${i}`.padEnd(400, '.'), 's'.repeat(ERROR_STACK_MAX + 10));
    s.quit();
    const log = loadLog(a.store), kept = errors(log.entries);
    expect(log.entries).toHaveLength(3);
    expect(kept.map(e => e.message[0])).toEqual(['3', '4']);
    expect(kept[0]!.message).toHaveLength(300);
    expect(kept[0]!.stack).toHaveLength(ERROR_STACK_MAX);
  });

  it('TI-57 the logger never throws and never re-enters itself on broken or full storage', () => {
    let broken = false, writes = 0;
    const mem = memoryStore();
    let a: ReturnType<typeof app>;
    const store: KeyValueStore = {
      get: k => { if (broken) throw new Error('blocked'); return mem.get(k); },
      set: (k, v) => { if (broken) { writes++; a.raise('while writing'); throw new Error('full'); } mem.set(k, v); },
    };
    a = app(store);
    broken = true;
    expect(() => a.raise('before boot')).not.toThrow();
    expect(() => a.reject(Object.create(null))).not.toThrow();
    broken = false;
    const s = a.boot();
    broken = true;
    writes = 0;
    a.raise('after boot');
    expect(writes).toBe(1);
    expect(exported(s).map(e => e.message)).toEqual(['after boot']);
  });
});
