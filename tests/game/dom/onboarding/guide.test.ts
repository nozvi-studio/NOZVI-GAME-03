// @vitest-environment happy-dom
// ONB-R16..R20 which light stands where: the real screens, session and bridge over a layer that only writes down what it is asked for.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, memoryStore, save, type SaveDataV2 } from '../../../../src/meta';
import { createSession } from '../../../../src/session';
import { createUiBridge } from '../../../../src/game/dom/bridge';
import type { GuideLayer, GuideLayerOpts, LightSpec, PagesOpts } from '../../../../src/game/dom/onboarding/guideTypes';
import { homeScreen } from '../../../../src/game/dom/screens/homeScreen';
import { loadoutScreen } from '../../../../src/game/dom/screens/loadoutScreen';
import { marbleScreen } from '../../../../src/game/dom/screens/marbleScreen';
import type { LoopHooks, PhaserPort } from '../../../../src/game/dom/uiBridge';
import { createUiHost } from '../../../../src/game/dom/uiHost';
import { t } from '../../../../src/game/text';
import { loadBalance } from '../../../support/balance';
import { flush } from '../../../support/fakeAssets';
import { FakeClock } from '../fakeClock';

type FakeLayer = GuideLayer & { opts: GuideLayerOpts; now: LightSpec | HTMLElement | string | null; gone: boolean };
const made = vi.hoisted(() => ({ layers: [] as unknown[], pages: [] as unknown[] }));
vi.mock('../../../../src/game/dom/onboarding/guideLayer', () => ({
  createGuideLayer: (opts: GuideLayerOpts) => {
    const layer: FakeLayer = {
      opts, now: null, gone: false,
      light(spec) { layer.now = spec; }, show(node) { layer.now = node; }, wait(allowed) { layer.now = allowed; },
      dispose() { layer.gone = true; },
    };
    made.layers.push(layer);
    return layer;
  },
}));
vi.mock('../../../../src/game/dom/onboarding/doubleTapPages', () => ({
  createDoubleTapPages: (opts: PagesOpts) => { made.pages.push(opts); return { el: document.createElement('section'), focus: vi.fn() }; },
}));

const path = vi.hoisted(() => ({ none: false }));
vi.mock('../../../../src/game/marble/marbleSim', async importOriginal => {
  const real = await importOriginal<typeof import('../../../../src/game/marble/marbleSim')>();
  const simulateShot: typeof real.simulateShot = (...args) => (path.none ? { ...real.simulateShot(...args), ok: false } : real.simulateShot(...args));
  return { ...real, simulateShot };
});

const BALANCE = loadBalance();
const hooks = (): LoopHooks => ({ sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() });
const layer = (): FakeLayer => made.layers.at(-1) as FakeLayer;
const light = (): LightSpec => layer().now as LightSpec;

