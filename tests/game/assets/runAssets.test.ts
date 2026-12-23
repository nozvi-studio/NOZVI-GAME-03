// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createRunAssets } from '../../../src/game/assets/runAssets';

function setup() {
  const log: string[] = [];
  let loaded = (): void => undefined, broken = (_e: Error): void => undefined, timeUp = (): void => undefined;
  const run = createRunAssets({
    load: () => { log.push('load'); return new Promise<void>((done, fail) => { loaded = done; broken = fail; }); },
    cover: on => { log.push(on ? 'covered' : 'uncovered'); },
    waitMs: 4000, wait: ms => { log.push(`wait ${ms}`); return new Promise<void>(done => { timeUp = done; }); },
  });
  return { run, log, loaded: () => loaded(), broken: (e: Error) => broken(e), timeUp: () => timeUp() };
}
const isDone = async (p: Promise<void>): Promise<boolean> => { let done = false; void p.then(() => { done = true; }); for (let i = 0; i < 5; i++) await Promise.resolve(); return done; };

describe('ASSET-R8 ASSET-R9 run assets', () => {
  it('ASSET-R9 behind the loading screen or a menu the load is paced: nothing is covered', () => {
    const { run, log } = setup();
    run.background();
    expect(log).toEqual(['load']);
  });
  it('ASSET-R8 PLAY waits for the load at full speed, then paces again', async () => {
    const { run, log, loaded } = setup();
    const p = run.prepare();
    expect(log).toEqual(['covered', 'load', 'wait 4000']);
    expect(await isDone(p)).toBe(false);
    loaded(); await p;
    expect(log.at(-1)).toBe('uncovered');
  });
  it('ASSET-R8 an error reaches the caller, and the loader paces again', async () => {
    const { run, log, broken } = setup();
    const p = run.prepare();
    broken(new Error('boom'));
    await expect(p).rejects.toThrow('boom');
    expect(log.at(-1)).toBe('uncovered');
  });
  it('ASSET-R8 PLAY never waits past the limit', async () => {
    const { run, log, timeUp } = setup();
    const p = run.prepare();
    timeUp(); await p;
    expect(log.at(-1)).toBe('uncovered');
  });
});
