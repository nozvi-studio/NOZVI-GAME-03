// The views of a run: top bar, bottom group, skill row, slow-mo tint and D-pad.
// Placed together on one layout, refreshed from one snapshot and ticked every frame. Models stay pure; the views draw them.
import type Phaser from 'phaser';
import type { Dir, SimSnapshot } from '../../core';
import type { GameBalance } from '../config/gameBalance';
import type { FlowStatus } from '../flow/runFlow';
import { createDpad, type DpadKeys, type DpadRect } from '../input/dpad';
import type { JuiceHud } from '../juice/types';
import { reduceMotion } from '../render/palette';
import { t } from '../text';
import { d3, d3Height } from '../ui/layout';
import { BottomGroup } from './BottomGroup';
import { d3HudLayout } from './d3HudLayout';
import { hudView } from './hudModel';
import { HudTop } from './HudTop';
import { SkillRow } from './SkillRow';
import { doubleTapSlot, skillRowView, type SkillRowView } from './skillRowModel';
import { SlowmoTint } from './SlowmoTint';
import type { BarMode } from './topBarModel';

export interface RunHudDeps {
  balance: GameBalance;
  /** Geometry of the pad is always computed; its visibility follows the D-pad setting. */
  settings: { dpad: boolean; showHints: boolean };
  touch: boolean;
  onPause(): void;
  onSkill(slot: 0 | 1): void;
  onSkillDenied(slot: 0 | 1): void;
  onTurn(d: Dir, slide: boolean): void;
  /** Made after the skill row and before the D-pad, so the tint and the overlays sit above it; refreshed with the views. */
  underOverlays(): { refresh(level: number): void };
}

function dpadKeys(): DpadKeys {
  const k = d3HudLayout(d3Height(), true).dpad!;
  const px = (r: { x: number; y: number; w: number; h: number }): DpadRect => ({ x: d3(r.x), y: d3(r.y), w: d3(r.w), h: d3(r.h) });
  return { up: px(k.up), left: px(k.left), right: px(k.right), down: px(k.down) };
}

export class RunHud {
  private readonly top: HudTop;
  private readonly bottom: BottomGroup;
  private readonly row: SkillRow;
  private readonly extra: { refresh(level: number): void };
  private readonly pad: ReturnType<typeof createDpad>;
  private readonly tint: SlowmoTint;
  private lastRow: SkillRowView | null = null;
  private heading = '';
  private dpadOn: boolean;

  constructor(scene: Phaser.Scene, private readonly deps: RunHudDeps) {
    const { balance, settings } = deps;
    const layout = d3HudLayout(d3Height(), settings.dpad);
    this.top = new HudTop(scene, layout, () => deps.onPause());
    this.bottom = new BottomGroup(scene, layout);
    this.setHints(settings.showHints);
    this.row = new SkillRow(scene, layout, slot => deps.onSkill(slot), balance, slot => deps.onSkillDenied(slot));
    this.extra = deps.underOverlays();
    this.dpadOn = settings.dpad;
    this.pad = createDpad(scene, dpadKeys(), (d, slide) => deps.onTurn(d, slide));
    this.tint = new SlowmoTint(scene);
  }

  setHints(showHints: boolean): void {
    this.bottom.setTouch(this.deps.touch, reduceMotion());
    this.bottom.setHints(showHints);
  }

  setDpad(on: boolean): void {
    this.pad.setVisible(on);
    if (on === this.dpadOn) return;
    this.dpadOn = on; // D3-R9 R4: re-place the views, nothing is recreated
    const layout = d3HudLayout(d3Height(), on);
    this.row.place(layout);
    this.bottom.place(layout);
    this.top.place(layout);
  }

  refresh(s: Readonly<SimSnapshot>, status: FlowStatus, bar: BarMode): void {
    const { balance, touch } = this.deps;
    const v = hudView(s, balance, t, status === 'waiting' ? { touch } : null);
    const storm = s.biome === 6;
    this.top.apply(v, bar, status === 'paused', status !== 'ready' && status !== 'over', storm);
    this.bottom.apply(v, storm);
    this.lastRow = skillRowView(s.level, s.energy, v.skills, balance);
    this.row.apply(this.lastRow, v.energy.fill);
    this.tint.set(s.slowmo !== null);
    this.extra.refresh(s.level);
    const heading = `${s.heading.x},${s.heading.y}`;
    if (heading === this.heading) return;
    this.pad.setHeading(s.heading);
    this.heading = heading;
  }

  tick(time: number): void {
    this.bottom.tick(time);
    this.top.tick(time);
    this.row.tick(time);
  }

  /** D3-R23 burst */
  cast(slot: 0 | 1): void {
    this.row.cast(slot);
  }

  shake(slot: 0 | 1): void {
    this.row.shake(slot);
  }

  /** HUD-SKILL-R4 a double-tap goes through the same gated paths as a tap (paused / countdown never cast). */
  doubleTap(side: 0 | 1): void {
    const row = this.lastRow;
    if (!row?.visible) return; // HUD-SKILL-R6 hidden row (L1): a double-tap is silent, no nope / shake
    const slot = doubleTapSlot(side, row);
    const cell = row.cells[slot];
    if (!cell || cell.kind === 'locked') this.deps.onSkillDenied(slot);
    else this.deps.onSkill(slot);
  }

  /** Where the juice effects aim. HUD-TOP-R12 no chip: the checkpoint is a bar message. */
  anchors(): JuiceHud {
    return {
      point: target => target === 'energyBar' ? this.row.energyPoint() : this.top.point(target),
      skillPoint: slot => this.row.point(slot),
      bump: (target, k, ms) => {
        if (target === 'energyBar') this.row.bumpEnergy(k, ms);
        else this.top.bump(target, k, ms);
      },
      plantFlag: () => {},
    };
  }
}
