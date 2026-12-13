// src/game/juice/JuicePlayer.ts - thin player: one mapJuice call per event, then plays the cue (P3a-R1..R9). No Phaser import.
import type { Balance, BoardSize } from '../../core';
import type { Synth } from '../audio/synth';
import { getAudioEngine } from '../audio/engine';
import { pickDeathLine } from './deathLine';
import { dedupeBumps, deathTimeline, inputGrids, mapJuice } from './juiceMap';
import type { BoardVisual, JuiceInput, Pt, ScreenVisual } from './types';

/** GRID-R3 `grid` = the grid the visuals' cell coordinates are on (undefined = the board's current grid). */
export interface BoardFxSink { playBoardFx(list: readonly BoardVisual[], grid?: BoardSize): void }
export interface ScreenSink { play(v: ScreenVisual): void }
/** GAMEOVER-R5 'again' = quick restart, 'results' (default) = Results screen. */
export type DeathExit = 'again' | 'results';
export interface DeathCardView { show(line: string): void; armSkip(onSkip: (exit?: DeathExit) => void): void; destroy(): void }
export interface JuiceDeps {
  balance: Balance; synth: Pick<Synth, 'play' | 'buzz'>;
  board: BoardFxSink; screen: ScreenSink;
  settings: () => { sound: boolean; haptics: boolean };
  reduced: () => boolean;
  /** MOT-3-R8 snake head in cell coords, read only when a run is won (HudScene backs it with the Game snapshot). */
  headCell?: () => Pt | null;
  seed: () => number;
  makeCard: () => DeathCardView;
  later: (ms: number, fn: () => void) => { remove(): void };
  onDone: (exit: DeathExit) => void;
  /** ANIM-HAZ-RIG-R8 extra ms before the Game Over card so a hazard hit animation can play first (0 = none). */
  deathHoldMs?: (cause: Parameters<typeof pickDeathLine>[0]) => number;
  /** GRID-R3 current grid (the Game snapshot's board); undefined = balance.board. */
  grid?: () => BoardSize;
}

export class JuicePlayer {
  private timers: { remove(): void }[] = [];
  private dying = false;
  private done = false;
  private card: DeathCardView | null = null;
  private shieldSlot: 0 | 1 | null = null;
  constructor(private d: JuiceDeps) {}

  handle(ev: JuiceInput): void { this.handleBatch([ev]); }

  /**
   * P3a-R1..R9: play every cue of the batch in order, but buzz once with the LAST haptic: navigator.vibrate cancels
   * the running pattern, so a checkpoint buzz right after the level-up pattern would otherwise erase it.
   */
  handleBatch(list: readonly JuiceInput[]): void {
    if (this.done) return;
    const s = this.d.settings(), reduced = this.d.reduced();
    let haptic: number | number[] | null = null, dying: Parameters<typeof pickDeathLine>[0] | null = null;
    const screens: ScreenVisual[] = [];
    const grids = inputGrids(list, this.d.grid?.() ?? this.d.balance.board); // GRID-R3 old-grid events keep their grid
    for (const [i, ev] of list.entries()) {
      // AUD-R8 death fades gameplay before the die cue, even when SFX are muted.
      if (ev.type === 'died' && !this.dying && dying === null) getAudioEngine().died();
      const board = grids[i]!;
      const head = ev.type === 'runWon' ? this.d.headCell?.() ?? null : null; // only a win needs the head
      const cue = mapJuice(ev, { balance: this.d.balance, sound: s.sound, haptics: s.haptics, reduced, shieldSlot: this.shieldSlot, head, board });
      if (ev.type === 'skillUsed' && ev.skill === 'shield') this.shieldSlot = ev.slot; // MOT-3-R6 remembered for the later break
      for (const n of cue.sounds) this.d.synth.play(n);
      if (cue.haptic !== null) haptic = cue.haptic;
      if (cue.board.length) this.d.board.playBoardFx(cue.board, board);
      screens.push(...cue.screen);
      if (cue.death && !this.dying && dying === null) dying = cue.death.cause;
    }
    for (const v of dedupeBumps(screens)) this.d.screen.play(v); // MOT-3: one bump per HUD target per batch
    if (haptic !== null) this.d.synth.buzz(haptic);
    if (dying !== null) this.startDeath(dying);
  }

  /** P3a-R7: the HUD's run-over hook. Deaths are already scheduled by handle(); a win just waits the same total. */
  runOver(_won: boolean): void {
    if (this.dying || this.done) return;
    this.timers.push(this.d.later(deathTimeline(this.d.balance, this.d.reduced()).totalMs, () => this.finish()));
  }

  private startDeath(cause: Parameters<typeof pickDeathLine>[0]): void {
    this.dying = true;
    const tl = deathTimeline(this.d.balance, this.d.reduced());
    const line = pickDeathLine(cause, this.d.seed());
    const hold = Math.max(0, this.d.deathHoldMs?.(cause) ?? 0);
    this.timers.push(this.d.later(tl.cardInMs + hold, () => {
      this.card = this.d.makeCard(); this.card.show(line);
      this.timers.push(this.d.later(tl.skipLockMs, () => this.card?.armSkip(exit => this.finish(exit))));
    }));
    // Owner 2026-11-25: no auto-advance; the Game Over card waits for a tap.
  }
  private finish(exit: DeathExit = 'results'): void {
    if (this.done) return;
    this.destroy(); this.d.onDone(exit);
  }
  destroy(): void {
    this.done = true;
    for (const t of this.timers) t.remove();
    this.timers = []; this.card?.destroy(); this.card = null;
  }
}
