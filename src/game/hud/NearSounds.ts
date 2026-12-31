// AUD-R22 gate, spikes and coconut beat all the time: only what happens near the head is heard, one sound for each kind and moment.
import type { Cell, CoconutView, SimSnapshot } from '../../core';
import type { CuePlayer } from './ObstacleSounds';

interface BeatCell extends Cell { vis: 'down' | 'warn' | 'up' }
/** Larger than any side of the board. */
const SIDE = 64;

/** Remembers which cells are up; true when one near the head has just come up. */
function rises(up: Set<number>, id: number, cells: readonly BeatCell[], head: Cell, near: number): boolean {
  let close = false;
  for (const c of cells) {
    const key = (id * SIDE + c.y) * SIDE + c.x;
    if (c.vis !== 'up') up.delete(key);
    else if (!up.has(key)) {
      up.add(key);
      if (Math.max(Math.abs(c.x - head.x), Math.abs(c.y - head.y)) <= near) close = true;
    }
  }
  return close;
}

/** How far the head is from the lane, sideways. */
function laneDistance({ path }: CoconutView, head: Cell): number {
  const from = path[0], to = path[path.length - 1];
  if (!from || !to) return Infinity;
  return from.x === to.x ? Math.abs(head.x - from.x) : Math.abs(head.y - from.y);
}
function rolls(coconuts: readonly CoconutView[], id: number): boolean {
  for (const c of coconuts) if (c.id === id && c.state === 'move') return true;
  return false;
}

export class NearSounds {
  private readonly up = new Set<number>();
  /** Coconuts on their way, and whether that one was heard. */
  private readonly rolling = new Map<number, boolean>();
  constructor(private readonly cues: CuePlayer, private readonly near: number) {}

  update(s: Readonly<SimSnapshot>): void {
    const head = s.snake[0], { gate, spike, coconut } = s.families;
    if (!head) return;
    let shut = false, spikes = false;
    for (const g of gate) if (rises(this.up, g.id, g.gate, head, this.near)) shut = true;
    for (const g of spike) if (rises(this.up, g.id, g.cells, head, this.near)) spikes = true;
    if (shut) this.cues.play('gateShut');
    if (spikes) this.cues.play('spikeUp');
    this.coconuts(coconut, head);
  }

  /** The rolling lasts 1.3 s: a pause or the end of the run must not leave it behind. */
  hush(): void {
    if (!this.audible()) return;
    for (const id of this.rolling.keys()) this.rolling.set(id, false);
    this.cues.stop('coconutRoll');
  }

  private audible(): boolean {
    for (const heard of this.rolling.values()) if (heard) return true;
    return false;
  }

  private coconuts(list: readonly CoconutView[], head: Cell): void {
    if (this.rolling.size > 0) {
      const before = this.audible();
      for (const id of this.rolling.keys()) if (!rolls(list, id)) this.rolling.delete(id);
      if (before && !this.audible()) this.cues.stop('coconutRoll'); // it hit something, or its way is over
    }
    let starts = false;
    for (const c of list) {
      if (c.state !== 'move' || this.rolling.has(c.id)) continue;
      const heard = laneDistance(c, head) <= this.near;
      this.rolling.set(c.id, heard);
      if (heard) starts = true;
    }
    if (starts) this.cues.play('coconutRoll');
  }
}
