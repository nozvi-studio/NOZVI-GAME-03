// MEC-003-R21 "+1" and "Key" jump through the normal level-up path; the run becomes unranked.
import type Phaser from 'phaser';
import { nextKeyLevel } from '../core';
import type { GameBalance } from '../game/config/gameBalance';
import { d3, d3Height, d3m } from '../game/ui/layout';
import { pillButton } from '../game/ui/widgets';
import { debugRects } from './hudRects';

export interface DebugRun {
  /** MEC-007-R15 a tap counts only while the run takes input. */
  acceptsInput(): boolean;
  level(): number | undefined;
  skipTo(level: number): void;
}

type Pill = ReturnType<typeof pillButton>;

export class DebugButtons {
  private readonly key: Pill;
  private readonly next: Pill;

  constructor(scene: Phaser.Scene, private readonly balance: GameBalance, private readonly run: DebugRun) {
    const r = debugRects(d3Height()); // bottom corners
    this.key = this.button(scene, r.key, 'Key ▶', 'debug-key', true);
    this.next = this.button(scene, r.next, '+1', 'debug-next', false);
  }

  /** Each button shows only while there is a level to jump to. */
  refresh(level: number): void {
    this.next.c.setVisible(level < this.balance.level.maxLevel);
    this.key.c.setVisible(nextKeyLevel(level, this.balance) !== null);
  }

  private button(scene: Phaser.Scene, b: { x: number; y: number; w: number; h: number }, text: string, name: string, key: boolean): Pill {
    return pillButton(scene, d3(b.x + b.w / 2), d3(b.y + b.h / 2), d3m(b.w), d3m(b.h), text, name, () => this.skip(key), 'cream');
  }

  private skip(key: boolean): void {
    if (!this.run.acceptsInput()) return;
    const cur = this.run.level();
    if (cur === undefined) return;
    const to = key ? nextKeyLevel(cur, this.balance) : cur + 1;
    if (to !== null && to <= this.balance.level.maxLevel) this.run.skipTo(to);
  }
}
