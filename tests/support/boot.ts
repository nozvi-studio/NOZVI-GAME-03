// BootScene with a fake asset store. The test file must mock 'phaser' and '../../src/game/assets/gameAssets' (see bootLoading.test.ts).
import { vi } from 'vitest';
import { BootScene } from '../../src/game/scenes/BootScene';
import { defaultSave, defaultSettings, SAVE_KEY, SAVE_VERSION, type SaveDataV2 } from '../../src/meta';
import { bootCoverSteps } from './fakeBootCover';
import { flush, newFakeAssets } from './fakeAssets';
import { DrawObject, Signals, sceneHarness } from './scene';

export interface BootOptions { save?: Partial<SaveDataV2>; raw?: string; rigCached?: boolean; missing?: string[]; heads?: boolean }

export function makeBoot(opts: BootOptions = {}) {
  const assets = newFakeAssets();
  const raw = opts.raw ?? JSON.stringify({ version: SAVE_VERSION, data: { ...defaultSave(), settings: defaultSettings(), ...opts.save } });
  vi.stubGlobal('window', { localStorage: { getItem: (k: string) => k === SAVE_KEY ? raw : null } });
  const h = sceneHarness();
  const rigs: DrawObject[] = [], started: string[] = [], svgs: string[] = [];
  const rigby = vi.fn((x: number, y: number) => { const o = new DrawObject().setPosition(x, y).setName('rig'); rigs.push(o); return o; });
  const launch = vi.fn((key: string) => { assets.asked.push(`(launch ${key})`); });
  const events = new Signals();
  /** The order in which Boot hands over to Home. */
  const steps: string[] = [];
  bootCoverSteps(steps);
  const scene = new BootScene();
  const inCache = (k: string): boolean => ['loading-bg', 'loading-logo', 'item/mango'].includes(k) ? !(opts.missing ?? []).includes(k) : k.includes('/head/') ? opts.heads ?? true : h.scene.textures.exists(k);
  Object.assign(scene, h.scene, {
    events, add: { ...h.scene.add, rigby },
    textures: { ...h.scene.textures, exists: inCache },
    load: { svg: (k: string) => { svgs.push(k); }, image() {}, on() {}, off() {}, once: (_e: string, done: () => void) => { done(); }, start() {} },
    cache: { custom: { rigby2d: { get: (k: string) => (opts.rigCached ?? true) && k === 'rig/mango' ? {} : undefined } } },
    cameras: { main: { setBackgroundColor: vi.fn(), once: (_e: string, fn: () => void) => { fn(); }, fadeOut: vi.fn(), fadeIn: vi.fn() } },
    game: { renderer: { type: 2 }, canvas: {}, events: { once: (_e: string, fn: () => void) => { fn(); } } },
    scene: { start: (k: string) => { started.push(k); steps.push(`start ${k}`); }, get: () => ({}), launch, pause: (k: string) => steps.push(`pause ${k}`), resume: (k: string) => steps.push(`resume ${k}`) },
  });
  let clock = 1000;
  /** Let real time pass, in one frame. */
  const tick = (ms: number): void => { scene.update(clock); clock += ms; scene.update(clock); };
  /** Everything has landed and the minimum show time is over. */
  const finish = async (ms = 60_000): Promise<void> => {
    await assets.land('loading', 'home');
    assets.value = 1;
    tick(ms);
    await flush(); h.flush();
  };
  return { scene, assets, h, rigby, rigs, started, svgs, launch, events, steps, tick, finish };
}
