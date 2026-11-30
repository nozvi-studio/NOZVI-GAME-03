import type Phaser from 'phaser';
import type { Balance } from '../../core';
import { motionFor, type Motion } from '../motion';
import { easeMsFor, energyCue, skillReadyEdge, type EnergyCue } from './hudMotion';
import { FONT_UI, TOKENS, toInt } from '../uiTokens';
import { d3 } from '../ui/layout';
import { drawIcon } from '../ui/icons';
import { denied, tapBurst } from '../ui/touchFx';
import { hudIconKey, skillArtKey } from './hudIcons';
import { perimeterPath } from './gaugeGeometry';
import { D3_RUN, D4_RUN, type D3HudLayout, type R } from './d3HudLayout';
import type { SkillState } from './hudModel';
import type { SkillRowView, SlotCell } from './skillRowModel';
import type { Pt } from '../juice/types';
import { t } from '../text';

const K = D3_RUN.skillRow;
// HUD-SKILL-R3 tile details from the approved mockup (hud-skillrow-top.html), 360-wide D3 px.
const TILE = {
  rim: 2.5, offIconAlpha: 0.52, lockedAlpha: 0.35, lockIcon: 16, lockDy: -5, unlockDy: 11,
  pillH: 18, pillPadX: 6, pillStroke: 1.5, ringSteps: 64,
} as const;
// HUD-SKILL-R2 centre-out energy bar details (D3 px).
const BAR = { border: 1.5, highlight: 1.5, dimAlpha: 0.35, bolt: 12, boltGap: 2 } as const;
const cen = (r: R): Pt => ({ x: d3(r.x + r.w / 2), y: d3(r.y + r.h / 2) });

interface Slot {
  c: Phaser.GameObjects.Container;
  vis: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Graphics;
  ring: Phaser.GameObjects.Graphics;
  icon: Phaser.GameObjects.Image;
  lock: Phaser.GameObjects.Graphics;
  unlock: Phaser.GameObjects.Text;
  chip: Phaser.GameObjects.Graphics;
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

// HUD-SKILL-R1..R7 + HUD-TOP-R10/R11 skill row above the board: two 48 px tiles and a centre-out energy bar with the shared energy chip.
export class SkillRow {
  private readonly root: Phaser.GameObjects.Container;
  private readonly slots: Slot[] = [];
  private readonly halves: [Half, Half] = [{ target: null, shown: 0, ease: { v: 0 } }, { target: null, shown: 0, ease: { v: 0 } }];
  private readonly bar: Phaser.GameObjects.Graphics;
  private readonly chipG: Phaser.GameObjects.Graphics;
  private readonly bolt: Phaser.GameObjects.Image;
  private readonly energy: Phaser.GameObjects.Text;
  private readonly motion: Motion;
  private barKey = ''; private shownVisible: boolean | null = null;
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
      const unlock = text(`skill-${slot}-unlock`, K.costFont, d4run.skill.offIcon);
      const chip = scene.add.graphics().setName(`skill-${slot}-chip`);
      const cost = text(`skill-${slot}-cost`, K.costFont, d4run.badge.text);
      const timer = text(`skill-${slot}-timer`, K.costFont, d4run.hud.labelLight);
      const tag = this.buildTag(slot);
      const vis = scene.add.container(0, 0, [body, ring, icon, lock, unlock, chip, cost, timer, tag]).setName(`skill-${slot}-visual`);
      const p = cen(l.skills[slot]), dd = d3(K.tile);
      const c = scene.add.container(p.x, p.y, [vis]).setName(`skill-${slot}`).setSize(dd, dd).setInteractive({ useHandCursor: true });
      const s: Slot = { c, vis, body, ring, icon, lock, unlock, chip, cost, timer, tag, key: '', down: false, state: null, cell: null, dip: { v: 1 } };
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
    this.placeChip();
  }

