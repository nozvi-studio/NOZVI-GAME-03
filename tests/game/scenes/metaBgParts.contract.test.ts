// Contract of MetaBgScene across its parts (hero, pedestal, backdrop, logo), seen only from outside the scene.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SKIN_RIG_LOADER_KEY, SkinRigLoader } from '../../../src/game/art/skinRigLoader';
import { SKIN_RIG_REGISTRY } from '../../../src/game/art/snakeRigModel';
import { LOGO_RIG } from '../../../src/game/assets/bundles';
import { setDisplaySettings } from '../../../src/game/render/palette';
import {
  META_BG_FAILED_EVENT, META_BG_READY_EVENT, META_HERO_LIVE_EVENT, META_LOGO_LIVE_EVENT, MetaBgScene,
} from '../../../src/game/scenes/MetaBgScene';
import { defaultSettings } from '../../../src/meta';
import { loadBalance } from '../../support/balance';
import { DrawObject, Signals } from '../../support/scene';
import { FakeSnakeRig, log, recordingGraphics, resetFakes, rigFlags } from '../../support/sceneFakes';

vi.mock('phaser', async () => (await import('../../support/sceneFakes')).phaserStub());
vi.mock('../../../src/game/art/snakeRig', async () => ({ SnakeRig: (await import('../../support/sceneFakes')).FakeSnakeRig }));
const bgObjects = vi.hoisted(() => [{ name: 'bg-object' }]);
vi.mock('../../../src/game/bg/bgLoop', () => ({
  BgLoop: { isLoaded: () => true, create: () => ({ objects: bgObjects, width: 540, height: 960, setWind() { return this; } }) },
}));

const disposers: (() => void)[] = [];
afterEach(() => { disposers.splice(0).forEach(d => d()); vi.restoreAllMocks(); vi.unstubAllGlobals(); setDisplaySettings(null); resetFakes(); });

const reduce = (on: boolean): void => setDisplaySettings({ ...defaultSettings(), reducedMotion: on });
const RECT = { left: 100, top: 100, width: 200, height: 200 };
const rect = () => RECT;

interface Obj extends DrawObject { depth: number; destroyed: number }

