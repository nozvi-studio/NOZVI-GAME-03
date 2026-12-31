// The views of a run: top bar, bottom group, skill row, slow-mo tint and D-pad.
// Placed together on one layout, refreshed from one snapshot and ticked every frame. Models stay pure; the views draw them.
import type Phaser from 'phaser';
import type { Dir, SimSnapshot } from '../../core';
import type { GameBalance } from '../config/gameBalance';
import { isFirstRun } from '../flow/firstRun';
import type { FlowStatus } from '../flow/runFlow';
import { createDpad, type DpadKeys, type DpadRect } from '../input/dpad';
import type { JuiceHud } from '../juice/types';
import { t } from '../text';
import { d3, d3Height } from '../ui/layout';
import { BottomGroup } from './BottomGroup';
import { CastHint } from './CastHint';
import { castHintShown } from './castHintModel';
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
  /** ONB-R23 the save says a skill was cast before. */
  skillCast: boolean;
  /** ONB-R10 no pause button. */
  firstRun: boolean;
  /** AUD-R18 the pause button was pressed. */
  onTap(): void;
  onPause(): void;
  onSkill(slot: 0 | 1): void;
  onSkillDenied(slot: 0 | 1): void;
  onTurn(d: Dir, slide: boolean): void;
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
  private readonly pad: ReturnType<typeof createDpad>;
  private readonly tint: SlowmoTint;
  /** ONB-R23 only for a player who never cast a skill. */
  private readonly castHint: CastHint | null;
  private skillCast: boolean;
  private showHints = true;
  private lastRow: SkillRowView | null = null;
  private heading = '';
  private dpadOn: boolean;

  constructor(scene: Phaser.Scene, private readonly deps: RunHudDeps) {
    const { balance, settings } = deps;
    const layout = d3HudLayout(d3Height(), settings.dpad, !deps.firstRun);
    this.top = new HudTop(scene, layout, deps.firstRun ? null : () => { deps.onTap(); deps.onPause(); });
    this.bottom = new BottomGroup(scene, layout);
    this.row = new SkillRow(scene, layout, slot => deps.onSkill(slot), balance, slot => deps.onSkillDenied(slot));
    this.skillCast = deps.skillCast;
    this.castHint = deps.skillCast ? null : new CastHint(scene, layout);
    this.setHints(settings.showHints);
    this.dpadOn = settings.dpad;
    this.pad = createDpad(scene, dpadKeys(), (d, slide) => deps.onTurn(d, slide));
    this.tint = new SlowmoTint(scene);
  }

  /** Also called when Settings closes. */
  setHints(showHints: boolean): void {
    this.bottom.setTouch(this.deps.touch);
    this.bottom.setHints(showHints);
    this.showHints = showHints;
    this.castHint?.relabel();
  }

  setDpad(on: boolean): void {
    this.pad.setVisible(on);
    if (on === this.dpadOn) return;
    this.dpadOn = on; // D3-R9 R4: re-place the views, nothing is recreated
    const layout = d3HudLayout(d3Height(), on, !this.deps.firstRun);
    this.row.place(layout);
    this.bottom.place(layout);
    this.top.place(layout);
  }

  refresh(s: Readonly<SimSnapshot>, status: FlowStatus, bar: BarMode): void {
    const { balance, touch } = this.deps;
    const v = hudView(s, balance, t, status === 'waiting' ? { touch } : null);
    const storm = s.biome === 6;
    this.top.apply(v, bar, status === 'paused', status !== 'ready' && status !== 'over');
    this.bottom.apply(v, storm);
    this.lastRow = skillRowView(s.level, s.energy, v.skills, balance, isFirstRun(s)); // ONB-R9
    this.row.apply(this.lastRow, v.energy.fill);
    this.tint.set(s.slowmo !== null);
    this.castHint?.show(castHintShown(this.skillCast, status, this.lastRow, touch, this.showHints, this.dpadOn)); // ONB-R23
    const heading = `${s.heading.x},${s.heading.y}`;
    if (heading === this.heading) return;
    this.pad.setHeading(s.heading);
    this.heading = heading;
  }

  tick(time: number): void {
    this.bottom.tick(time);
    this.top.tick(time);
    this.row.tick(time);
    this.castHint?.tick(time);
  }

  /** D3-R23 burst; ONB-R23 the hint is gone for good with the first cast. */
  cast(slot: 0 | 1): void {
    this.skillCast = true;
    this.castHint?.show(false);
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
