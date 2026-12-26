// HUD-SKILL-R1..R7 RUN-LOOK-R5 the skill row: two sockets and the energy rail between them.
import type Phaser from 'phaser';
import type { GameBalance } from '../config/gameBalance';
import type { Pt } from '../juice/types';
import { tapBurst } from '../ui/touchFx';
import type { D3HudLayout } from './d3HudLayout';
import { EnergyStrip } from './EnergyStrip';
import type { SkillRowView } from './skillRowModel';
import { SkillSlot } from './SkillSlot';

export class SkillRow {
  private readonly root: Phaser.GameObjects.Container;
  private readonly strip: EnergyStrip;
  private readonly slots: readonly [SkillSlot, SkillSlot];
  private visible: boolean | null = null;

  constructor(private readonly scene: Phaser.Scene, l: D3HudLayout, onUse: (slot: 0 | 1) => void, b: GameBalance, onDenied?: (slot: 0 | 1) => void) {
    this.strip = new EnergyStrip(scene, b.motion);
    const slot = (i: 0 | 1): SkillSlot => new SkillSlot(scene, i, b.motion, { use: () => onUse(i), denied: () => onDenied?.(i) });
    this.slots = [slot(0), slot(1)];
    this.root = scene.add.container(0, 0, [...this.strip.back, ...this.slots.map(s => s.container), ...this.strip.front]).setName('skill-row');
    this.place(l);
  }

  place(l: D3HudLayout): void {
    this.strip.place(l);
    this.slots.forEach((s, i) => s.place(l.skills[i]!));
  }

  /** Called every frame: only what changed is drawn. */
  apply(row: SkillRowView, energyFill?: number): void {
    if (row.visible !== this.visible) { this.visible = row.visible; this.root.setVisible(row.visible); }
    this.strip.apply(row.energy, row.halves, energyFill);
    this.slots.forEach((s, i) => s.apply(row.cells[i]!));
  }

  /** Reduce Motion can change in Settings during a run. */
  setReduced(on: boolean): void {
    this.strip.motionChanged();
    for (const s of this.slots) s.setReduced(on);
  }

  point(slot: 0 | 1): Pt { return this.slots[slot].point(); }
  /** P3a juice adapter: centre of the energy badge (energyBar target). */
  energyPoint(): Pt { return this.strip.point(); }
  bumpEnergy(scale: number, ms: number): void { this.strip.bump(scale, ms); }
  tick(_now: number): void {}
  shake(slot: 0 | 1): void { this.slots[slot].shake(); }

  cast(slot: 0 | 1): void {
    const p = this.point(slot);
    tapBurst(this.scene, p.x, p.y, slot === 0 ? 'skillA' : 'skillB');
    this.slots[slot].cast();
  }
}