function mount(opts: { webgl?: boolean } = {}) {
  const webgl = opts.webgl ?? true;
  reduce(false);
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  rigFlags.webgl = webgl;
  rigFlags.snake = true;
  const make = FakeSnakeRig.createOverlay.bind(FakeSnakeRig);
  const overlays = vi.spyOn(FakeSnakeRig, 'createOverlay').mockImplementation((s, c, skin, ...rest: unknown[]) => {
    const rig = (make as (...a: unknown[]) => FakeSnakeRig)(s, c, skin, ...rest);
    log.push(`create:rig:${skin}`);
    return rig;
  });
  const gameEvents = new Signals(), sceneEvents = new Signals(), scale = new Signals();
  const shutdowns: (() => void)[] = [];
  const once = sceneEvents.once.bind(sceneEvents);
  sceneEvents.once = (key: string, fn: (...a: any[]) => void, ctx?: unknown) => { if (key === 'shutdown') shutdowns.push(fn); return once(key, fn, ctx); };
  const registry = new Map<string, unknown>([['balance', loadBalance()]]);
  const cache = new Map<string, { pages?: Map<string, string> }>();
  const put = (key: string): void => { cache.set(key, { pages: new Map([['p', `page:${key}`]]) }); };
  put(SKIN_RIG_REGISTRY.snake.key);
  put(LOGO_RIG.key);
  const objects: Obj[] = [];
  const object = (name: string): Obj => {
    const o = Object.assign(new DrawObject(), { depth: 0, destroyed: 0 }) as Obj;
    o.setName(name);
    o.destroy = () => { o.destroyed++; log.push(`destroy:${o.name}`); };
    o.setDepth = () => o;
    objects.push(o);
    return o;
  };
  const graphics = (): DrawObject => {
    const o = object('gfx');
    o.setDepth = ((d: number) => { o.depth = d; o.name = d === -10 ? 'dim' : d === -1 ? 'pedestal' : `gfx${d}`; log.push(`create:${o.name}`); return o; }) as Obj['setDepth'];
    o.setPosition = (x: number, y: number) => { o.x = x; o.y = y; log.push(`place:${o.name}`); return o; };
    return recordingGraphics(o);
  };
  const image = (_x: number, _y: number, key: string): Obj => {
    const o = object(key);
    o.setDepth = ((d: number) => { o.depth = d; log.push(`create:${key}`); return o; }) as Obj['setDepth'];
    o.setAngle = () => { log.push(`angle:${key}`); return o; };
    return o;
  };
  const logoPlayed: string[] = [];
  const logo = (): Obj => {
    const o = object('logo');
    log.push('create:logo');
    Object.assign(o, { skeleton: {}, pose: {}, state: { tracks: [{ time: 0 }], apply() { log.push('logo.apply'); } }, play(anim: string) { logoPlayed.push(anim); } });
    return o;
  };
  const mainIgnored: unknown[] = [], heroIgnored: unknown[] = [], cameraAdds: number[][] = [], heroSizes: number[][] = [];
  const main = { width: 540, height: 960, setBackgroundColor() {}, setZoom() {}, centerOn() {}, ignore: (o: unknown) => { mainIgnored.push(o); } };
  const hero = { setSize: (w: number, h: number) => { heroSizes.push([w, h]); }, ignore: (o: unknown) => { heroIgnored.push(...(Array.isArray(o) ? o : [o])); } };
  const done: (() => void)[] = [];
  const shared = {
    registry: { get: (k: string) => registry.get(k), set: (k: string, v: unknown) => { registry.set(k, v); } },
    cache: { custom: { rigby2d: { get: (k: string) => cache.get(k), remove: (k: string) => cache.delete(k) } } },
    textures: { exists: () => true, remove: () => {} },
  };
  const loader = new SkinRigLoader(shared, 2, 'snake');
  registry.set(SKIN_RIG_LOADER_KEY, loader);
  disposers.push(() => loader.dispose());
  loader.attach({ ...shared, load: { rigby: put, once: (_e: string, fn: () => void) => done.push(fn), start() {}, isLoading: () => false } });
  const scene = new MetaBgScene();
  Object.assign(scene, shared, {
    add: { graphics, image, rigby: logo },
    cameras: { main, add: (...a: number[]) => { cameraAdds.push(a); return hero; } },
    scene: { key: 'MetaBg', sendToBack() {} },
    scale, events: sceneEvents,
    game: { renderer: { type: webgl ? 2 : 1 }, events: gameEvents, canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 540, height: 960 }) } },
  });
  const fired: string[] = [];
  for (const e of [META_BG_READY_EVENT, META_BG_FAILED_EVENT, META_HERO_LIVE_EVENT, META_LOGO_LIVE_EVENT]) gameEvents.on(e, () => fired.push(e));
  const backdrop = { dimColor: 0, dimAlpha: .5, readRect: rect, layers: [{ key: 'rays', sizeFrac: 2, rpm: 5, alpha: 1 }, { key: 'halo', sizeFrac: 1, rpm: 0, alpha: 1 }] };
  const heroSlot = (skin = 'snake') => ({ skin, readRect: rect, readPedestalTint: () => 0xff0000, backdrop });
  const show = (): void => { scene.setHeroSlot(heroSlot()); scene.setLogoSlot({ readRect: rect }); };
  const finish = (): void => { done.splice(0).forEach(fn => fn()); };
  const rigOf = (skin: string): FakeSnakeRig => FakeSnakeRig.made.filter(r => r.skin === skin).at(-1)!;
  const named = (name: string): Obj[] => objects.filter(o => o.name === name);
  const live = (): Obj[] => objects.filter(o => o.destroyed === 0);
  return {
    scene, loader, registry, sceneEvents, gameEvents, scale, fired, show, finish, heroSlot, rigOf, named, live, objects, overlays,
    mainIgnored, heroIgnored, cameraAdds, heroSizes, main, logoPlayed, shutdown: () => shutdowns.at(-1)!(),
  };
}

