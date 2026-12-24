// The DOM overlays of a run as the HUD asks for them (countdown, Pause, clearing), and the timer that takes "go" off again.
import type Phaser from 'phaser';
import type { SimSnapshot } from '../../core';
import type { GameBalance } from '../config/gameBalance';
import { MOTION } from '../dom/motionTokens';
import type { PauseHandlers, UiBridge } from '../dom/uiBridge';
import { t } from '../text';
import { countdownCard, pauseView } from './overlayModel';

export class RunOverlays {
  private goTimer?: Phaser.Time.TimerEvent;

  constructor(private readonly scene: Phaser.Scene, private readonly overlays: UiBridge['overlays'],
    private readonly balance: GameBalance) {}

  /** A countdown digit; a run that has not started yet (`fresh`) may add the checkpoint card. */
  digit(n: number, snapshot: Readonly<SimSnapshot> | null, fresh: boolean): void {
    this.cancelGo();
    const card = snapshot ? countdownCard(snapshot, fresh, this.balance, t) : null;
    this.overlays.countdown(n, card);
  }

  /** MEC-001-R2 "go" stays up for a moment. */
  go(): void {
    this.cancelGo();
    this.overlays.countdown('go', null);
    this.goTimer = this.scene.time.delayedCall(MOTION.countdownGoMs, () => this.overlays.countdown(null, null));
  }

  clearCountdown(): void {
    this.cancelGo();
    this.overlays.countdown(null, null);
  }

  closePause(): void {
    this.cancelGo();
    this.overlays.hidePause();
    this.overlays.countdown(null, null);
  }

  showPause(at: Parameters<typeof pauseView>[0], press: PauseHandlers): void {
    this.overlays.showPause(pauseView(at, t), press);
  }

  hideAll(): void {
    this.overlays.hideAll();
  }

  /** Safe to call with no timer pending. */
  cancelGo(): void {
    this.goTimer?.remove();
  }
}
