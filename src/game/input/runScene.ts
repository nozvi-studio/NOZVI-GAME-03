import type Phaser from 'phaser';
import type { Step } from '../../core';
import type { GameBalance } from '../config/gameBalance';
import type { FlowKeyCode } from './keyMap';

/** What keyboard and swipe need from the scene that runs the game (GDD-13); GameScene is one. */
export interface RunScene extends Phaser.Scene {
  readonly balance: GameBalance;
  turn(dx: Step, dy: Step): void;
  flowKey(code: FlowKeyCode): void;
  trailPoint(x: number, y: number): void;
  trailEnd(): void;
}