const creations = (): string[] => log.filter(l => l.startsWith('create:'));

describe('MetaBgScene parts contract', () => {
  it('META-BG-R1 one unzoomed overlay camera: it skips the background, the main camera skips every overlay object', () => {
    const m = mount();
    m.scene.create();
    m.show();
    expect(m.cameraAdds).toEqual([[0, 0, 540, 960]]);
    expect(m.heroIgnored).toEqual(bgObjects);
    const overlay = [m.rigOf('snake').rig, ...m.named('logo'), ...m.named('dim'), ...m.named('rays'), ...m.named('halo'), ...m.named('pedestal')];
    expect(overlay).toHaveLength(6);
    expect(m.mainIgnored).toHaveLength(6);
    overlay.forEach((o, i) => expect(m.mainIgnored.some(x => x === o || (x as { name?: string }).name === (o as { name?: string }).name), `overlay ${i}`).toBe(true));
  });

  it('META3-R38 META3-R48 draw order: hero rig before the logo; dim under the layers under the pedestal under the rigs', () => {
    const m = mount();
    m.scene.create();
    m.show();
    expect(creations()).toEqual(['create:rig:snake', 'create:logo', 'create:dim', 'create:rays', 'create:halo', 'create:pedestal']);
    expect(['dim', 'rays', 'halo', 'pedestal', 'logo'].map(n => m.named(n)[0]!.depth)).toEqual([-10, -9, -8, -1, 0]);
  });

  it('META-BG-R1 one frame: the logo, then the hero rig, its backdrop and its pedestal', () => {
    const m = mount();
    m.scene.create();
    m.show();
    log.length = 0;
    m.scene.update(0, 16);
    expect(log).toEqual(['logo.apply', 'snake.updateOverlay', 'angle:rays', 'angle:halo', 'place:pedestal']);
  });

  it('META-BG-R1 the hero step is capped and never negative or NaN', () => {
    const m = mount();
    m.scene.create();
    m.show();
    const step = vi.spyOn(FakeSnakeRig.prototype, 'updateOverlay') as unknown as ReturnType<typeof vi.fn>;
    for (const delta of [16, 60_000, -5, NaN]) m.scene.update(0, delta);
    expect(step.mock.calls.map(c => c[0])).toEqual([16, loadBalance().flow.maxFrameDeltaMs, 0, 0]);
  });

  it('META-BG-R2 sleep and wake keep every object; a rig landing while asleep is there on wake', () => {
    const m = mount();
    m.scene.create();
    m.show();
    const made = m.objects.length;
    m.sceneEvents.emit('sleep');
    expect(m.loader.request('ginger')).toBe(true);
    m.finish();
    m.sceneEvents.emit('wake');
    m.scene.update(0, 16);
    expect(m.objects).toHaveLength(made);
    expect(m.live()).toHaveLength(made);
    expect(FakeSnakeRig.made.map(r => [r.skin, r.destroyed, r.visible])).toEqual([['snake', false, true], ['ginger', false, false]]);
    expect(m.scene.liveHeroSkins()).toEqual(['snake']);
  });

  it('SKA-R9 LOGO-R8 Reduce Motion in a live scene: rig and pedestal hidden, backdrop dropped, logo held; off again brings them back', () => {
    const m = mount();
    m.scene.create();
    m.show();
    m.fired.length = 0;
    reduce(true);
    m.scene.update(0, 16);
    expect(m.rigOf('snake').visible).toBe(false);
    expect(m.named('pedestal')[0]!.visible).toBe(false);
    expect([...m.named('dim'), ...m.named('rays'), ...m.named('halo')].map(o => o.destroyed)).toEqual([1, 1, 1]);
    expect(m.fired).toEqual([META_HERO_LIVE_EVENT]);
    expect(m.scene.liveHeroSkins()).toEqual([]);
    expect(m.logoPlayed.at(-1)).toBe('loop');
    expect(m.scene.setHeroSlot(m.heroSlot())).toBe(false);
    reduce(false);
    expect(m.scene.setHeroSlot(m.heroSlot())).toBe(true);
    expect(m.rigOf('snake').visible).toBe(true);
    expect(m.named('pedestal')).toHaveLength(1); // the pedestal is kept and shown again
    expect(m.named('pedestal')[0]!.visible).toBe(true);
    expect(m.named('dim')).toHaveLength(2); // the backdrop is rebuilt
  });

  it('META-BG-R5 on Canvas nothing is created and every call is harmless', () => {
    const m = mount({ webgl: false });
    m.show();
    m.scene.create();
    expect(m.scene.setHeroSlot(m.heroSlot())).toBe(false);
    m.scene.setLogoSlot({ readRect: rect });
    m.scene.tapLogo();
    m.scene.playHeroAnim('poke');
    m.scene.setHeroContext('reveal');
    m.scene.update(0, 16);
    expect(m.objects).toEqual([]);
    expect(m.cameraAdds).toEqual([]);
    expect(FakeSnakeRig.made).toEqual([]);
    expect([m.scene.liveHeroSkins(), m.scene.isLogoLive(), m.scene.isSnakeRigReady(), m.scene.heroDrawnRect(), m.scene.currentHeroAnim(), m.scene.heroFidgets()])
      .toEqual([[], false, false, null, null, []]);
    expect(m.fired).toEqual([META_BG_FAILED_EVENT]);
    expect([m.scale.count(), m.sceneEvents.count()]).toEqual([0, 0]);
  });

  it('SKA-R12b LOGO-R5 slots set before the objects exist are applied by create, before the ready announcement', () => {
    const m = mount();
    expect(m.scene.setHeroSlot(m.heroSlot())).toBe(false);
    m.scene.setLogoSlot({ readRect: rect });
    expect(m.objects).toEqual([]);
    m.scene.create();
    expect(m.fired).toEqual([META_HERO_LIVE_EVENT, META_LOGO_LIVE_EVENT, META_BG_READY_EVENT]);
    expect(m.rigOf('snake').visible).toBe(true);
    expect(m.named('logo')[0]!.visible).toBe(true);
    expect(m.named('pedestal')).toHaveLength(1);
  });

  it('SKA-R12b a skin changed while its rig loads: the old rig and its scenery go at once, the new one swaps in when it lands', () => {
    const m = mount();
    m.scene.create();
    m.show();
    m.fired.length = 0;
    expect(m.scene.setHeroSlot(m.heroSlot('ginger'))).toBe(false);
    expect(m.rigOf('snake').visible).toBe(false);
    expect(m.named('pedestal')[0]!.visible).toBe(false);
    expect(m.named('dim')[0]!.destroyed).toBe(1);
    expect(m.fired).toEqual([META_HERO_LIVE_EVENT]);
    m.loader.request('ginger');
    const play = vi.spyOn(FakeSnakeRig.prototype, 'reset');
    m.finish();
    expect(m.rigOf('ginger').visible).toBe(true);
    expect(play).toHaveBeenCalledTimes(1);
    expect(m.scene.liveHeroSkins()).toEqual(['ginger']);
    expect(m.fired).toEqual([META_HERO_LIVE_EVENT, META_HERO_LIVE_EVENT]);
  });

  it('SKA-R12b a skin changed back before the other rig lands: the shown one stays', () => {
    const m = mount();
    m.scene.create();
    m.show();
    m.scene.setHeroSlot(m.heroSlot('ginger'));
    m.loader.request('ginger');
    m.scene.setHeroSlot(m.heroSlot('snake'));
    m.fired.length = 0;
    m.finish();
    expect(m.rigOf('ginger').visible).toBe(false);
    expect(m.rigOf('snake').visible).toBe(true);
    expect(m.scene.liveHeroSkins()).toEqual(['snake']);
    expect(m.fired).toEqual([]);
  });

  it('SKA-R11 an evicted rig is forgotten: loading the skin again builds a new one', () => {
    const m = mount();
    m.scene.create();
    for (const skin of ['ginger', 'pup', 'tuxedo', 'ginger']) { expect(m.loader.request(skin)).toBe(true); m.finish(); }
    expect(FakeSnakeRig.made.filter(r => r.skin === 'ginger').map(r => r.destroyed)).toEqual([true, false]);
    expect(m.scene.setHeroSlot(m.heroSlot('ginger'))).toBe(true);
    expect(m.rigOf('ginger').visible).toBe(true);
  });

  it('SKA-R2 SKA-R14 reveal start and end: every rig gets the context, late rigs stay static until the end', () => {
    const m = mount();
    m.scene.create();
    m.show();
    const context = vi.spyOn(FakeSnakeRig.prototype, 'setContext');
    m.fired.length = 0;
    m.scene.setHeroContext('reveal');
    m.scene.setHeroContext('reveal');
    expect(context.mock.calls).toEqual([['reveal']]);
    expect(m.fired).toEqual([]); // the shown rig stays
    m.loader.request('ginger');
    m.finish();
    expect((m.overlays.mock.calls.at(-1) as unknown[])[3]).toMatchObject({ context: 'reveal' });
    expect(m.scene.setHeroSlot(m.heroSlot('ginger'))).toBe(false);
    m.scene.setHeroContext('menu');
    expect(context.mock.calls.slice(1)).toEqual([['menu'], ['menu']]);
    expect(m.scene.liveHeroSkins()).toEqual(['ginger']);
    expect(m.rigOf('ginger').visible).toBe(true);
  });

  it('META-BG-R4 a resize sizes the overlay camera and places the hero again without a step', () => {
    const m = mount();
    m.scene.create();
    m.show();
    m.main.width = 600;
    const step = vi.spyOn(FakeSnakeRig.prototype, 'updateOverlay') as unknown as ReturnType<typeof vi.fn>;
    m.scale.emit('resize');
    expect(m.heroSizes.at(-1)).toEqual([600, 960]);
    expect(step.mock.calls.map(c => c[0])).toEqual([0]);
  });

  it('SKA-R11 shutdown order: hero rigs, logo, backdrop, pedestal, then the logo announcement; a second shutdown does nothing', () => {
    const m = mount();
    m.scene.create();
    m.show();
    m.scene.setHeroContext('reveal');
    m.fired.length = log.length = 0;
    m.gameEvents.on(META_LOGO_LIVE_EVENT, () => log.push('logo.event'));
    m.shutdown();
    expect(log).toEqual(['snake.destroy:overlay:snake', 'destroy:logo', 'destroy:dim', 'destroy:rays', 'destroy:halo', 'destroy:pedestal', 'logo.event']);
    expect(m.scale.count()).toBe(0);
    log.length = m.fired.length = 0;
    m.shutdown();
    m.scene.update(0, 16);
    m.scene.playHeroAnim('poke');
    m.scene.tapLogo();
    expect(log).toEqual([]);
    expect(m.fired).toEqual([]);
    expect([m.scene.liveHeroSkins(), m.scene.isLogoLive(), m.scene.currentHeroAnim(), m.scene.isSnakeRigReady()]).toEqual([[], false, null, false]);
  });

  it('SKA-R11 LOGO-R9 a scene started again keeps the slots and rebuilds every object in the menu context', () => {
    const m = mount();
    m.scene.create();
    m.show();
    m.scene.setHeroContext('reveal');
    m.shutdown();
    log.length = m.fired.length = 0;
    m.scene.create();
    expect(creations()).toEqual(['create:rig:snake', 'create:dim', 'create:rays', 'create:halo', 'create:pedestal', 'create:logo']);
    expect((m.overlays.mock.calls.at(-1) as unknown[])[3]).toMatchObject({ context: 'menu' });
    expect(m.cameraAdds).toHaveLength(2);
    expect(m.fired).toEqual([META_HERO_LIVE_EVENT, META_LOGO_LIVE_EVENT, META_BG_READY_EVENT]);
  });
});
