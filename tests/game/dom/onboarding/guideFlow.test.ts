// @vitest-environment happy-dom
// ONB-R16..R21 the whole guide with real clicks on the real layer: first Home, Skill, back Home, machine, and the same with a restart in between.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, memoryStore, save, type KeyValueStore } from '../../../../src/meta';
import { createSession } from '../../../../src/session';
import { processEvents } from '../../../../src/session/session';
import { createUiBridge } from '../../../../src/game/dom/bridge';
import { homeScreen } from '../../../../src/game/dom/screens/homeScreen';
import { loadoutScreen } from '../../../../src/game/dom/screens/loadoutScreen';
import { marbleScreen } from '../../../../src/game/dom/screens/marbleScreen';
import type { LoopHooks, PhaserPort, ScreenId } from '../../../../src/game/dom/uiBridge';
import { createUiHost } from '../../../../src/game/dom/uiHost';
import { t } from '../../../../src/game/text';
import { loadBalance } from '../../../support/balance';
import { flush } from '../../../support/fakeAssets';
import { FakeClock } from '../fakeClock';

const BALANCE = loadBalance();
const hooks = (): LoopHooks => ({ sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() });
const SCREENS: Record<string, ScreenId> = { Home: 'home', Loadout: 'loadout', Marble: 'marble' };

function app(store: KeyValueStore = memoryStore()) {
  document.body.innerHTML = '';
  const root = document.createElement('div');
  root.id = 'ui-root';
  document.body.appendChild(root);
  const clock = new FakeClock();
  const session = createSession({ balance: BALANCE, store, newSeed: () => 3, today: () => 20_000, now: () => 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const host = createUiHost(root, hooks());
  const started: string[] = [];
  const port: PhaserPort = {
    prepareRun: d => d(),
    startScene: key => {
      started.push(key);
      if (SCREENS[key]) bridge.open(SCREENS[key]);
    },
  };
  const bridge = createUiBridge({
    host, root, session, balance: BALANCE, synth, t, port, clock, screens: { home: homeScreen, loadout: loadoutScreen, marble: marbleScreen },
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 400, 60, 50));
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const settle = async (ms = 2000) => {
    await vi.dynamicImportSettled();
    await flush();
    for (let i = 0; i < ms; i += 50) clock.advance(50);
  };
  const tap = async (qa: string) => {
    const node = q(qa)!;
    for (const type of ['pointerdown', 'pointerup']) node.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, clientX: 130, clientY: 425 }));
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    await settle();
  };
  return { root, store, clock, session, started, bridge, q, tap, settle, step: () => session.onboarding().step, words: () => q('guide-bubble')?.textContent ?? null };
}
type App = ReturnType<typeof app>;
const at = (onboarding: 'play' | 'skill' | 'shop', more = {}) => {
  const store = memoryStore();
  save(store, { ...defaultSave(), skillCast: false, onboarding, marbleUnlocked: onboarding !== 'play', marbles: onboarding === 'play' ? 0 : 10, ...more });
  return store;
};
const OTHERS = ['nav-skin', 'nav-settings', 'nav-shop'];
const deaf = async (s: App, qas: string[]) => {
  const before = s.started.length;
  for (const qa of qas) await s.tap(qa);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  expect(s.started.length).toBe(before);
};

afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ''; });

describe('ONB-R16 the guide from the first Home to the end', () => {
  it('ONB-R8 R16 before the first run only PLAY reacts', async () => {
    const s = app(at('play'));
    s.bridge.open('home');
    await s.settle();
    expect(s.words()).toBe('Play your first round!');
    await deaf(s, [...OTHERS, 'nav-skill']);
    await s.tap('nav-centre');
    expect(s.started).toEqual(['Game']);
  });
  it('ONB-R17 R18 first run over: Skill, EQUIP, two pages, the house, Shop, one marble, free', async () => {
    const s = app(at('play'));
    s.session.startRun(1);
    processEvents(s.session, [{ type: 'died', cause: 'wall', x: 0, y: 0 }]);
    s.bridge.open('home');
    await s.settle();
    expect(s.words()).toBe('You have a new skill!');
    await deaf(s, [...OTHERS, 'nav-centre']);
    await s.tap('nav-skill');
    expect(s.words()).toBe('A gift for you! Equip it now');
    await deaf(s, [...OTHERS, 'nav-centre', 'loadout-slot-0']);
    await s.tap('loadout-equip-slowmo');
    expect(s.q('guide-pages')!.dataset.page).toBe('1');
    await deaf(s, OTHERS);
    s.q('guide-pages-next')!.click();
    s.q('guide-pages-done')!.click();
    await s.settle();
    expect(s.words()).toBe('Home for your next gift!');
    await s.tap('nav-centre');
    expect([s.step(), s.words()]).toEqual(['shop', '10 marbles for you!']);
    await s.tap('nav-shop');
    expect(s.words()).toBe('Push 1 marble!');
    await s.tap('marble-push');
    for (let ms = 0; ms < 40_000 && s.step() !== 'done'; ms += 500) {
      const egg = s.q('marble-reveal-egg-btn');
      if (egg) egg.click();
      else if (s.q('marble-reveal-continue')?.classList.contains('is-in')) s.q('marble-reveal')!.click();
      await s.settle(500);
    }
    expect([s.step(), s.q('guide'), s.session.save().marbles]).toEqual(['done', null, 9]);
    await s.settle(5000);
    await s.tap('nav-centre');
    expect(s.started.at(-1)).toBe('Home');
    expect(s.q('home-gift')).not.toBeNull();
    await s.tap('nav-settings');
    expect(s.started.at(-1)).toBe('Settings');
  });
  it.each([['skill', 'You have a new skill!'], ['shop', '10 marbles for you!']] as const)('ONB-R3 closed at %s, it goes on from Home', async (step, words) => {
    const s = app(app(at(step)).store);
    s.bridge.open('home');
    await s.settle();
    expect(s.words()).toBe(words);
  });
  it('ONB-R19 R20 Skip asks once; "Go on" keeps the light, "Skip" ends the guide', async () => {
    const s = app(at('skill'));
    s.bridge.open('home');
    await s.settle();
    s.q('guide-skip')!.click();
    expect(s.q('guide-sheet')!.textContent).toContain('Your gifts stay yours: Slow-mo and 10 marbles.');
    s.q('guide-stay')!.click();
    expect([s.q('guide-sheet'), s.words()]).toEqual([null, 'You have a new skill!']);
    s.q('guide-skip')!.click();
    s.q('guide-leave')!.click();
    await s.settle();
    expect([s.step(), s.q('guide')]).toEqual(['dot', null]);
    expect(s.q('nav-skill-dot')!.hidden).toBe(false);
    await s.tap('nav-settings');
    expect(s.started).toEqual(['Settings']);
  });
});
