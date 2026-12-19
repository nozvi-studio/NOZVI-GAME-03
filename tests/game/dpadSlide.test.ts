import { afterEach, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { boardRect, bottomPad, D3_RUN, d3HudLayout, dpadGap } from '../../src/game/hud/d3HudLayout';
import { createDpad } from '../../src/game/input/dpad';
import { dpadSector } from '../../src/game/input/dpadSlide';
import { d3 } from '../../src/game/ui/layout';
import { sceneHarness } from '../support/scene';

afterEach(() => vi.unstubAllGlobals());
const HM = [640, 700, 779, 800];

it('DPAD-R1 the D-pad sits centred in the space under the board, never pinned to the bottom', () => {
  for (const hm of HM) {
    const l = d3HudLayout(hm, true), p = l.dpad!, boardBottom = l.board.y + l.board.h;
    const top = p.up.y, bottom = p.down.y + p.down.h;
    const above = top - (boardBottom + D3_RUN.boardGap), below = hm - bottomPad(hm) - bottom; // SAFE-R3 pad
    expect(above, `${hm}`).toBeGreaterThanOrEqual(0); expect(below, `${hm}`).toBeGreaterThanOrEqual(0);
    expect(Math.abs(above - below), `${hm}`).toBeLessThanOrEqual(1);
  }
});

it('SAFE-R3 on tall canvases the D-pad keeps a gap under the board frame (keys shrink instead of touching it)', () => {
  expect(dpadGap(640)).toBe(0); // short screens unchanged
  for (const hm of [700, 735, 779, 800]) {
    const l = d3HudLayout(hm, true), above = l.dpad!.up.y - (l.board.y + l.board.h + D3_RUN.boardGap);
    expect(above, `${hm}`).toBeGreaterThanOrEqual(dpadGap(hm) - 1);
  }
  expect(dpadGap(735)).toBeGreaterThanOrEqual(12);
});

it('DPAD-R2 key size grows with the free space (50..68 board px) and never shrinks the board', () => {
  for (const hm of HM) {
    const on = d3HudLayout(hm, true), off = d3HudLayout(hm, false), k = on.dpad!.up.w;
    expect(k, `${hm}`).toBeGreaterThanOrEqual(D3_RUN.dpad.minKey); expect(k, `${hm}`).toBeLessThanOrEqual(D3_RUN.dpad.maxKey);
    expect(on.board).toEqual(off.board); expect(on.board.w).toBe(boardRect(hm).size);
    for (const key of [on.dpad!.up, on.dpad!.left, on.dpad!.right, on.dpad!.down]) { expect(key.w).toBe(k); expect(key.h).toBe(k); }
    expect(on.dpad!.left.x).toBeGreaterThanOrEqual(0); expect(on.dpad!.right.x + k).toBeLessThanOrEqual(360);
  }
  expect(d3HudLayout(640, true).dpad!.up.w).toBeGreaterThanOrEqual(50);
  expect(d3HudLayout(900, true).dpad!.up.w).toBe(D3_RUN.dpad.maxKey); // SAFE-R2/R3 the top offset and the frame gap use some of the space below 900
});

it('DPAD-R3 dpadSector picks the dominant axis and ignores the dead zone', () => {
  expect(dpadSector(0, -30, 10)).toEqual({ x: 0, y: -1 });
  expect(dpadSector(30, 5, 10)).toEqual({ x: 1, y: 0 });
  expect(dpadSector(-20, -25, 10)).toEqual({ x: 0, y: -1 });
  expect(dpadSector(-40, 12, 10)).toEqual({ x: -1, y: 0 });
  expect(dpadSector(4, 26, 10)).toEqual({ x: 0, y: 1 });
  expect(dpadSector(3, 3, 10)).toBeNull();
});

const keysAt = (hm: number) => {
  const p = d3HudLayout(hm, true).dpad!, px = (r: { x: number; y: number; w: number; h: number }) => ({ x: d3(r.x), y: d3(r.y), w: d3(r.w), h: d3(r.h) });
  return { up: px(p.up), left: px(p.left), right: px(p.right), down: px(p.down) };
};
const mid = (r: { x: number; y: number; w: number; h: number }) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

it('DPAD-R3/R4 one zone covers the cross; sliding into another key turns once per key change', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), keys = keysAt(780), turns: [unknown, boolean][] = [];
  createDpad(h.scene as unknown as Phaser.Scene, keys, (d, slide) => turns.push([d, slide]));
  const zone = h.find('dpad-zone'), at = (r: typeof keys.up, id = 1) => ({ id, ...mid(r) });
  expect(zone.input?.enabled).toBe(true);
  zone.emit('pointerdown', at(keys.left)); expect(turns).toEqual([[{ x: -1, y: 0 }, false]]);
  h.scene.input.emit('pointermove', at(keys.left)); expect(turns).toHaveLength(1);    // same key: no repeat
  h.scene.input.emit('pointermove', at(keys.up)); expect(turns.at(-1)).toEqual([{ x: 0, y: -1 }, true]);
  expect(h.find('dpad-up').scale).toBeLessThan(1); expect(h.find('dpad-left').scale).toBe(1); // pressed key follows the finger
  const c = { x: (keys.left.x + keys.right.x + keys.right.w) / 2, y: (keys.up.y + keys.down.y + keys.down.h) / 2 };
  h.scene.input.emit('pointermove', { id: 1, ...c }); expect(turns).toHaveLength(2);  // dead zone
  h.scene.input.emit('pointermove', at(keys.right, 2)); expect(turns).toHaveLength(2); // another finger
  h.scene.input.emit('pointermove', at(keys.right)); expect(turns.at(-1)).toEqual([{ x: 1, y: 0 }, true]);
  h.scene.input.emit('pointerup', { id: 1 }); expect(h.find('dpad-right').scale).toBe(1);
  h.scene.input.emit('pointermove', at(keys.down)); expect(turns).toHaveLength(3);    // released: no more turns
});

it('DPAD-R4 a press on a key also starts a slide; the zone hides with the pad', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), keys = keysAt(700), turns: unknown[] = [];
  const pad = createDpad(h.scene as unknown as Phaser.Scene, keys, d => turns.push(d));
  h.find('dpad-down').emit('pointerdown', { id: 3, ...mid(keys.down) });
  h.scene.input.emit('pointermove', { id: 3, ...mid(keys.left) });
  expect(turns).toEqual([{ x: 0, y: 1 }, { x: -1, y: 0 }]);
  pad.setVisible(false); expect(h.find('dpad-zone').input?.enabled).toBe(false);
  pad.setVisible(true); expect(h.find('dpad-zone').input?.enabled).toBe(true);
});
