import { afterEach, describe, expect, it } from 'vitest';
import { RENDER_SCALE, setRenderScale } from '../../src/game/layout';
import { applyRenderScale, renderScale } from '../../src/game/renderScale';
import { loadBalance } from '../support/balance';

const emitter = () => {
  const on = new Map<string, ((...a: unknown[]) => void)[]>();
  return { on: (k: string, f: (...a: unknown[]) => void) => { on.set(k, [...(on.get(k) ?? []), f]); }, emit: (k: string, ...a: unknown[]) => { for (const f of on.get(k) ?? []) f(...a); } };
};
const camera = () => ({ origin: [0.5, 0.5], zoom: 1, setOrigin(x: number, y: number) { this.origin = [x, y]; return this; }, setZoom(z: number) { this.zoom = z; return this; } });
const sceneOf = (key: string) => ({ sys: { settings: { key }, events: emitter() }, cameras: { main: camera() as ReturnType<typeof camera> | null } });
const text = () => ({ type: 'Text', resolution: 1, setResolution(r: number) { this.resolution = r; return this; } });

afterEach(() => setRenderScale(1));

describe('D3-R7b render scale', () => {
  it('fills the device pixels of the canvas column, up to the cap', () => {
    expect(renderScale(360, 3, 2)).toBe(2);          // Redmi 12: 1080 device px
    expect(renderScale(360, 2, 2)).toBeCloseTo(720 / 540);
    expect(renderScale(412, 3.5, 2)).toBe(2);        // above the cap
    expect(renderScale(360, 3, 1.5)).toBe(1.5);      // a lower cap
  });
  it('never goes below the 540 px canvas and survives missing numbers', () => {
    expect(renderScale(320, 1, 2)).toBe(1);
    for (const bad of [0, -1, NaN, Infinity]) { expect(renderScale(bad, 3, 2)).toBe(1); expect(renderScale(360, bad, 2)).toBe(1); }
  });
  it('gives a whole number of canvas px', () => {
    for (const w of [361, 393, 411.4]) expect(Number.isInteger(+(renderScale(w, 2.625, 2) * 540).toFixed(6))).toBe(true);
  });
  it('the shipped cap is in the balance file', () => {
    expect(loadBalance().ui.renderScaleMax).toBeGreaterThanOrEqual(1);
  });
  it('zooms the camera of every scene from the top left, again at each start; a skipped scene keeps its own', () => {
    setRenderScale(2);
    const run = sceneOf('Game'), meta = sceneOf('MetaBg'), late = sceneOf('Hud');
    late.cameras.main = null; // not started yet
    applyRenderScale([run, meta, late] as never, ['MetaBg']);
    expect(run.cameras.main).toMatchObject({ zoom: 2, origin: [0, 0] });
    expect(meta.cameras.main).toMatchObject({ zoom: 1, origin: [0.5, 0.5] });
    late.cameras.main = camera(); late.sys.events.emit('start');
    expect(late.cameras.main).toMatchObject({ zoom: 2, origin: [0, 0] });
    run.cameras.main = camera(); run.sys.events.emit('start');
    expect(run.cameras.main).toMatchObject({ zoom: 2 });
  });
  it('draws every new text at the render scale', () => {
    setRenderScale(1.5);
    const run = sceneOf('Game'), t = text();
    applyRenderScale([run] as never, []);
    run.sys.events.emit('addedtoscene', t);
    run.sys.events.emit('addedtoscene', { type: 'Image' });
    expect(t.resolution).toBe(1.5);
  });
  it('at scale 1 nothing is touched', () => {
    const run = sceneOf('Game');
    applyRenderScale([run] as never, []);
    expect(RENDER_SCALE).toBe(1);
    expect(run.cameras.main).toMatchObject({ zoom: 1, origin: [0.5, 0.5] });
  });
});
