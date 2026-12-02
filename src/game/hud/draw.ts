import type Phaser from 'phaser';
import { FONT_UI } from '../uiTokens';
import { ui } from '../ui/layout';

export function hudLabel(scene: Phaser.Scene, x: number, y: number, text: string, sizeMock: number, color: string,
  weight: 700 | 800 | 900 = 800, name = ''): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, { fontFamily: FONT_UI, fontSize: `${ui(sizeMock)}px`, fontStyle: String(weight), color }).setName(name);
}
