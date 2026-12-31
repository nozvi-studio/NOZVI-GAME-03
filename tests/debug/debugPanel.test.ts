// @vitest-environment happy-dom
// DBG-R10 every debug tool lives in the panel of the bubble; none stands on a screen.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEBUG_COINS, DEBUG_MARBLES, DEBUG_ROLLS } from '../../src/debug/config';
import { eggWeights } from '../../src/debug/oddsSection';
import { withQuery } from '../../src/debug/runSection';
import { activeSkin, setActiveSkin } from '../../src/game/art/skins';
import { simulateShot } from '../../src/game/marble/marbleSim';
import { memoryStore, SAVE_KEY, type KeyValueStore } from '../../src/meta';
import type { RunPlanner } from '../../src/game/dom/uiBridge';
import { loadBalance } from '../support/balance';
import { playerStore } from '../support/playerStore';
import { mountDebug, q } from './harness';

vi.mock('phaser', async () => (await import('../support/sceneFakes')).phaserStub());
vi.mock('../../src/game/marble/marbleSim', async importOriginal => ({
  ...(await importOriginal<typeof import('../../src/game/marble/marbleSim')>()),
  simulateShot: vi.fn(),
}));
beforeEach(() => {
  vi.mocked(simulateShot).mockImplementation(slot => ({
    ok: true, tries: 1, landedSlot: slot,
    frames: Array.from({ length: 10 }, (_, i) => ({ x: 725 - i * 10, y: 355 + i * 90 })),
    hits: [{ frame: 2, kind: 'bumper' as const, id: 0 }],
  }) as ReturnType<typeof simulateShot>);
});
const cleanups: (() => void)[] = [];
afterEach(() => { for (const c of cleanups.splice(0)) c(); document.body.replaceChildren(); setActiveSkin('snake'); vi.clearAllMocks(); });

