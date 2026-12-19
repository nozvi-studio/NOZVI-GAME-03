// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import terrain from '../../config/terrain.json';

const flush = () => new Promise(r => setTimeout(r, 0));
const cell = (x: number, y: number) => document.querySelector<HTMLElement>(`#grid .c[data-x="${x}"][data-y="${y}"]`)!;
const press = (x: number, y: number, button = 0) => {
  cell(x, y).dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
  cell(x, y).dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button }));
  cell(x, y).dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button }));
  cell(x, y).dispatchEvent(new MouseEvent('click', { bubbles: true, button }));
};

it('BPE-R3/R4 left mouse places the stamp (hover must not rebuild the grid), right mouse erases one cell', async () => {
  document.body.innerHTML = '<header id="top"></header><aside id="palette"></aside><div id="grid"></div><p id="hint"></p><aside id="issues"></aside>';
  vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, json: async () => (url.includes('terrain') ? structuredClone(terrain) : []) })));
  vi.stubGlobal('confirm', () => false);
  await import('../../tools/blueprint-editor/editor');
  await flush(); await flush();
  const before = cell(4, 4);
  cell(4, 4).dispatchEvent(new MouseEvent('mouseenter'));  // the old handler rebuilt the grid here
  cell(4, 4).dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
  expect(cell(4, 4)).toBe(before);                         // hover keeps the same element
  expect(cell(4, 4).classList.contains('ghost')).toBe(true);
  press(4, 4);                                             // default tool: Rock 1 cell, stage 1
  expect(cell(4, 4).textContent).toBe('R1');
  press(4, 4, 2);
  expect(cell(4, 4).textContent).toBe('');
  vi.unstubAllGlobals();
});
