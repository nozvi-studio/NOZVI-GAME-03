import { afterEach, expect, it, vi } from 'vitest';
import type { GameScene } from '../../src/game/scenes/GameScene';
import type Phaser from 'phaser';
import { bindSwipe, type SwipeOptions } from '../../src/game/input/swipe';
import { setRenderScale } from '../../src/game/layout';
import { inBoard } from '../../src/game/render/steerFxModel';
import { loadBalance } from '../support/balance';
import { DrawObject, sceneHarness, Signals } from '../support/scene';

vi.mock('phaser', () => ({ default: { Scenes: { Events: { SHUTDOWN: 'shutdown' } } } }));
afterEach(() => { setRenderScale(1); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
function setup(opts: SwipeOptions = {}) {
  const h = sceneHarness(), browser = new Signals(), canvas = new Signals(), turns: number[][] = [];
  vi.stubGlobal('window', { addEventListener: browser.on.bind(browser), removeEventListener: browser.off.bind(browser) });
  const trailPoint = vi.fn(), trailEnd = vi.fn();
  const game = Object.assign(h.scene, { trailPoint, trailEnd, balance: loadBalance(), scale: { displayScale: { x: 1 } },
    turn: (x: number, y: number) => turns.push([x, y]),
    game: { canvas: { addEventListener: canvas.on.bind(canvas), removeEventListener: canvas.off.bind(canvas),
      getBoundingClientRect: () => ({ left: 0, width: 400 }) } } });
  const board = new DrawObject();
  bindSwipe(game as unknown as GameScene, board as unknown as Phaser.GameObjects.Zone, opts);
  return { ...h, browser, board, turns, trailPoint, trailEnd };
}
it('GDD-13 releasing a board swipe over a HUD button cannot leave mouse hover turning', () => {
  const h = setup(), pointer = { id: 0, identifier: 0, event: { clientX: 100, clientY: 100 } };
  h.board.emit('pointerdown', pointer);
  h.scene.input.emit('pointermove', { ...pointer, event: { clientX: 130, clientY: 100 } });
  expect(h.turns).toEqual([[1, 0]]);
  // HUD captures Phaser pointerup: only the native release reaches the swipe adapter.
  h.browser.emit('mouseup', {});
  h.scene.input.emit('pointermove', { ...pointer, event: { clientX: 180, clientY: 100 } });
  expect(h.turns).toEqual([[1, 0]]);
});
it('GDD-13 native touch release tracks the active finger and shutdown removes its listeners', () => {
  const h = setup();
  const pointer = (identifier: number, x: number) => ({ id: 1, identifier,
    event: { changedTouches: [{ identifier, clientX: x, clientY: 100 }] } });
  h.board.emit('pointerdown', pointer(7, 100));
  h.browser.emit('touchend', { changedTouches: [{ identifier: 9 }] });
  h.scene.input.emit('pointermove', pointer(7, 130)); expect(h.turns).toEqual([[1, 0]]);
  h.browser.emit('touchend', { changedTouches: [{ identifier: 7 }] });
  h.board.emit('pointerdown', pointer(8, 200));
  h.scene.input.emit('pointermove', pointer(8, 200)); expect(h.turns).toEqual([[1, 0]]);
  h.scene.events.emit('shutdown'); h.browser.emit('touchend', { changedTouches: [{ identifier: 8 }] });
  h.scene.input.emit('pointermove', pointer(8, 250)); expect(h.turns).toEqual([[1, 0]]);
});
it('D3-R25 a board swipe reports every move point and ends the trail on release', () => {
  const h = setup(), pointer = { id: 0, identifier: 0, x: 1, y: 2, event: { clientX: 100, clientY: 100 } };
  h.board.emit('pointerdown', pointer);
  h.scene.input.emit('pointermove', { ...pointer, event: { clientX: 105, clientY: 100 } });
  h.scene.input.emit('pointermove', { ...pointer, event: { clientX: 110, clientY: 100 } });
  h.scene.input.emit('pointerup', pointer);
  expect(h.trailPoint).toHaveBeenCalledTimes(2);
  expect(h.trailEnd).toHaveBeenCalledTimes(1);
});
it('D3-R25 moves without a board press report nothing', () => {
  const h = setup();
  h.scene.input.emit('pointermove', { id: 0, identifier: 0, x: 1, y: 2, event: { clientX: 100, clientY: 100 } });
  expect(h.trailPoint).not.toHaveBeenCalled();
});

// HUD-SKILL-R4 wiring: a held steering finger must not block a second finger's double-tap.
function tapRig() {
  let t = 0; vi.spyOn(performance, 'now').mockImplementation(() => t);
  const fired: number[] = [], zone = new DrawObject();
  const h = setup({ onDoubleTap: side => fired.push(side), tapZones: [zone as unknown as Phaser.GameObjects.Zone] });
  const touch = (id: number, x: number, y = 300) => ({ id, identifier: id + 10,
    event: { changedTouches: [{ identifier: id + 10, clientX: x, clientY: y }] } });
  const at = (ms: number) => { t = ms; };
  const tap = (id: number, x: number, ms: number) => {
    at(ms); h.board.emit('pointerdown', touch(id, x)); at(ms + 50); h.scene.input.emit('pointerup', touch(id, x));
  };
  const steer = (x: number, ms: number) => { at(ms); h.scene.input.emit('pointermove', touch(1, x)); };
  return { ...h, fired, zone, touch, at, tap, steer };
}
it('HUD-SKILL-R4 a second finger double-taps while the first finger holds and steers', () => {
  const r = tapRig();
  r.at(0); r.board.emit('pointerdown', r.touch(1, 300)); r.steer(340, 10);
  r.tap(2, 100, 200); r.steer(380, 260); r.tap(2, 100, 380);
  expect(r.turns).toEqual([[1, 0], [1, 0]]);
  expect(r.fired).toEqual([0]);
});
it('HUD-SKILL-R4 the swiping finger never completes a double-tap, and a tap right after a turn is guarded', () => {
  const r = tapRig();
  r.tap(1, 300, 0); r.at(100); r.board.emit('pointerdown', r.touch(1, 300)); r.steer(340, 120);
  r.at(150); r.scene.input.emit('pointerup', r.touch(1, 340));
  expect(r.fired).toEqual([]);
  r.at(1000); r.board.emit('pointerdown', r.touch(1, 300)); r.steer(340, 1010);
  r.tap(2, 100, 1020); r.tap(2, 100, 1100); // second release at 1150 is within turnGuardMs of the 1010 turn
  expect(r.turns).toEqual([[1, 0], [1, 0]]);
  expect(r.fired).toEqual([]);
});
it('HUD-SKILL-R4 native mouseup / touchend complete a tap when the HUD swallows the Phaser release', () => {
  const r = tapRig();
  const mouse = { id: 0, identifier: 0, event: { clientX: 300, clientY: 300 } };
  r.at(0); r.zone.emit('pointerdown', mouse); r.at(40); r.browser.emit('mouseup', { clientX: 300, clientY: 300 });
  r.at(150); r.zone.emit('pointerdown', mouse); r.at(190); r.browser.emit('mouseup', { clientX: 300, clientY: 300 });
  expect(r.fired).toEqual([1]);
  const end = (x: number) => ({ type: 'touchend', changedTouches: [{ identifier: 12, clientX: x, clientY: 300 }] });
  r.at(1000); r.board.emit('pointerdown', r.touch(2, 100)); r.at(1040); r.browser.emit('touchend', end(100));
  r.at(1150); r.board.emit('pointerdown', r.touch(2, 100)); r.at(1190); r.browser.emit('touchend', end(100));
  expect(r.fired).toEqual([1, 0]);
});
it('HUD-SKILL-R4 swipes starting in the below-board zone steer the snake and never fire a double-tap, while stationary double-taps still fire', () => {
  let t = 0; vi.spyOn(performance, 'now').mockImplementation(() => t);
  const fired: number[] = [], below = new DrawObject();
  const h = setup({ onDoubleTap: side => fired.push(side), swipeZones: [below as unknown as Phaser.GameObjects.Zone] });
  const touch = (id: number, x: number, y: number) => ({ id, identifier: id + 20, x, y,
    event: { changedTouches: [{ identifier: id + 20, clientX: x, clientY: y }] } });
  // Swipe right starting below the board: turns right, no double-tap.
  t = 0; below.emit('pointerdown', touch(1, 100, 600));
  t = 20; h.scene.input.emit('pointermove', touch(1, 140, 600));
  t = 40; h.scene.input.emit('pointerup', touch(1, 140, 600));
  expect(h.turns).toEqual([[1, 0]]);
  expect(fired).toEqual([]);
  // Stationary double-tap on right half below the board: fires slot 1, no extra turn.
  t = 500; below.emit('pointerdown', touch(2, 300, 600));
  t = 540; h.scene.input.emit('pointerup', touch(2, 300, 600));
  t = 640; below.emit('pointerdown', touch(2, 300, 600));
  t = 680; h.scene.input.emit('pointerup', touch(2, 300, 600));
  expect(h.turns).toEqual([[1, 0]]);
  expect(fired).toEqual([1]);
  // Shutdown detaches below-board listener too.
  h.scene.events.emit('shutdown');
  t = 1000; below.emit('pointerdown', touch(3, 100, 600));
  t = 1020; h.scene.input.emit('pointermove', touch(3, 150, 600));
  expect(h.turns).toEqual([[1, 0]]);
});
it('HUD-SKILL-R4 inBoard skips steer trail points outside the board rect', () => {
  const b = { x: 15, y: 186, size: 510 };
  expect(inBoard(100, 300, b)).toBe(true);
  expect(inBoard(15, 186, b)).toBe(true);
  expect(inBoard(525, 696, b)).toBe(true);
  expect(inBoard(100, 750, b)).toBe(false); // below the board
  expect(inBoard(100, 100, b)).toBe(false); // above the board
  expect(inBoard(5, 300, b)).toBe(false);   // left of the board
});
it('D3-R7b on a sharper canvas the trail and the swipe distance stay the same', () => {
  setRenderScale(2);
  const h = setup(), pointer = { id: 0, identifier: 0, x: 200, y: 400, event: { clientX: 100, clientY: 100 } };
  (h.scene as unknown as { scale: { displayScale: { x: number } } }).scale.displayScale.x = 2; // canvas px per CSS px doubles with the canvas
  h.board.emit('pointerdown', pointer);
  for (let x = 101; x < 130 && h.turns.length === 0; x++) h.scene.input.emit('pointermove', { ...pointer, event: { clientX: x, clientY: 100 } });
  expect(h.trailPoint).toHaveBeenCalledWith(100, 200);
  setRenderScale(1);
  const plain = setup();
  plain.board.emit('pointerdown', pointer);
  for (let x = 101; x < 130 && plain.turns.length === 0; x++) plain.scene.input.emit('pointermove', { ...pointer, event: { clientX: x, clientY: 100 } });
  expect(h.trailPoint.mock.calls.length).toBe(plain.trailPoint.mock.calls.length);
});