function setup(patch: Partial<SaveDataV2>, seed = 1) {
  const root = document.createElement('div');
  root.id = 'ui-root';
  document.body.appendChild(root);
  const store = memoryStore(), clock = new FakeClock();
  save(store, { ...defaultSave(), skillCast: false, marbleUnlocked: patch.onboarding !== 'play', marbles: patch.onboarding === 'play' ? 0 : 10, ...patch });
  const session = createSession({ balance: BALANCE, store, newSeed: () => seed, today: () => 20_000, now: () => 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const host = createUiHost(root, hooks());
  const startScene = vi.fn();
  const port: PhaserPort = { prepareRun: d => d(), startScene };
  const screens = { home: homeScreen, loadout: loadoutScreen, marble: marbleScreen };
  const bridge = createUiBridge({ host, root, session, balance: BALANCE, synth, t, port, screens, clock });
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const open = async (id: 'home' | 'loadout' | 'marble') => { const token = bridge.open(id); await vi.dynamicImportSettled(); await flush(); return token; };
  return { root, session, clock, synth, bridge, startScene, q, open, step: () => session.onboarding().step };
}

beforeEach(() => { path.none = false; made.layers.length = 0; made.pages.length = 0; });
afterEach(() => { document.body.innerHTML = ''; });

describe('ONB-R8 R16 Home before the first run', () => {
  it('ONB-R8 the light stands on PLAY after 0.6 s and goes with Home', async () => {
    const s = setup({ onboarding: 'play' });
    const token = await s.open('home');
    expect(light().target()).toBe(s.q('nav-centre'));
    expect(light()).toMatchObject({ shape: 'round', text: 'Play your first round!', delayMs: 600 });
    expect(layer().opts.root).toBe(s.root);
    expect(layer().opts.skipNote).toBe('Shop and Skills open after 1 run.');
    s.bridge.close(token);
    expect(layer().gone).toBe(true);
  });
  it('ONB-R20 a skip there leaves the locks and a Home without a guide', async () => {
    const s = setup({ onboarding: 'play' });
    await s.open('home');
    layer().opts.onSkip();
    await flush();
    expect([s.step(), layer().gone, made.layers.length]).toEqual(['free', true, 1]);
    expect(s.q('nav-shop')!.classList.contains('is-locked')).toBe(true);
    s.q('nav-shop')!.click();
    expect(s.q('nav-toast')!.textContent).toBe('Play 1 run to unlock');
  });
  it.each(['free', 'dot', 'done'] as const)('ONB-R20 at step %s there is no guide', async onboarding => {
    const s = setup({ onboarding });
    for (const id of ['home', 'loadout', 'marble'] as const) await s.open(id);
    expect(made.layers).toHaveLength(0);
  });
});

describe('ONB-R17 Skill', () => {
  it('ONB-R17 on Home the lock of Skill springs open with a sound, then the light goes there; Shop stays locked', async () => {
    const s = setup({ onboarding: 'skill' });
    await s.open('home');
    const locked = (slot: string) => s.q(`nav-${slot}`)!.classList.contains('is-locked');
    expect([locked('skill'), locked('shop')]).toEqual([true, true]);
    expect(light().target()).toBe(s.q('nav-skill'));
    expect(light().text).toBe('You have a new skill!');
    s.clock.advance(400);
    expect([locked('skill'), locked('shop')]).toEqual([false, true]);
    expect(s.synth.play).toHaveBeenCalledWith('unlock');
    expect(layer().opts.skipNote).toBe('Your gifts stay yours: Slow-mo and 10 marbles.');
  });
  it('ONB-R17 on the Skill screen: EQUIP, then the pages, then the house; the step moves on with "Got it"', async () => {
    const s = setup({ onboarding: 'skill' });
    await s.open('loadout');
    expect(light().target()).toBe(s.q('loadout-equip-slowmo'));
    expect(light()).toMatchObject({ shape: 'pill', text: 'A gift for you! Equip it now' });
    s.q('loadout-equip-slowmo')!.click();
    expect(s.session.loadoutModel().selection[0]).toBe('slowmo');
    s.clock.advance(400);
    expect(layer().now).toBeInstanceOf(HTMLElement);
    expect(s.step()).toBe('skill');
    (made.pages[0] as PagesOpts).onDone();
    expect(s.step()).toBe('shop');
    expect(light().target()).toBe(s.q('nav-centre'));
    expect(light().text).toBe('Home for your next gift!');
    expect(s.q('nav-shop')!.classList.contains('is-locked')).toBe(true); // it opens on Home, before the eyes of the player
  });
  it('ONB-R3 back with Slow-mo equipped already: the pages at once', async () => {
    const s = setup({ onboarding: 'skill', lastLoadout: ['slowmo', null] });
    await s.open('loadout');
    s.clock.advance(400);
    expect(layer().now).toBeInstanceOf(HTMLElement);
  });
  it('ONB-R20 a skip on Home leaves a dot; a skip on the Skill screen leaves none, it was opened', async () => {
    const home = setup({ onboarding: 'skill' });
    await home.open('home');
    layer().opts.onSkip();
    expect(home.step()).toBe('dot');
    expect(home.q('nav-skill-dot')!.hidden).toBe(false);
    for (const slot of ['shop', 'skill']) expect(home.q(`nav-${slot}`)!.classList.contains('is-locked'), slot).toBe(false);
    const skill = setup({ onboarding: 'skill' });
    await skill.open('loadout');
    layer().opts.onSkip();
    expect(skill.step()).toBe('done');
    expect(skill.q('nav-skill-dot')!.hidden).toBe(true);
  });
});

describe('ONB-R18 Shop', () => {
  it('ONB-R18 on Home the lock of Shop springs open, then the light goes there with the gift', async () => {
    const s = setup({ onboarding: 'shop' });
    await s.open('home');
    expect(s.q('nav-shop')!.classList.contains('is-locked')).toBe(true);
    expect(light().target()).toBe(s.q('nav-shop'));
    expect(light()).toMatchObject({ text: '10 marbles for you!', picture: '/ui/currency/marble.webp' });
    s.clock.advance(400);
    expect(s.q('nav-shop')!.classList.contains('is-locked')).toBe(false);
  });
  const until = (s: ReturnType<typeof setup>, over: () => boolean): void => { for (let ms = 0; ms < 30_000 && !over(); ms += 50) s.clock.advance(50); };
  const press = (s: ReturnType<typeof setup>): void => s.q('marble-push')!.click();
  it('ONB-R18 at the machine: one marble, then the guide is over', async () => {
    let s = setup({ onboarding: 'shop' });
    for (let seed = 1; seed < 40; seed++) { // a marble that pays coins
      s = setup({ onboarding: 'shop' }, seed);
      const probe = setup({ onboarding: 'done' }, seed).session.shoot();
      if (probe.ok && probe.pocket === 'coins') break;
    }
    await s.open('marble');
    expect(light().target()).toBe(s.q('marble-push'));
    expect(light()).toMatchObject({ shape: 'pill', text: 'Push 1 marble!' });
    press(s);
    expect(layer().now).toBe('.mm-reveal');
    expect(s.step()).toBe('shop');
    until(s, () => s.step() === 'done');
    expect([s.step(), layer().gone, s.session.save().marbles]).toEqual(['done', true, 9]);
  });
  it('ONB-R18 an egg as the first shot is opened first', async () => {
    let s = setup({ onboarding: 'shop' });
    for (let seed = 1; seed < 400; seed++) {
      const probe = setup({ onboarding: 'done' }, seed).session.shoot();
      if (!probe.ok || probe.pocket !== 'egg') continue;
      s = setup({ onboarding: 'shop' }, seed);
      break;
    }
    await s.open('marble');
    press(s);
    until(s, () => s.q('marble-reveal') !== null);
    expect(s.step()).toBe('shop');
    for (let ms = 0; ms < 30_000 && s.step() === 'shop'; ms += 200) {
      s.q('marble-reveal-egg-btn')?.click();
      if (s.q('marble-reveal-continue')?.classList.contains('is-in')) s.q('marble-reveal')!.click();
      s.clock.advance(200);
    }
    expect(s.step()).toBe('done');
  });
  it.each([[false], [true]])('ONB-R18 a held PUSH fires one marble only; it lands at once: %s', async none => {
    path.none = none;
    const s = setup({ onboarding: 'shop' });
    await s.open('marble');
    s.q('marble-push')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, isPrimary: true }));
    s.clock.advance(BALANCE.ui.marble.holdMs + BALANCE.ui.marble.holdRepeatMs * 6);
    expect(s.session.save().marbles).toBe(9);
  });
  it('ONB-R18 without a marble left the guide does not hold the player', async () => {
    const s = setup({ onboarding: 'shop', marbles: 0 });
    await s.open('marble');
    expect([s.step(), made.layers.length]).toEqual(['done', 0]);
  });
});
