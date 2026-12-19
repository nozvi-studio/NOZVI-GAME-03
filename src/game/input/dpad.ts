import type Phaser from 'phaser';
import type { Dir } from '../../core';
import { D3_RUN } from '../hud/d3HudLayout';
import { TOKENS, toInt } from '../uiTokens';
import { d3, ui } from '../ui/layout';
import { hostOf, lipPx, skinTexture } from '../ui/skin';
import { dpadSector } from './dpadSlide';
import { dpadStyle, type DpadState } from './dpadStyle';

export interface DpadRect { x: number; y: number; w: number; h: number }
export interface DpadKeys { up: DpadRect; left: DpadRect; right: DpadRect; down: DpadRect }
interface PadPointer { id: number; x: number; y: number }
const DIRECTIONS: { name: keyof DpadKeys; dir: Dir }[] = [
  { name: 'up', dir: { x: 0, y: -1 } }, { name: 'left', dir: { x: -1, y: 0 } },
  { name: 'right', dir: { x: 1, y: 0 } }, { name: 'down', dir: { x: 0, y: 1 } },
];
// Mockup px of the chevron drawing (GameDpadD2); the face is the light `round` skin (D3-R9).
// DPAD-R2 the chevron grows with the key: `icon` is drawn for a `baseKey` mockup-px key.
const M = { icon: 26, iconBox: 24, baseKey: 50, stroke: 3, back: 3, side: 5, tip: 2, glow: 4, glowGap: 2, press: 0.94 } as const;
const same = (a: Dir | null, b: Dir | null): boolean => !!a && !!b && a.x === b.x && a.y === b.y;
const crossBox = (k: DpadKeys): DpadRect => ({ x: k.left.x, y: k.up.y, w: k.right.x + k.right.w - k.left.x, h: k.down.y + k.down.h - k.up.y });

// D3-R9 D-pad: four round light keys placed in canvas-px rects; buffered heading, reverse hint; place() re-places them (R4).
// DPAD-R3/R4 one zone under the keys covers the whole cross (gaps included, so swipes and double-taps never start there);
// a press turns toward the finger's key and, while held, sliding into another key turns once per key change.
// `onTurn(dir, slide)`: slide is true for a turn made by sliding.
export function createDpad(scene: Phaser.Scene, keys: DpadKeys, onTurn: (d: Dir, slide: boolean) => void):
  { setHeading(d: Dir): void; setVisible(v: boolean): void; place(keys: DpadKeys): void } {
  const host = hostOf(scene), unit = ui(1);
  let r = keys.up.w / 2, box = crossBox(keys);
  let active: number | null = null, last: Dir | null = null;
  const centre = (k: DpadRect): { x: number; y: number } => ({ x: k.x + k.w / 2, y: k.y + k.h / 2 });
  const zone = scene.add.zone(box.x + box.w / 2, box.y + box.h / 2, box.w, box.h).setName('dpad-zone').setInteractive();
  const buttons = DIRECTIONS.map(({ name, dir }) => {
    const rect = keys[name], d = rect.w, c = centre(rect);
    const lip = scene.add.image(0, lipPx('round', 'light', unit), skinTexture(host, 'round', 'light', d, d, 'lip', unit));
    const face = scene.add.image(0, 0, skinTexture(host, 'round', 'light', d, d, 'rest', unit));
    const g = scene.add.graphics();
    const button = scene.add.container(c.x, c.y, [lip, face, g])
      .setName(`dpad-${name}`).setSize(d, d).setInteractive({ useHandCursor: true });
    button.on('pointerdown', (p?: PadPointer) => { press(dir, false); if (p) active = p.id; });
    const release = (): void => { button.setScale(1); };
    button.on('pointerup', release); button.on('pointerout', release);
    return { button, g, dir, name, state: 'idle' as DpadState };
  });
  // DPAD-R4 the pressed key follows the finger; a turn fires only when the key under the finger changes.
  const press = (d: Dir, slide: boolean): void => {
    for (const b of buttons) b.button.setScale(same(b.dir, d) ? M.press : 1);
    last = d; onTurn(d, slide);
  };
  const sectorAt = (p: PadPointer): Dir | null => dpadSector(p.x - (box.x + box.w / 2), p.y - (box.y + box.h / 2), D3_RUN.dpad.dead * 2 * r);
  zone.on('pointerdown', (p: PadPointer) => { active = p.id; last = null; const d = sectorAt(p); if (d) press(d, false); });
  const move = (p: PadPointer): void => {
    if (p.id !== active) return;
    const d = sectorAt(p);
    if (d && !same(d, last)) press(d, true);
  };
  const up = (p: PadPointer): void => {
    if (p.id !== active) return;
    active = null; last = null; for (const b of buttons) b.button.setScale(1);
  };
  scene.input.on('pointermove', move); scene.input.on('pointerup', up); scene.input.on('pointerupoutside', up);
  scene.events?.once?.('shutdown', () => { scene.input.off('pointermove', move); scene.input.off('pointerup', up); scene.input.off('pointerupoutside', up); });
  const paint = (g: Phaser.GameObjects.Graphics, d: Dir, state: DpadState): void => {
    const p = { x: -d.y, y: d.x }, st = dpadStyle(state), k = ui(M.icon) / M.iconBox * Math.max(1, (2 * r) / d3(M.baseKey));
    g.clear();
    if (st.glow) g.lineStyle(ui(M.glow), toInt(TOKENS.hud.glow), TOKENS.hud.glowAlpha).strokeCircle(0, 0, r + ui(M.glowGap));
    g.lineStyle(M.stroke * k, toInt(TOKENS.text.primary)).beginPath()
      .moveTo((-M.back * d.x + M.side * p.x) * k, (-M.back * d.y + M.side * p.y) * k).lineTo(M.tip * d.x * k, M.tip * d.y * k)
      .lineTo((-M.back * d.x - M.side * p.x) * k, (-M.back * d.y - M.side * p.y) * k).strokePath();
  };
  for (const b of buttons) paint(b.g, b.dir, 'idle');
  return {
    setHeading: d => {
      for (const b of buttons) {
        const heading = b.dir.x === d.x && b.dir.y === d.y, blocked = b.dir.x === -d.x && b.dir.y === -d.y;
        b.state = heading ? 'heading' : blocked ? 'blocked' : 'idle';
        b.button.setAlpha(dpadStyle(b.state).alpha); paint(b.g, b.dir, b.state);
      }
    },
    setVisible: v => {
      for (const { button } of buttons) { button.setVisible(v); if (button.input) button.input.enabled = v; }
      zone.setVisible(v); if (zone.input) zone.input.enabled = v;
      if (!v) { active = null; last = null; }
    },
    place: next => {
      r = next.up.w / 2; box = crossBox(next);
      zone.setPosition(box.x + box.w / 2, box.y + box.h / 2).setSize(box.w, box.h);
      for (const b of buttons) { const c = centre(next[b.name]); b.button.setPosition(c.x, c.y); paint(b.g, b.dir, b.state); }
    },
  };
}
