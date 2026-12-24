// MEC-003-R22 crash capture: any uncaught error or rejection lands in the run log (exported from Home in debug).
import { recordError, type KeyValueStore } from '../../meta';

export interface CrashLogDeps {
  /** Undefined until Boot has created it. */
  session(): { recordError(message: string, stack: string): unknown } | undefined;
  store(): KeyValueStore;
  now(): number;
  maxEntries: number;
}

export function installCrashLog(target: Pick<EventTarget, 'addEventListener'>, deps: CrashLogDeps): void {
  let writing = false;
  // TI-57 once there is a session it owns the log; the logger never throws and never re-enters itself.
  const logError = (read: () => readonly [message: string, stack: string]): void => {
    if (writing) return;
    writing = true;
    try {
      const [message, stack] = read();
      const session = deps.session();
      if (session) session.recordError(message, stack);
      else recordError(deps.store(), message, stack, deps.now(), deps.maxEntries);
    } catch { /* A failing logger must not raise the next error. */ } finally { writing = false; }
  };
  target.addEventListener('error', event => logError(() => {
    const e = event as ErrorEvent;
    return [String(e.message), String((e.error as Error | undefined)?.stack ?? `${e.filename}:${e.lineno}:${e.colno}`)];
  }));
  target.addEventListener('unhandledrejection', event => logError(() => {
    const r = (event as PromiseRejectionEvent).reason as Error | undefined;
    return [String(r?.message ?? r), String(r?.stack ?? '')];
  }));
}
