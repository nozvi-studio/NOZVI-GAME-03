// AUD-R21 the sounds of bomb, storm ring and hedge follow what the board shows: a warning starts with its phase and ends with it.
// The blast and a rising hedge come from their events in `mapJuice`.
import type { BombView, ShrinkView, SimSnapshot } from '../../core';
import type { SfxName } from '../audio/synthVoice';
import type { FlowStatus } from '../flow/runFlow';
import { bombDigit } from '../render/blasts';
import { NearSounds } from './NearSounds';

export interface CuePlayer { play(name: SfxName, variant?: string): void; stop(name: SfxName): void }
const WARNINGS = ['bombTick', 'stormWarn', 'hedgeWarn'] as const;

function countingBomb(bombs: readonly BombView[], id: number): boolean {
  for (const b of bombs) if (b.id === id && b.state === 'count') return true;
  return false;
}

export class ObstacleSounds {
  /** The digit each counting bomb showed last. */
  private readonly digits = new Map<number, number>();
  private storm: ShrinkView['state'] | null = null;
  private hedges = 0;
  /** A warning was started since the last hush. */
  private warned = false;
  private readonly nearby: NearSounds;
  constructor(private readonly cues: CuePlayer, nearCells: number) {
    this.nearby = new NearSounds(cues, nearCells);
  }

  /** Every frame; the same picture twice is heard once. */
  update(s: Readonly<SimSnapshot>, status: FlowStatus): void {
    if (status === 'paused' || status === 'over') return this.hush();
    if (status !== 'playing') return; // the countdown already shows the first hedge of a run from level 26
    this.bombs(s.families.bomb);
    this.ring(s.families.shrink?.state ?? null);
    this.blocks(s);
    this.nearby.update(s);
  }

  destroy(): void { this.hush(); }

  /** The files last up to 2 s: a pause or the end of the run must not leave one behind. */
  private hush(): void {
    this.nearby.hush();
    if (!this.warned) return;
    this.warned = false;
    for (const name of WARNINGS) this.cues.stop(name);
  }

  private warn(name: (typeof WARNINGS)[number], variant?: string): void {
    this.warned = true;
    this.cues.play(name, variant);
  }

  private bombs(bombs: readonly BombView[]): void {
    if (this.digits.size > 0) {
      for (const id of this.digits.keys()) if (!countingBomb(bombs, id)) this.digits.delete(id); // defused by a Shield, or it blew up
      if (this.digits.size === 0) this.cues.stop('bombTick'); // not while another one still counts
    }
    for (const b of bombs) {
      if (b.state !== 'count') continue;
      const digit = bombDigit(b.leftMs);
      if (digit === 0 || this.digits.get(b.id) === digit) continue;
      this.digits.set(b.id, digit);
      this.warn('bombTick', String(digit));
    }
  }

  private ring(state: ShrinkView['state'] | null): void {
    const was = this.storm;
    if (state === was) return;
    this.storm = state;
    if (was === 'warn') this.cues.stop('stormWarn');
    if (state === 'warn') this.warn('stormWarn');
    else if (state === 'closed' && was === 'warn') this.cues.play('stormClose');
  }

  /** Hedges have no id in the view; their number tells when one more begins to warn. */
  private blocks(s: Readonly<SimSnapshot>): void {
    let warning = 0;
    for (const h of s.hazards) if (h.type === 'maze' && h.state === 'warn') warning++;
    if (warning > this.hedges) this.warn('hedgeWarn');
    else if (warning < this.hedges) this.cues.stop('hedgeWarn');
    this.hedges = warning;
  }
}