  /** HUD-TOP-R10 static red NEW pill on the tile's top corner: top-right for slot 0, mirrored to top-left for slot 1 so it stays on canvas (mockup .side-right); only its visibility changes. */
  private buildTag(slot: 0 | 1): Phaser.GameObjects.Container {
    const label = this.scene.add.text(0, 0, t('hud.skill.new'), { fontFamily: FONT_UI, fontSize: `${d3(K.tagFont)}px`, fontStyle: '900', color: TOKENS.d3.white }).setOrigin(0.5);
    const h = d3(K.tagH), w = label.width + 2 * d3(TILE.pillPadX), g = this.scene.add.graphics();
    g.fillStyle(toInt(TOKENS.d4run.bar.newTag), 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    g.lineStyle(d3(TILE.pillStroke), toInt(TOKENS.d3.white), 1).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    const half = d3(K.tile) / 2;
    return this.scene.add.container(slot === 0 ? half : -half, -half, [g, label]).setName(`skill-${slot}-new`).setVisible(false);
  }

  place(l: D3HudLayout): void {
    this.l = l;
    for (const slot of [0, 1] as const) {
      const p = cen(l.skills[slot]), s = this.slots[slot]!;
      s.c.setPosition(p.x, p.y);
      this.motion.rebase(s.vis);
    }
    this.barKey = '';
    this.drawBar();
    this.placeChip();
  }

  // HUD-SKILL-R1..R6 called every frame: only changed parts redraw (per-slot and bar draw keys). `energyFill` (energy / energyMax) drives the MOT-4-R10 cue.
  apply(row: SkillRowView, energyFill?: number): void {
    if (row.visible !== this.shownVisible) { this.shownVisible = row.visible; this.root.setVisible(row.visible); }
    const text = String(row.energy);
    if (text !== this.energy.text) { this.energy.setText(text); this.placeChip(); }
    if (energyFill !== undefined) this.syncCue(energyFill);
    for (const slot of [0, 1] as const) { this.syncHalf(slot, row.halves[slot]); this.draw(slot, row.cells[slot]); }
    this.drawBar();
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

    const d4run = TOKENS.d4run, dd = d3(K.tile), half = dd / 2, rad = d3(K.radius), lip = d3(D4_RUN.skill.lip);
    s.body.clear(); s.ring.clear(); s.chip.clear(); s.lock.clear();
    s.tag.setVisible(cell.kind === 'skill' && cell.isNew);

    if (!k) {
      // HUD-SKILL-R5 locked ghost socket: no face, faint border, lock icon and the unlock level under it.
      const unlockLevel = cell.kind === 'locked' ? cell.unlockLevel : null;
      s.body.lineStyle(d3(TILE.rim), toInt(d4run.hud.border), TILE.lockedAlpha).strokeRoundedRect(-half, -half, dd, dd, rad);
      s.icon.setVisible(false); s.cost.setVisible(false); s.timer.setVisible(false);
      s.lock.setVisible(true).setPosition(0, unlockLevel === null ? 0 : d3(TILE.lockDy));
      drawIcon(s.lock, 'lock', d3(TILE.lockIcon), toInt(d4run.skill.offIcon));
      s.unlock.setVisible(unlockLevel !== null);
      if (unlockLevel !== null) s.unlock.setText(`L${unlockLevel}`).setPosition(0, d3(TILE.unlockDy));
      return;
    }

    // HUD-SKILL-R3 tile: face + 4 px lip; ready/active bright with a cyan rim, off dark with a muted rim (NEW: gold rim).
    const lit = k.state !== 'off', isNew = cell.kind === 'skill' && cell.isNew;
    const palette = d4run.skill.byId[k.id];
    const face = lit ? palette.face : d4run.skill.off, lipHex = lit ? palette.lip : d4run.skill.offLip;
    const rim = isNew ? TOKENS.accent.gold : lit ? d4run.badge.ready : d4run.hud.border;
    const dy = s.down || k.state === 'active' ? lip : 0;
    s.body.fillStyle(toInt(lipHex), 1).fillRoundedRect(-half, -half, dd, dd, rad);   // the lip shows under the face; pressed / active sinks the face onto it
    s.body.fillStyle(toInt(face), 1).fillRoundedRect(-half, -half + dy, dd, dd - lip, rad);
    s.body.lineStyle(d3(TILE.rim), toInt(rim), 1).strokeRoundedRect(-half, -half + dy, dd, dd - lip, rad);

    const art = skillArtKey(k.id);
    const tex = this.scene.textures?.exists?.(art) ? art : hudIconKey(k.id, lit ? 'on' : 'off');
    s.icon.setVisible(true).setTexture(tex).setDisplaySize(d3(K.icon), d3(K.icon)).setAlpha(lit ? 1 : TILE.offIconAlpha).setY(dy);
    s.lock.setVisible(false); s.unlock.setVisible(false);

    const active = k.state === 'active';
    if (active) {
      // HUD-TOP-R11 perimeter countdown around the tile, clockwise from top-centre.
      const pts = perimeterPath(d3(K.tile + 2 * K.ring), d3(K.tile + 2 * K.ring), d3(K.radius + K.ring), k.ring ?? 1, TILE.ringSteps);
      s.ring.lineStyle(d3(K.ring), toInt(d4run.hud.surface), 1).beginPath().moveTo(pts[0]!.x, pts[0]!.y + dy);
      for (const p of pts.slice(1)) s.ring.lineTo(p.x, p.y + dy);
      s.ring.strokePath();
    }

    // Cost chip (controller ruling 3: filled when affordable, hollow when short) or the active timer chip, sitting on the tile's bottom edge
    // inside the row (the tile fills the row height), so it never hangs over the board frame; the hollow chip's white text sits on the dark off face.
    const label = active ? s.timer : s.cost, other = active ? s.cost : s.timer;
    const ph = d3(TILE.pillH), py = half - ph;
    other.setVisible(false);
    label.setVisible(true).setText(active ? `${secs}s` : String(k.cost)).setPosition(0, py + ph / 2);
    if (!active) label.setColor(lit ? d4run.badge.text : d4run.hud.labelLight);
    const pw = label.width + 2 * d3(TILE.pillPadX), px = -pw / 2;
    // active: dark timer pill, cyan border; ready: cyan fill, white border; off: outline only.
    const chipFill = active ? d4run.hud.lip : lit ? d4run.badge.ready : null;
    const chipStroke = active ? d4run.badge.ready : lit ? d4run.hud.surface : d4run.badge.short;
    if (chipFill !== null) s.chip.fillStyle(toInt(chipFill), 1).fillRoundedRect(px, py, pw, ph, ph / 2);
    s.chip.lineStyle(d3(TILE.pillStroke), toInt(chipStroke), 1).strokeRoundedRect(px, py, pw, ph, ph / 2);
  }

  /** HUD-SKILL-R2 centre-out bar: per half track + fill from the chip outward; null half dims, a full half gets a white highlight. */
  private drawBar(): void {
    const q = (h: Half): string => (h.target === null ? 'n' : h.shown.toFixed(3));
    const key = `${q(this.halves[0])}|${q(this.halves[1])}`;
    if (key === this.barKey) return;
    this.barKey = key;
    const e = TOKENS.d4run.energy, bar = this.l.energy.bar, chip = this.l.energy.chip, g = this.bar.clear();
    const hl = (bar.w - chip.w) / 2, mid = chip.x + chip.w / 2, y = d3(bar.y), h = d3(bar.h), r = h / 2, bw = d3(BAR.border);
    for (const side of [0, 1] as const) {
      const half = this.halves[side], on = half.target !== null, a = on ? 1 : BAR.dimAlpha;
      const x0 = side === 0 ? bar.x : mid, w = mid - bar.x;   // each track runs under the chip, so only its outer end shows rounded
      g.fillStyle(toInt(e.track), a).fillRoundedRect(d3(x0), y, d3(w), h, r);
      g.lineStyle(bw, toInt(e.trackBorder), a).strokeRoundedRect(d3(x0), y, d3(w), h, r);
      if (!on) continue;
      const k = Math.min(1, Math.max(0, half.shown)), reach = hl * k + chip.w / 2;
      if (k <= 0) continue;
      const fx = side === 0 ? mid - reach : mid, fy = y + bw, fh = h - 2 * bw;
      g.fillStyle(toInt(e.fill), 1).fillRoundedRect(d3(fx) + bw, fy, d3(reach) - bw, fh, fh / 2);
      if (half.target === 1 && k >= 1) {
        const hw = d3(BAR.highlight);
        g.lineStyle(hw, toInt(TOKENS.d3.white), 1).strokeRoundedRect(d3(fx) + bw + hw / 2, fy + hw / 2, d3(reach) - bw - hw, fh - hw, (fh - hw) / 2);
      }
    }
  }

  /** HUD-SKILL-R2 dark centre chip: bolt + energy number, centred as one group; redrawn only on layout or text-width change. */
  private placeChip(): void {
    const c = this.l.energy.chip, p = cen(c), h = d3(c.h), w = d3(c.w);
    this.chipG.clear().fillStyle(toInt(TOKENS.d4run.bar.scrim), 1).fillRoundedRect(p.x - w / 2, p.y - h / 2, w, h, h / 2);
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
