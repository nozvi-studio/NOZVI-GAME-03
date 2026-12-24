// MEC-003-R21 RIG-BOARD-R12 in-run overlays, laid over the Game and Hud scenes through their lifecycle events.
import type Phaser from 'phaser';
import type { SimSnapshot } from '../core';
import type { GameBalance } from '../game/config/gameBalance';
import type { FlowState } from '../game/flow/runFlow';
import { acceptSkillInput } from '../game/input/skillKeys';
import { BOARD } from '../game/layout';
import type { Session } from '../session';
import { FPS_REFRESH_MS } from './config';
import { DebugButtons } from './DebugButtons';

/** What the overlays read from the running GameScene. */
export interface BoardScene extends Phaser.Scene {
  flow: FlowState;
  snapshot(): SimSnapshot | null;
  rigStats(): { hazards: number; board: number; fallbacks: number };
}

/** "+1" / "Key" on the Hud scene, above its views. */
export function attachSkipButtons(hud: Phaser.Scene, board: () => BoardScene): void {
  let buttons: DebugButtons | null = null;
  const refresh = (): void => {
    const s = board().snapshot();
    if (s) buttons?.refresh(s.level);
  };
  hud.events.on('create', () => {
    buttons = new DebugButtons(hud, hud.registry.get('balance') as GameBalance, {
      acceptsInput: () => acceptSkillInput(board().flow.status),
      level: () => board().snapshot()?.level,
      skipTo: level => { (hud.registry.get('session') as Session).skipTo(level); },
    });
    refresh();
  });
  hud.events.on('postupdate', refresh);
  hud.events.on('shutdown', () => { buttons = null; }); // the scene destroys the objects
}

/** FPS and rig counts in the board's top left corner. */
export function attachFpsReadout(scene: BoardScene): void {
  let text: Phaser.GameObjects.Text | null = null;
  let shownAt = 0;
  scene.events.on('create', () => {
    shownAt = 0;
    const style = { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff', backgroundColor: '#000000aa' };
    text = scene.add.text(BOARD.x + 4, BOARD.y + 4, '', style)
      .setDepth(10000).setName('debug-fps');
  });
  scene.events.on('postupdate', (time: number) => {
    if (!text || time - shownAt < FPS_REFRESH_MS) return;
    shownAt = time;
    const { hazards, board, fallbacks } = scene.rigStats();
    text.setText(`${Math.round(scene.game.loop.actualFps)} fps · ${hazards} rigs · ${board}/${fallbacks} board`);
  });
  scene.events.on('shutdown', () => { text = null; });
}
