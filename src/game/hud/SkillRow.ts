import type Phaser from 'phaser';
import type { Balance } from '../../core';
import { motionFor, type Motion } from '../motion';
import { easeMsFor, energyCue, skillReadyEdge, type EnergyCue } from './hudMotion';
import { FONT_UI, TOKENS, toInt } from '../uiTokens';
import { d3 } from '../ui/layout';
import { drawIcon } from '../ui/icons';
import { denied, tapBurst } from '../ui/touchFx';
import { hudIconKey } from './hudIcons';
import { perimeterPath } from './gaugeGeometry';
import { D3_RUN, type D3HudLayout, type R } from './d3HudLayout';
import type { SkillState } from './hudModel';
import type { SkillRowView, SlotCell } from './skillRowModel';
import type { Pt } from '../juice/types';
import { t } from '../text';

const K = D3_RUN.skillRow;
// HUD-SKILL-R3 tile details from the approved mockup (hud-skillrow-top.html), 360-wide D3 px.
const TILE = {
  rimOff: 2, rimReady: 2.5, halo: 5, offIconAlpha: 0.46, lockedFillAlpha: 0.04, lockedAlpha: 0.45,
  lockIcon: 16, lockDy: -6, unlockDy: 10, iconDy: -6, pressDy: 2,
  pillH: 18, pillMinW: 36, pillPadX: 5, pillStroke: 1.5, costBolt: 10, costBoltGap: 2,
  ringSteps: 64, dashSteps: 48, dashOn: 2, dashPeriod: 4,
} as const;
// HUD-SKILL-R2 centre-out energy bar details (D3 px).
const BAR = { border: 1.5, borderAlpha: 0.45, dimAlpha: 0.36, glossY: 2, glossH: 3.5, bolt: 12, boltGap: 2 } as const;
const cen = (r: R): Pt => ({ x: d3(r.x + r.w / 2), y: d3(r.y + r.h / 2) });

function strokeDashedRect(g: Phaser.GameObjects.Graphics, cx: number, cy: number, w: number, h: number, r: number, width: number, color: number, alpha: number): void {
  const pts = perimeterPath(w, h, r, 1, TILE.dashSteps);
  g.lineStyle(width, color, alpha);
  for (let i = 0; i < pts.length - 1; i++) {
    if (i % TILE.dashPeriod >= TILE.dashOn) continue;
    const a = pts[i]!, b = pts[i + 1]!;
    g.lineBetween(cx + a.x, cy + a.y, cx + b.x, cy + b.y);
  }
}

interface Slot {
  c: Phaser.GameObjects.Container;
  vis: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Graphics;
  ring: Phaser.GameObjects.Graphics;
  icon: Phaser.GameObjects.Image;
  lock: Phaser.GameObjects.Graphics;
  unlock: Phaser.GameObjects.Text;
  chip: Phaser.GameObjects.Graphics;
  costBolt: Phaser.GameObjects.Image;
  cost: Phaser.GameObjects.Text;
  timer: Phaser.GameObjects.Text;
  tag: Phaser.GameObjects.Container;
  key: string;
  down: boolean;
  state: SkillState | null;
  cell: SlotCell | null;
  dip: { v: number };
}
interface Half { target: number | null; shown: number; ease: { v: number } }

// HUD-SKILL-R1..R7 + HUD-TOP-R10/R11 skill row above the board: two 56x48 flat tiles and a centre-out energy bar with the shared energy chip.
export class SkillRow {
  private readonly root: Phaser.GameObjects.Container;
  private readonly slots: Slot[] = [];
  private readonly halves: [Half, Half] = [{ target: null, shown: 0, ease: { v: 0 } }, { target: null, shown: 0, ease: { v: 0 } }];
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly chipG: Phaser.GameObjects.Graphics;
  private readonly bolt: Phaser.GameObjects.Image;
  private readonly energy: Phaser.GameObjects.Text;
  private readonly motion: Motion;
  private barKey = ''; private chipKey = ''; private shownVisible: boolean | null = null;
  private cueKey: EnergyCue | '' = ''; private stopBolt: (() => void) | null = null;
  private l: D3HudLayout;

