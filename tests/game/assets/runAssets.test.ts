// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createRunAssets } from '../../../src/game/assets/runAssets';

function setup() {
  const log: string[] = [];
  let loaded = (): void => undefined, timeUp = (): void => undefined;
  const run = createRunAssets({
    loadBundle: () => { log.push('bundle'); return new Promise<void>(done => { loaded = done; }); },
    loadHeads: () => { log.push('heads'); return Promise.resolve(); },
    cover: on => { log.push(on ? 'covered' : 'uncovered'); },
    waitMs: 4000, wait: ms => { log.push(`wait ${ms}`); return new Promise<void>(done => { timeUp = done; }); },
  });
  return { run, log, loaded: () => loaded(), timeUp: () => timeUp() };
}
const isDone = async (p: Promise<void>): Promise<boolean> => { let done = false; void p.then(() => { done = true; }); for (let i = 0; i < 5; i++) await Promise.resolve(); return done; };

describe('ASSET-R8 ASSET-R9 run assets', () => {
  it('ASSET-R9 behind the loading screen or a menu the load is paced: nothing is covered', () => {
    const { run, log } = setup();
    run.background();
    expect(log).toEqual(['bundle']);
  });
  it('ASSET-R8 PLAY waits for the load at full speed, then paces again', async () => {
    const { run, log, loaded } = setup();
    const p = run.prepare();
    expect(log).toEqual(['covered', 'bundle', 'wait 4000']);
    expect(await isDone(p)).toBe(false);
    loaded(); await p;
    expect(log.slice(3)).toEqual(['heads', 'uncovered']); // MEC-011 the heads of a skin equipped since then
  });
  it('ASSET-R8 PLAY never waits past the limit', async () => {
    const { run, log, timeUp } = setup();
    const p = run.prepare();
    timeUp(); await p;
    expect(log.at(-1)).toBe('uncovered');
  });
});
