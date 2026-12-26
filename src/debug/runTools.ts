// MEC-003-R21 RIG-BOARD-R12 the running game: level jumps, a stop while the panel is open, and the FPS line on the board.
import type Phaser from 'phaser';
import { nextKeyLevel, type Balance, type SimSnapshot } from '../core';
import type { FlowState } from '../game/flow/runFlow';
import { acceptSkillInput } from '../game/input/skillKeys';
import { BOARD } from '../game/layout';
import type { Session } from '../session';
import { FPS_REFRESH_MS } from './config';

/** What the tools read from the running GameScene. */
export interface BoardScene extends Phaser.Scene {
  flow: FlowState;
  snapshot(): SimSnapshot | null;
  rigStats(): { hazards: number; board: number; fallbacks: number };
}

export interface RunTools {
  /** MEC-007-R15 a jump counts only while the run takes input and there is a level to jump to. */
  canSkip(key: boolean): boolean;
  /** Through the normal level-up path; the run becomes unranked. */
  skip(key: boolean): void;
  /** The run stands still under the panel. */
  freeze(): void;
  thaw(): void;
}

const RUN_SCENES = ['Game', 'Hud'];

export function createRunTools(game: Phaser.Game, balance: Balance, session: () => Session | undefined): RunTools {
  let frozen: string[] = [];
  const target = (key: boolean): number | null => {
    const live = game.scene.isActive('Game') || frozen.includes('Game');
    const board = game.scene.getScene('Game') as BoardScene | null;
    const level = live && board && acceptSkillInput(board.flow.status) ? board.snapshot()?.level : undefined;
    if (level === undefined) return null;
    const to = key ? nextKeyLevel(level, balance) : level + 1;
    return to !== null && to <= balance.level.maxLevel ? to : null;
  };
  return {
    canSkip: key => target(key) !== null,
    skip: key => {
      const to = target(key);
      if (to !== null) session()?.skipTo(to);
    },
    freeze: () => {
      if (frozen.length > 0) return;
      frozen = RUN_SCENES.filter(key => game.scene.isActive(key));
      for (const key of frozen) game.scene.pause(key);
    },
    thaw: () => {
      for (const key of frozen) if (game.scene.isPaused(key)) game.scene.resume(key);
      frozen = [];
    },
  };
}

/** FPS and rig counts in the board's top left corner, while `on`. */
export function attachFpsReadout(scene: BoardScene, on: () => boolean): void {
  let text: Phaser.GameObjects.Text | null = null;
  let shownAt = 0;
  scene.events.on('create', () => {
    shownAt = 0;
    const style = { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff', backgroundColor: '#000000aa' };
    text = scene.add.text(BOARD.x + 4, BOARD.y + 4, '', style)
      .setDepth(10000).setName('debug-fps').setVisible(on());
  });
  scene.events.on('postupdate', (time: number) => {
    if (!text) return;
    if (text.visible !== on()) text.setVisible(on());
    if (!on() || time - shownAt < FPS_REFRESH_MS) return;
    shownAt = time;
    const { hazards, board, fallbacks } = scene.rigStats();
    text.setText(`${Math.round(scene.game.loop.actualFps)} fps · ${hazards} rigs · ${board}/${fallbacks} board`);
  });
  scene.events.on('shutdown', () => { text = null; });
}
