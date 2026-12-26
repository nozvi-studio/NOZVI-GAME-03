import { describe, expect, it } from 'vitest';
import { loadBalance } from '../../support/balance';
import { entryOf } from '../../support/skins';

describe('SKA section 7 balance.skinAnim', () => {
  it('SKA-R7 SKA-R10 SKA-R11 SKA-R13 ships the section 7 defaults', () => {
    expect(loadBalance().skinAnim).toEqual({
      fidget: { minIdleLoops: 2, maxIdleLoops: 4 },
      load: { lruExtra: 2, previewDebounceMs: 150 },
      fx: { maxBurst: 16, nonWebglCountScale: 0.5 },
      eatPop: { ms: 220 },
    });
  });
  it('SKA-R7 rejects a fidget range below one loop or with max under min', () => {
    expect(() => loadBalance(j => { j.skinAnim.fidget.minIdleLoops = 0; })).toThrow(/skinAnim\.fidget\.minIdleLoops must be a positive integer/);
    expect(() => loadBalance(j => { j.skinAnim.fidget.minIdleLoops = 5; })).toThrow(/skinAnim\.fidget\.maxIdleLoops must be >= minIdleLoops/);
  });
  it('SKA-R10 SKA-R11 SKA-R13 rejects bad load and fx values and a missing block', () => {
    expect(() => loadBalance(j => { j.skinAnim.load.lruExtra = -1; })).toThrow(/skinAnim\.load\.lruExtra/);
    expect(() => loadBalance(j => { j.skinAnim.load.previewDebounceMs = 1.5; })).toThrow(/skinAnim\.load\.previewDebounceMs/);
    expect(() => loadBalance(j => { j.skinAnim.fx.nonWebglCountScale = 1.5; })).toThrow(/skinAnim\.fx\.nonWebglCountScale/);
    expect(() => loadBalance(j => { delete j.skinAnim; })).toThrow(/skinAnim must be an object/);
  });
  it('SKA-R7 SKA-W1-R2 per-skin fidget clip durations are optional positive integers in the skin entry', () => {
    expect(loadBalance(j => { entryOf(j, 'capy').rig.clips.fidget1Ms = 1800; }).skins.list.find(s => s.id === 'capy')!.rigSpec!.clips.fidget1Ms).toBe(1800);
    expect(loadBalance().skins.list.find(s => s.id === 'capy')!.rigSpec!.clips.fidget1Ms).toBe(2200); // SKA-W1 capy's new rig fidget_1
    expect(() => loadBalance(j => { entryOf(j, 'capy').rig.clips.fidget2Ms = 0; })).toThrow(/skins\.list\[\d\]\.rig\.clips\.fidget2Ms must be a positive integer/);
  });
});