  constructor(private readonly scene: Phaser.Scene, l: D3HudLayout, onUse: (slot: 0 | 1) => void, private readonly b: Balance, onDenied?: (slot: 0 | 1) => void) {
    this.l = l;
    this.motion = motionFor(scene);
    const d4run = TOKENS.d4run;
    this.bar = scene.add.graphics().setName('energy-bar');
    this.chipG = scene.add.graphics().setName('energy-chip');
    this.bolt = scene.add.image(0, 0, hudIconKey('bolt')).setDisplaySize(d3(BAR.bolt), d3(BAR.bolt)).setName('energy-bolt');
    this.energy = scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: `${d3(K.chipFont)}px`, fontStyle: '900', color: d4run.hud.labelLight })
      .setOrigin(0.5).setName('energy');
    const parts: Phaser.GameObjects.GameObject[] = [this.bar, this.chipG, this.bolt, this.energy];
    for (const slot of [0, 1] as const) {
      const text = (name: string, font: number, color: string): Phaser.GameObjects.Text =>
        scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: `${d3(font)}px`, fontStyle: '900', color }).setOrigin(0.5).setName(name).setVisible(false);
      const body = scene.add.graphics().setName(`skill-${slot}-face`);
      const ring = scene.add.graphics().setName(`skill-${slot}-ring`);
      const icon = scene.add.image(0, 0, hudIconKey('slowmo', 'on')).setDisplaySize(d3(K.icon), d3(K.icon)).setVisible(false);
      const lock = scene.add.graphics().setName(`skill-${slot}-lock`).setVisible(false);
      const unlock = text(`skill-${slot}-unlock`, K.costFont, d4run.skill.lockedBorder);
      const chip = scene.add.graphics().setName(`skill-${slot}-chip`);
      const costBolt = scene.add.image(0, 0, hudIconKey('bolt')).setDisplaySize(d3(TILE.costBolt), d3(TILE.costBolt)).setVisible(false);
      const cost = text(`skill-${slot}-cost`, K.costFont, d4run.badge.text);
      const timer = text(`skill-${slot}-timer`, K.costFont, d4run.hud.labelLight);
      const tag = this.buildTag(slot);
      const vis = scene.add.container(0, 0, [body, ring, icon, lock, unlock, chip, costBolt, cost, timer, tag]).setName(`skill-${slot}-visual`);
      const p = cen(l.skills[slot]);
      const c = scene.add.container(p.x, p.y, [vis]).setName(`skill-${slot}`).setSize(d3(K.tileW), d3(K.tile)).setInteractive({ useHandCursor: true });
      const s: Slot = { c, vis, body, ring, icon, lock, unlock, chip, costBolt, cost, timer, tag, key: '', down: false, state: null, cell: null, dip: { v: 1 } };
      c.on('pointerdown', (_p: unknown, _x: number, _y: number, e?: Phaser.Types.Input.EventData) => {
        e?.stopPropagation();
        s.down = true;
        this.paint(slot);
        if (s.cell?.kind !== 'skill') { onDenied?.(slot); return; }
        onUse(slot);
      });
      const up = (): void => { if (!s.down) return; s.down = false; this.paint(slot); };
      c.on('pointerup', up);
      c.on('pointerout', up);
      this.slots.push(s);
      parts.push(c);
    }
    this.root = scene.add.container(0, 0, parts).setName('skill-row');
    this.placeChip(0, false);
  }

  /** HUD-TOP-R10 static red NEW pill on the tile's top corner: top-right for slot 0, mirrored to top-left for slot 1 so it stays on canvas (mockup .side-right); only its visibility changes. */
  private buildTag(slot: 0 | 1): Phaser.GameObjects.Container {
    const label = this.scene.add.text(0, 0, t('hud.skill.new'), { fontFamily: FONT_UI, fontSize: `${d3(K.tagFont)}px`, fontStyle: '900', color: TOKENS.d3.white }).setOrigin(0.5);
    const h = d3(K.tagH), w = label.width + 2 * d3(TILE.pillPadX + 1), g = this.scene.add.graphics();
    g.fillStyle(toInt(TOKENS.d4run.bar.newTag), 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    g.lineStyle(d3(TILE.pillStroke), toInt(TOKENS.d3.white), 1).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    const hw = d3(K.tileW) / 2, hh = d3(K.tile) / 2;
    return this.scene.add.container(slot === 0 ? hw : -hw, -hh, [g, label]).setName(`skill-${slot}-new`).setVisible(false);
  }

  place(l: D3HudLayout): void {
    this.l = l;
    for (const slot of [0, 1] as const) {
      const p = cen(l.skills[slot]), s = this.slots[slot]!;
      s.c.setPosition(p.x, p.y);
      this.motion.rebase(s.vis);
    }
    this.barKey = ''; this.chipKey = '';
    this.drawBar();
    this.placeChip(Number(this.energy.text) || 0, this.hasReady());
  }

  // HUD-SKILL-R1..R6 called every frame: only changed parts redraw (per-slot and bar draw keys). `energyFill` (energy / energyMax) drives the MOT-4-R10 cue.
  apply(row: SkillRowView, energyFill?: number): void {
    if (row.visible !== this.shownVisible) { this.shownVisible = row.visible; this.root.setVisible(row.visible); }
    if (energyFill !== undefined) this.syncCue(energyFill);
    for (const slot of [0, 1] as const) { this.syncHalf(slot, row.halves[slot]); this.draw(slot, row.cells[slot]); }
    this.drawBar();
    this.placeChip(row.energy, this.hasReady());
  }

  private hasReady(): boolean {
    return this.slots.some(s => s.cell?.kind === 'skill' && s.cell.view.state === 'ready');
  }

  /** MOT-4-R10 low energy: the chip bolt pulses; full: one bolt pop (not on first paint). Cues are additive, never the only signal. */
  private syncCue(fill: number): void {
    const cue = energyCue(fill, this.b.motion.energyLowFrac);
    if (cue === this.cueKey) return;
    const prev = this.cueKey; this.cueKey = cue;
    this.stopBolt?.(); this.stopBolt = null;
    if (cue === 'low') this.stopBolt = this.motion.pulse(this.bolt);
    else if (cue === 'full' && prev !== '' && prev !== 'full') this.motion.popIn(this.bolt);
  }

  /** HUD-SKILL-R2 MOT-4-R9 each half eases to energy / cost (spends faster); the first paint and a null half jump. */
  private syncHalf(slot: 0 | 1, k: number | null): void {
    const h = this.halves[slot];
    if (k === h.target) return;
    const first = h.target === null;
    h.target = k;
    if (k === null) { h.shown = 0; return; }
    const ms = first ? 0 : easeMsFor(h.shown, k, this.b.motion);
    this.motion.ease(h.ease, k, ms, v => { h.shown = v; this.drawBar(); });
  }

  private draw(slot: 0 | 1, cell: SlotCell): void {
    const s = this.slots[slot]!, cfg = this.b.motion;
    const next = cell.kind === 'skill' ? cell.view.state : null;
    const edge = skillReadyEdge(s.state, next);
    s.state = next;
    s.cell = cell;
    if (edge === 'pop') this.motion.release(s.vis);
    else if (edge === 'dip') {
      const dip = s.dip;
      dip.v = cfg.reducedPressAlpha;
      s.vis.setAlpha(dip.v);
      this.motion.ease(dip, 1, cfg.readyDipMs, v => { s.vis.setAlpha(v); });
    }
    this.paint(slot);
  }

  private paint(slot: 0 | 1): void {
    const s = this.slots[slot]!, cell = s.cell;
    if (!cell) return;
    const k = cell.kind === 'skill' ? cell.view : null;
    const secs = k && k.state === 'active' ? Math.ceil(k.leftMs / 1000) : 0;
    const key = k
      ? `${k.id}|${k.state}|${k.cost}|${k.state === 'active' ? `${(k.ring ?? 1).toFixed(2)}|${secs}` : ''}|${cell.kind === 'skill' && cell.isNew ? 1 : 0}|${s.down ? 1 : 0}`
      : `locked|${cell.kind === 'locked' ? cell.unlockLevel : ''}`;
    if (key === s.key) return;
    s.key = key;

    const d4run = TOKENS.d4run, S = d4run.skill, dw = d3(K.tileW), dh = d3(K.tile), hw = dw / 2, hh = dh / 2, rad = d3(K.radius);
    s.body.clear(); s.ring.clear(); s.chip.clear(); s.lock.clear();
    s.tag.setVisible(cell.kind === 'skill' && cell.isNew);

    if (!k) {
      // HUD-SKILL-R5 locked ghost socket: faint fill, dashed border, lock icon and unlock level (mockup .sk-tile.is-locked).
      const unlockLevel = cell.kind === 'locked' ? cell.unlockLevel : null;
      s.body.fillStyle(toInt(TOKENS.d3.white), TILE.lockedFillAlpha).fillRoundedRect(-hw, -hh, dw, dh, rad);
      strokeDashedRect(s.body, 0, 0, dw, dh, rad, d3(TILE.rimOff), toInt(S.lockedBorder), TILE.lockedAlpha);
      s.icon.setVisible(false); s.costBolt.setVisible(false); s.cost.setVisible(false); s.timer.setVisible(false);
      s.lock.setVisible(true).setPosition(0, unlockLevel === null ? 0 : d3(TILE.lockDy));
      drawIcon(s.lock, 'lock', d3(TILE.lockIcon), toInt(S.lockedBorder));
      s.unlock.setVisible(unlockLevel !== null);
      if (unlockLevel !== null) s.unlock.setText(`L${unlockLevel}`).setPosition(0, d3(TILE.unlockDy));
      return;
    }

    // HUD-SKILL-R3 flat compact 56x48 tile (mockup .sk-tile): off dark teal, ready bright teal + cyan rim/glow, active deep teal, NEW gold rim.
    const active = k.state === 'active', ready = k.state === 'ready', lit = ready || active;
    const isNew = cell.kind === 'skill' && cell.isNew;
    const dy = s.down ? d3(TILE.pressDy) : 0;
    if (isNew) {
      s.body.lineStyle(d3(TILE.halo), toInt(d4run.bar.fillTop), 0.32).strokeRoundedRect(-hw - d3(1.5), -hh - d3(1.5) + dy, dw + d3(3), dh + d3(3), rad + d3(1.5));
    } else if (ready) {
      s.body.lineStyle(d3(TILE.halo), toInt(S.tileReadyBorder), 0.28).strokeRoundedRect(-hw - d3(1.5), -hh - d3(1.5) + dy, dw + d3(3), dh + d3(3), rad + d3(1.5));
    } else if (active) {
      s.body.lineStyle(d3(TILE.halo), toInt(S.tileReadyBorder), 0.24).strokeRoundedRect(-hw - d3(1.5), -hh - d3(1.5) + dy, dw + d3(3), dh + d3(3), rad + d3(1.5));
    }
    if (ready) {
      s.body.fillStyle(toInt(S.tileReadyBot), 1).fillRoundedRect(-hw, -hh + dy, dw, dh, rad);
      s.body.fillStyle(toInt(S.tileReadyTop), 1).fillRoundedRect(-hw, -hh + dy, dw, dh * 0.55, { tl: rad, tr: rad, bl: 0, br: 0 });
    } else if (active) {
      s.body.fillStyle(toInt(S.tileActiveBot), 1).fillRoundedRect(-hw, -hh + dy, dw, dh, rad);
      s.body.fillStyle(toInt(S.tileActiveTop), 1).fillRoundedRect(-hw, -hh + dy, dw, dh * 0.55, { tl: rad, tr: rad, bl: 0, br: 0 });
    } else {
      s.body.fillStyle(toInt(S.tileOff), 1).fillRoundedRect(-hw, -hh + dy, dw, dh, rad);
    }
    const rimColor = isNew ? d4run.bar.fillTop : ready ? S.tileReadyBorder : active ? S.tileActiveBorder : S.tileOffBorder;
    const rimW = d3(ready || isNew ? TILE.rimReady : TILE.rimOff);
    s.body.lineStyle(rimW, toInt(rimColor), 1).strokeRoundedRect(-hw, -hh + dy, dw, dh, rad);

    // Clean vector skill icon (mockup .ico), shifted up slightly above the bottom cost chip.
    s.icon.setVisible(true).setTexture(hudIconKey(k.id, 'on')).setDisplaySize(d3(K.icon), d3(K.icon))
      .setTint(toInt(S.iconLight)).setAlpha(lit ? 1 : TILE.offIconAlpha).setPosition(0, d3(TILE.iconDy) + dy);
    s.lock.setVisible(false); s.unlock.setVisible(false);

    if (active) {
      // HUD-TOP-R11 perimeter countdown track + cyan progress stroke clockwise from top-centre.
      const rw = d3(K.tileW + 2 * K.ring), rh = d3(K.tile + 2 * K.ring), rr = d3(K.radius + K.ring);
      const trackPts = perimeterPath(rw, rh, rr, 1, TILE.ringSteps);
      s.ring.lineStyle(d3(K.ring), toInt(TOKENS.d3.white), 0.18).beginPath().moveTo(trackPts[0]!.x, trackPts[0]!.y + dy);
      for (const p of trackPts.slice(1)) s.ring.lineTo(p.x, p.y + dy);
      s.ring.strokePath();
      const pts = perimeterPath(rw, rh, rr, k.ring ?? 1, TILE.ringSteps);
      s.ring.lineStyle(d3(K.ring), toInt(S.tileReadyBorder), 1).beginPath().moveTo(pts[0]!.x, pts[0]!.y + dy);
      for (const p of pts.slice(1)) s.ring.lineTo(p.x, p.y + dy);
      s.ring.strokePath();
    }

    // Cost chip (bolt + cost; ready: solid pale cyan fill, off: hollow dashed outline) or active timer chip, seated on the tile bottom edge inside the row.
    const label = active ? s.timer : s.cost, other = active ? s.cost : s.timer;
    const ph = d3(TILE.pillH), py = hh - ph, cy = py + ph / 2;
    other.setVisible(false);
    label.setVisible(true).setText(active ? `${secs}s` : String(k.cost));
    if (!active) label.setColor(ready ? S.costReadyText : S.costOffText);
    const boltW = d3(TILE.costBolt), boltGap = d3(TILE.costBoltGap);
    const contentW = active ? label.width : boltW + boltGap + label.width;
    const pw = Math.max(d3(TILE.pillMinW), contentW + 2 * d3(TILE.pillPadX)), px = -pw / 2;
    if (active) {
      s.costBolt.setVisible(false);
      label.setPosition(0, cy);
      s.chip.fillStyle(toInt(S.timerBg), 1).fillRoundedRect(px, py, pw, ph, ph / 2);
      s.chip.lineStyle(d3(TILE.pillStroke), toInt(S.tileReadyBorder), 1).strokeRoundedRect(px, py, pw, ph, ph / 2);
    } else if (ready) {
      const x0 = -contentW / 2;
      s.costBolt.setVisible(true).setTint(toInt(S.costReadyText)).setPosition(x0 + boltW / 2, cy);
      label.setPosition(x0 + boltW + boltGap + label.width / 2, cy);
      s.chip.fillStyle(toInt(S.costReadyBg), 1).fillRoundedRect(px, py, pw, ph, ph / 2);
      s.chip.lineStyle(d3(TILE.pillStroke), toInt(S.costReadyBorder), 1).strokeRoundedRect(px, py, pw, ph, ph / 2);
    } else {
      const x0 = -contentW / 2;
      s.costBolt.setVisible(true).setTint(toInt(S.tileReadyBorder)).setPosition(x0 + boltW / 2, cy);
      label.setPosition(x0 + boltW + boltGap + label.width / 2, cy);
      // Hollow outline (HUD-SKILL-R3) with dashed overlay matching mockup .sk-cost.
      s.chip.lineStyle(d3(TILE.pillStroke), toInt(S.costOffBorder), 0.18).strokeRoundedRect(px, py, pw, ph, ph / 2);
      strokeDashedRect(s.chip, 0, cy, pw, ph, ph / 2, d3(TILE.pillStroke), toInt(S.costOffBorder), 1);
    }
  }

  /** HUD-SKILL-R2 centre-out bar: muted teal fill while charging, bright cyan fill + cyan border when a half reaches 100% (mockup .ebar-half). */
  private drawBar(): void {
    const q = (h: Half): string => (h.target === null ? 'n' : `${h.shown.toFixed(3)}:${h.target >= 1 ? 1 : 0}`);
    const key = `${q(this.halves[0])}|${q(this.halves[1])}`;
    if (key === this.barKey) return;
    this.barKey = key;
    const e = TOKENS.d4run.energy, bar = this.l.energy.bar, chip = this.l.energy.chip, g = this.bar.clear();
    const hl = (bar.w - chip.w) / 2, mid = chip.x + chip.w / 2, y = d3(bar.y), h = d3(bar.h), r = h / 2, bw = d3(BAR.border);
    for (const side of [0, 1] as const) {
      const half = this.halves[side], on = half.target !== null, k = on ? Math.min(1, Math.max(0, half.shown)) : 0;
      const ready = half.target !== null && half.target >= 1 && k >= 0.999;
      const x0 = side === 0 ? bar.x : mid, w = mid - bar.x;
      const caps = side === 0 ? { tl: r, bl: r, tr: 0, br: 0 } : { tl: 0, bl: 0, tr: r, br: r };
      g.fillStyle(toInt(e.trackDark), on ? 1 : BAR.dimAlpha).fillRoundedRect(d3(x0), y, d3(w), h, caps);
      if (on && k > 0) {
        const reach = hl * k + chip.w / 2;
        const fx = side === 0 ? mid - reach : mid, fy = y + bw, fh = h - 2 * bw;
        const fCaps = side === 0 ? { tl: fh / 2, bl: fh / 2, tr: 0, br: 0 } : { tl: 0, bl: 0, tr: fh / 2, br: fh / 2 };
        const fw = Math.max(fh / 2, d3(reach) - bw), fxPx = side === 0 ? d3(fx) + bw : d3(fx);
        g.fillStyle(toInt(ready ? e.fillReady : e.fillDim), 1).fillRoundedRect(fxPx, fy, fw, fh, fCaps);
        if (ready) g.fillStyle(toInt(e.fillReadyHi), 0.45).fillRoundedRect(fxPx, fy, fw, fh * 0.5, fCaps);
        const gw = fw - d3(4);
        if (gw > d3(4)) g.fillStyle(toInt(TOKENS.d3.white), ready ? 0.36 : 0.24).fillRoundedRect(fxPx + d3(2), fy + d3(BAR.glossY), gw, d3(BAR.glossH), d3(BAR.glossH / 2));
      }
      const bCol = ready ? e.fillReady : e.trackBorderSoft;
      const bAlpha = ready ? 1 : on ? BAR.borderAlpha : BAR.dimAlpha;
      g.lineStyle(bw, toInt(bCol), bAlpha).strokeRoundedRect(d3(x0), y, d3(w), h, caps);
    }
  }

  /** HUD-SKILL-R2 dark centre chip: bolt + energy number, state-tinted border (mockup .ebar-center); redrawn only on state/value change. */
  private placeChip(energy: number, anyReady: boolean): void {
    const key = `${energy}|${anyReady ? 1 : 0}`;
    if (key === this.chipKey) return;
    this.chipKey = key;
    const e = TOKENS.d4run.energy, c = this.l.energy.chip, p = cen(c), h = d3(c.h), w = d3(c.w), zero = energy === 0;
    const text = String(energy);
    if (text !== this.energy.text) this.energy.setText(text);
    this.energy.setColor(zero ? e.chipTextZero : TOKENS.d4run.hud.labelLight);
    this.bolt.setTint(toInt(zero ? e.boltZero : e.fillReady));
    const bCol = anyReady ? e.chipBorderReady : zero ? e.chipBorderZero : e.chipBorder;
    this.chipG.clear()
      .fillStyle(toInt(e.chipBg), 1).fillRoundedRect(p.x - w / 2, p.y - h / 2, w, h, h / 2)
      .lineStyle(d3(BAR.border), toInt(bCol), 1).strokeRoundedRect(p.x - w / 2, p.y - h / 2, w, h, h / 2);
    const bolt = d3(BAR.bolt), gap = d3(BAR.boltGap), total = bolt + gap + this.energy.width, left = p.x - total / 2;
    this.bolt.setPosition(left + bolt / 2, p.y);
    this.energy.setPosition(left + bolt + gap + this.energy.width / 2, p.y);
    this.motion.rebase(this.bolt); this.motion.rebase(this.energy);
  }

  point(slot: 0 | 1): Pt { return cen(this.l.skills[slot]); }
  /** P3a juice adapter: centre of the energy chip (energyBar target). */
  energyPoint(): Pt { return cen(this.l.energy.chip); }
  /** P3a-R1/R2/R4 yoyo scale bump on the chip number and bolt (reduced motion is gated in the mapper / motion helper). */
  bumpEnergy(scale: number, ms: number): void { for (const o of [this.bolt, this.energy]) this.motion.snap(o, scale, ms, () => { this.cueKey = ''; }); }   // re-arm the pulse cue a bump interrupted

  tick(_now: number): void {}

  shake(slot: 0 | 1): void { denied(this.scene, this.slots[slot]!.vis); }

  cast(slot: 0 | 1): void {
    const p = this.point(slot);
    tapBurst(this.scene, p.x, p.y, slot === 0 ? 'skillA' : 'skillB');
  }
}
