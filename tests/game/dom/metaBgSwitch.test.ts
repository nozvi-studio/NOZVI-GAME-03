// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createMetaBgSwitch } from '../../../src/game/dom/metaBgSwitch';

function setup(opts: { readyInsideStart?: boolean; supported?: boolean } = {}) {
  const calls: string[] = [];
  let ready = false;
  const sw = createMetaBgSwitch({
    supported: () => opts.supported ?? true, ready: () => ready,
    start: () => { calls.push('start'); if (opts.readyInsideStart) { ready = true; sw.settled(); } },
    wake: () => { calls.push('wake'); }, sleep: () => { calls.push('sleep'); },
  });
  return { sw, calls, becomeReady: () => { ready = true; sw.settled(); } };
}

describe('ASSET-R7 META-BG-R2 live background switch', () => {
  it('ASSET-R7 a scene that is ready inside start() shows at once', () => {
    const { sw } = setup({ readyInsideStart: true });
    expect(sw.set(true)).toBe(true);
    expect(sw.starting).toBe(false);
  });
  it('META-BG-R2 a scene that needs time stays static until it is ready', () => {
    const { sw, becomeReady, calls } = setup();
    expect(sw.set(true)).toBe(false);
    expect(sw.starting).toBe(true);
    expect(sw.set(true)).toBe(false);
    becomeReady();
    expect(sw.starting).toBe(false);
    expect(sw.set(true)).toBe(true);
    expect(calls.filter(c => c === 'start')).toHaveLength(1);
  });
  it('META-BG-R2 off puts it to sleep; before the first start there is nothing to do', () => {
    const { sw, calls } = setup({ readyInsideStart: true });
    expect(sw.set(false)).toBe(false);
    expect(calls).toEqual([]);
    sw.set(true); sw.set(false);
    expect(calls).toEqual(['start', 'wake', 'sleep']);
  });
  it('SKA-R10 without WebGL the scene never starts', () => {
    const { sw, calls } = setup({ supported: false });
    expect(sw.set(true)).toBe(false);
    expect(calls).toEqual([]);
  });
});