type Mounted = ReturnType<typeof mountDebug>;
function mount(search?: string, store?: KeyValueStore): Mounted {
  const m = mountDebug({ search, store });
  cleanups.push(() => m.host.dispose());
  return m;
}
const push = (m: Mounted): void => {
  const b = q(m.root, 'marble-push')!;
  for (const type of ['pointerdown', 'pointerup']) {
    b.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, bubbles: true, cancelable: true }));
  }
  b.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
};
const land = (m: Mounted): void => {
  for (let i = 0; i < 200 && !q(m.root, 'marble-result')?.textContent && !q(m.root, 'marble-reveal'); i++) m.clock.advance(16);
};
const pressed = (m: Mounted, qa: string) => q(m.root, qa)?.getAttribute('aria-pressed');
const slide = (m: Mounted, i: number, value: number): void => {
  const input = q(m.root, `debug-weight-${i}`) as HTMLInputElement;
  input.value = String(value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
const shootMany = (m: Mounted, n: number): number[] =>
  Array.from({ length: n }, () => m.session.shoot()).map(r => (r.ok ? r.slot : -1));

describe('DBG-R10 one door', () => {
  it('DBG-R10 no debug control stands on the Marble screen itself', () => {
    const m = mount();
    m.mountMarble();
    expect(q(m.root, 'ui-marble')!.querySelectorAll('[data-qa*="debug"]')).toHaveLength(0);
    m.openPanel();
    for (const qa of ['marbles', 'coins', 'weight-2', 'odds-all', 'force-slot-0', 'roll', 'clear-pity', 'unlock', 'reset', 'start-up',
      'next', 'key', 'fps', 'res-1', 'motion', 'pseudo', 'art', 'export']) expect([qa, q(m.root, `debug-${qa}`) !== null]).toEqual([qa, true]);
  });
  it('DBG-R10 the run stands still while the panel is open and goes on when it closes', () => {
    const m = mount();
    m.active.add('Game').add('Hud');
    m.openPanel();
    expect([...m.paused].sort()).toEqual(['Game', 'Hud']);
    m.closePanel();
    expect([[...m.active].sort(), m.paused.size]).toEqual([['Game', 'Hud'], 0]);
  });
  it('DBG-R10 a modal that opens meanwhile hides the bubble, never the open panel', () => {
    const css = readFileSync('src/debug/debug.css', 'utf8');
    expect(css).toMatch(/:has\(\[aria-modal="true"\]\) > \.dbg-layer > \.dbg-bubble \{ display: none; \}/);
    expect(css).not.toMatch(/> \.dbg-layer \{ display: none/);
    expect(css).toMatch(/\.dbg-body \{[^}]*overflow-y: auto/);
  });
});

describe('DBG-R10 marbles, coins and skins', () => {
  it('MEC-010-R13 +50 marbles: saved, shown by the Marble screen at once, PUSH wakes up', () => {
    const m = mount();
    m.mountMarble();
    expect(q(m.root, 'marble-push')?.getAttribute('aria-disabled')).toBe('true');
    m.openPanel();
    m.click('debug-marbles');
    expect(JSON.parse(m.store.get(SAVE_KEY)!).data.marbles).toBe(DEBUG_MARBLES);
    expect(q(m.root, 'marble-marbles')?.textContent).toContain(String(DEBUG_MARBLES));
    expect(q(m.root, 'marble-push')?.getAttribute('aria-disabled')).toBe('false');
    expect(m.refresh).not.toHaveBeenCalled(); // the screen keeps its running marbles
    m.click('debug-marbles');
    expect(m.session.marbleModel().marbles).toBe(2 * DEBUG_MARBLES); // the panel stays open for more
  });
  it('MM-R4 marbles added after a denied PUSH clear its toast; the mascot pokes', () => {
    const m = mount();
    m.mountMarble();
    q(m.root, 'marble-push')?.click();
    expect(q(m.root, 'marble-toast')?.textContent).toBe('No marbles - play a run');
    m.clock.advance(1000);
    m.openPanel();
    m.click('debug-marbles');
    expect(q(m.root, 'marble-toast')?.textContent).toBe('');
    expect(m.play).toHaveBeenLastCalledWith('poke');
  });
  it('DBG-R9 coins and skins from any screen: the save changes and the screen is drawn again', () => {
    const m = mount();
    m.openPanel();
    m.click('debug-coins');
    expect(m.session.skinsModel().coins).toBe(DEBUG_COINS);
    m.click('debug-unlock');
    expect(m.session.skinsModel().skins.every(s => s.owned)).toBe(true);
    m.session.equipSkin('pup');
    setActiveSkin('pup');
    m.click('debug-reset');
    expect(m.session.skinsModel().skins.filter(s => s.owned).map(s => s.id)).toEqual(['snake']);
    expect([m.session.skinsModel().coins, activeSkin()]).toEqual([DEBUG_COINS, 'snake']);
    expect(m.refresh).toHaveBeenCalledTimes(3);
  });
  it('DBG-R9 before the session exists nothing changes', () => {
    const m = mount();
    m.registry.delete('session');
    const before = m.store.get(SAVE_KEY);
    m.openPanel();
    m.click('debug-coins');
    expect(m.store.get(SAVE_KEY)).toBe(before);
  });
});

describe('DBG-R10 MM-R54 the odds', () => {
  it('DBG-R10 ECO-R8 R14 R17 R19 shards, "?", a gift egg and the next day', () => {
    const m = mount();
    m.session.startRun(1);
    m.session.quit();
    m.openPanel();
    m.click('debug-last-pack');
    m.click('debug-coins'); m.click('debug-coins');
    expect(m.session.economy.buyPack('capy')).toMatchObject({ ok: true, gain: { from: 70, unlocked: true } });
    expect(m.session.economy.buyPack('otter')).toEqual({ ok: false, reason: 'today' });
    m.click('debug-coins'); m.click('debug-coins');
    m.click('debug-next-day');
    expect(m.session.economy.buyPack('otter').ok).toBe(true);
    m.click('debug-wild');
    m.click('debug-gift-egg');
    expect(m.session.save()).toMatchObject({ wild: 100, giftEggs: 1 });
  });
  it('ONB-R27 "Start as a new player" empties the save but for the settings, and loads the game again without a start level', () => {
    const m = mount('?debug=1&level=12&res=1', memoryStore());
    expect(m.session.onboarding().step).toBe('done'); // a start level means: no intro
    m.session.updateSettings({ musicVolume: 0.25 });
    m.openPanel();
    m.click('debug-marbles');
    m.click('debug-new-player');
    expect(m.session.save()).toMatchObject({ onboarding: 'intro', skillCast: false, marbles: 0, coins: 0, bestScore: 0, settings: { musicVolume: 0.25 } });
    expect(m.location.search).toBe('?debug=1&res=1');
  });
  it('ONB-R27 without a start level the debug build leaves a new player alone', () => {
    expect(mount('?debug=1', memoryStore()).session.onboarding().step).toBe('intro');
  });
  it('ONB-R27 a start level does not touch somebody who has played', () => {
    expect(mount('?debug=1&level=3', playerStore({ onboarding: 'dot', marbles: 3 })).session.save()).toMatchObject({ onboarding: 'dot', marbles: 3 });
  });
  const ready = (): Mounted => { const m = mount(); m.mountMarble(); m.openPanel(); m.click('debug-marbles'); return m; };

  it('DBG-R10 only eggs / no eggs / real odds hold for every shot; the bubble shows the change', () => {
    const m = ready();
    m.click('debug-odds-all');
    m.closePanel();
    expect(q(m.root, 'debug-bubble')!.classList.contains('is-changed')).toBe(true);
    expect(new Set(shootMany(m, 15))).toEqual(new Set([2]));
    m.openPanel();
    m.click('debug-odds-none');
    expect(shootMany(m, 30)).not.toContain(2);
    m.click('debug-odds-real');
    expect(pressed(m, 'debug-odds-real')).toBe('true');
    expect(q(m.root, 'debug-bubble')!.classList.contains('is-changed')).toBe(false);
  });
  it('DBG-R10 a slider sets the weight of one pocket and the percents follow', () => {
    const m = ready();
    for (const i of [0, 1, 2, 3]) slide(m, i, 0);
    slide(m, 4, 500);
    expect(q(m.root, 'debug-weight-4')!.parentElement!.textContent).toContain('100');
    expect(new Set(shootMany(m, 10))).toEqual(new Set([4]));
  });
  it('DBG-R10 the presets keep the other pockets in proportion', () => {
    const cfg = loadBalance().marbleMachine;
    const w = eggWeights(cfg, 50), total = w.reduce((a, b) => a + b, 0);
    expect(w[2]! / total).toBeCloseTo(0.5, 2);
    expect(w[0]! / w[1]!).toBeCloseTo(cfg.slots[0]!.weight / cfg.slots[1]!.weight, 1);
    expect(eggWeights(cfg, 0)[2]).toBe(0);
  });
  it('MM-R54 the next marble only: it lands there and pays that reward, then the choice is spent', () => {
    const m = ready(), last = m.balance.marbleMachine.slots.length - 1;
    m.click(`debug-force-slot-${last}`);
    expect(pressed(m, `debug-force-slot-${last}`)).toBe('true');
    m.closePanel();
    const coins = m.session.marbleModel().coins;
    push(m);
    expect(simulateShot).toHaveBeenCalledWith(last, expect.anything());
    land(m);
    expect(m.session.marbleModel().coins).toBe(coins + m.balance.marbleMachine.slots[last]!.amount!);
    m.openPanel();
    expect(pressed(m, `debug-force-slot-${last}`)).toBe('false');
  });
  it('DBG-R3 a save change while a marble is in the air does not show the coins it has already won', () => {
    const m = ready(), last = m.balance.marbleMachine.slots.length - 1;
    m.click(`debug-force-slot-${last}`);
    m.closePanel();
    const shown = q(m.root, 'marble-coins')?.textContent;
    push(m);
    m.openPanel();
    m.click('debug-marbles');
    m.closePanel();
    m.clock.advance(16);
    expect(q(m.root, 'marble-coins')?.textContent).toBe(shown);
    land(m);
    m.clock.advance(5000);
    expect(q(m.root, 'marble-coins')?.textContent).toContain(String(m.session.marbleModel().coins));
    expect(q(m.root, 'marble-coins')?.textContent).not.toBe(shown);
  });
  it('MM-R54 a second tap clears the choice', () => {
    const m = ready();
    m.click('debug-force-slot-0');
    m.click('debug-force-slot-0');
    expect(pressed(m, 'debug-force-slot-0')).toBe('false');
  });
  it('MM-R54 a new skin opens the reveal', () => {
    const m = ready();
    m.click('debug-force-egg-common');
    m.closePanel();
    push(m);
    land(m);
    expect(q(m.root, 'marble-reveal')).not.toBeNull();
    expect(m.session.save().ownedSkins.length).toBeGreaterThan(1);
  });
  it('MM-R54 the choice for the next marble does not outlive the Marble screen; the odds do', () => {
    const m = mount(), token = m.mountMarble();
    m.openPanel();
    m.click('debug-marbles');
    m.click('debug-odds-all');
    m.click('debug-force-slot-0');
    m.closePanel();
    m.host.close(token);
    expect(shootMany(m, 1)).toEqual([2]);
  });
  it('MM-R54 the trial rolls show every pocket and the eggs, and save nothing; clear pity zeroes it', () => {
    const m = ready();
    const before = JSON.stringify(m.session.save());
    m.click('debug-roll');
    expect(DEBUG_ROLLS).toBe(1000);
    expect(m.root.querySelectorAll('[data-qa^="debug-odds-row-"]')).toHaveLength(m.balance.marbleMachine.slots.length);
    expect(q(m.root, 'debug-odds-eggs')?.textContent).toMatch(/skins, .* packs, .* coins .*green .*pity/);
    expect(JSON.stringify(m.session.save())).toBe(before);
    m.click('debug-force-slot-0');
    m.session.shoot();
    expect(m.session.save().pity).toBeGreaterThan(0);
    m.click('debug-clear-pity');
    expect(m.session.save().pity).toBe(0);
  });
});

describe('DBG-R10 the run and the views', () => {
  it('MEC-003-R21 the start level is set here; it begins with the one of the address', () => {
    const m = mount('?debug=1&level=12');
    const plan = m.registry.get('planRun') as RunPlanner;
    m.openPanel();
    expect(q(m.root, 'debug-start-level')!.textContent).toBe('L12');
    m.click('debug-start-up5');
    m.click('debug-start-down');
    expect(plan({ level: 1, from: 'home' })).toEqual({ level: 16, unranked: true });
    for (let i = 0; i < 4; i++) m.click('debug-start-down5');
    expect(q(m.root, 'debug-start-level')!.textContent).toBe('own');
    expect(plan({ level: 3, from: 'home' })).toEqual({ level: 3, unranked: false });
    for (let i = 0; i < 9; i++) m.click('debug-start-up5');
    expect(plan({ level: 1, from: 'home' }).level).toBe(m.balance.level.maxLevel);
  });
  it('MEC-003-R21 the level jumps work in a run only, and close the panel', () => {
    const m = mount();
    const skip = vi.spyOn(m.session, 'skipTo').mockImplementation(() => true);
    m.openPanel();
    expect((q(m.root, 'debug-next') as HTMLButtonElement).disabled).toBe(true);
    m.closePanel();
    m.active.add('Game').add('Hud');
    m.openPanel();
    m.click('debug-next');
    expect(skip.mock.calls).toEqual([[5]]);
    expect(q(m.root, 'debug-cover')!.hidden).toBe(true);
    expect(m.paused.size).toBe(0);
  });
  it('RIG-BOARD-R12 the FPS line is off until it is asked for, and is remembered', () => {
    const m = mount();
    m.openPanel();
    expect(pressed(m, 'debug-fps')).toBe('false');
    m.click('debug-fps');
    expect(pressed(m, 'debug-fps')).toBe('true');
    expect(m.store.get('mango-snake.debug.fps')).toBe('1');
  });
  it('D3-R7b sharpness and test views load the game again with their query; debug stays on', () => {
    const m = mount('?debug=1&motion=off');
    m.openPanel();
    expect([pressed(m, 'debug-motion'), pressed(m, 'debug-res-auto')]).toEqual(['true', 'true']);
    m.click('debug-res-1.5');
    expect(m.location.search).toBe('?debug=1&motion=off&res=1.5');
    expect(withQuery('?debug=1&motion=off', 'motion', null)).toBe('?debug=1');
    expect(withQuery('', 'res', '1')).toBe('?debug=1&res=1');
  });
});
