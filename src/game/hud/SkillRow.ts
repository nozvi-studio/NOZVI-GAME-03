import type Phaser from 'phaser';
import { t } from '../i18n';
import type { GameBalance } from '../config/gameBalance';
import { motionFor, type Motion } from '../motion';
import { easeMsFor, energyCue, skillReadyEdge, type EnergyCue } from './hudMotion';
import { FONT_UI, TOKENS, toInt } from '../uiTokens';
import { d3 } from '../ui/layout';
import { drawIcon } from '../ui/icons';
import { denied, tapBurst } from '../ui/touchFx';
import { hudIconKey, skillArtKey } from './hudIcons';
import { perimeterPath } from './gaugeGeometry';
import { D3_RUN, type D3HudLayout, type R } from './d3HudLayout';
import type { SkillState } from './hudModel';
import type { SkillRowView, SlotCell } from './skillRowModel';
import type { Pt } from '../juice/types';

const K = D3_RUN.skillRow;
// HUD-SKILL-R3 Direction A "Unified Conduit Pill" pod details (hud-energy-steer.html #dir-a, 360-wide D3 px).
const POD = {
  rimOff: 2, rimReady: 2.5, shadowDy: 3, insetShadowH: 3, offIconAlpha: 0.45,
  lockIcon: 15, lockDy: -7, unlockDy: 9, iconDy: -9, pressDy: 2,
  pillW: 48, pillH: 18, pillInsetBot: 3, pillStroke: 1.5,
  ringSteps: 64,
} as const;
// HUD-SKILL-R2 Direction A continuous segmented conduit rail & anchored centre medallion (360-wide D3 px).
const CONDUIT = {
  border: 2, insetShadowH: 3, fillPadY: 2, fillRadius: 6, tickStep: 24, tickW: 2, tickAlpha: 0.08,
  coreBorder: 2.5, coreShadowDy: 3, boltW: 11, boltH: 14, boltGap: 3,
} as const;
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
  key: string;
  down: boolean;
  state: SkillState | null;
  cell: SlotCell | null;
  dip: { v: number };
}
interface Half { target: number | null; shown: number; ease: { v: number } }

// HUD-SKILL-R1..R7 + HUD-TOP-R10/R11 Direction A Unified Conduit Pill: two 58x48 skill pods welded to a segmented centre-out conduit rail and anchored 62x30 energy medallion.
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

  constructor(private readonly scene: Phaser.Scene, l: D3HudLayout, onUse: (slot: 0 | 1) => void, private readonly b: GameBalance, onDenied?: (slot: 0 | 1) => void) {
    this.l = l;
    this.motion = motionFor(scene);
    const d4run = TOKENS.d4run;
    this.bar = scene.add.graphics().setName('energy-bar');
    this.chipG = scene.add.graphics().setName('energy-chip');
    this.bolt = scene.add.image(0, 0, hudIconKey('bolt')).setDisplaySize(d3(CONDUIT.boltW), d3(CONDUIT.boltH)).setName('energy-bolt');
    this.energy = scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: `${d3(K.chipFont)}px`, fontStyle: '900', color: d4run.energy.coreText })
      .setOrigin(0.5).setName('energy');
    const slotContainers: Phaser.GameObjects.Container[] = [];
    for (const slot of [0, 1] as const) {
      const text = (name: string, font: number, color: string): Phaser.GameObjects.Text =>
        scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: `${d3(font)}px`, fontStyle: '900', color }).setOrigin(0.5).setName(name).setVisible(false);
      const body = scene.add.graphics().setName(`skill-${slot}-face`);
      const ring = scene.add.graphics().setName(`skill-${slot}-ring`);
      const icon = scene.add.image(0, 0, hudIconKey('slowmo', 'on')).setDisplaySize(d3(K.icon), d3(K.icon)).setVisible(false);
      const lock = scene.add.graphics().setName(`skill-${slot}-lock`).setVisible(false);
      const unlock = text(`skill-${slot}-unlock`, K.costFont, d4run.skill.lockedText);
      const chip = scene.add.graphics().setName(`skill-${slot}-chip`);
      const cost = text(`skill-${slot}-cost`, K.costFont, d4run.skill.costOffText);
      const timer = text(`skill-${slot}-timer`, K.costFont, d4run.skill.timerGold);
      const vis = scene.add.container(0, 0, [body, ring, icon, lock, unlock, chip, cost, timer]).setName(`skill-${slot}-visual`);
      const p = cen(l.skills[slot]);
      const c = scene.add.container(p.x, p.y, [vis]).setName(`skill-${slot}`).setSize(d3(K.tileW), d3(K.tile)).setInteractive({ useHandCursor: true });
      const s: Slot = { c, vis, body, ring, icon, lock, unlock, chip, cost, timer, key: '', down: false, state: null, cell: null, dip: { v: 1 } };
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
      slotContainers.push(c);
    }
    // Z-order (Direction A): conduit rail (z1) -> skill pods (z3) -> anchored centre medallion (z4).
    this.root = scene.add.container(0, 0, [this.bar, ...slotContainers, this.chipG, this.bolt, this.energy]).setName('skill-row');
    this.placeChip(0);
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
    this.placeChip(Number(this.energy.text) || 0);
  }

  // HUD-SKILL-R1..R6 called every frame: only changed parts redraw (per-slot and bar draw keys). `energyFill` (energy / energyMax) drives the MOT-4-R10 cue.
  apply(row: SkillRowView, energyFill?: number): void {
    if (row.visible !== this.shownVisible) { this.shownVisible = row.visible; this.root.setVisible(row.visible); }
    if (energyFill !== undefined) this.syncCue(energyFill);
    for (const slot of [0, 1] as const) { this.syncHalf(slot, row.halves[slot]); this.draw(slot, row.cells[slot]); }
    this.drawBar();
    this.placeChip(row.energy);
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
      ? `${k.id}|${k.state}|${k.cost}|${k.state === 'active' ? `${(k.ring ?? 1).toFixed(2)}|${secs}` : ''}|${s.down ? 1 : 0}`
      : `locked|${cell.kind === 'locked' ? cell.unlockLevel : ''}`;
    if (key === s.key) return;
    s.key = key;

    const S = TOKENS.d4run.skill, dw = d3(K.tileW), dh = d3(K.tile), hw = dw / 2, hh = dh / 2, rad = d3(K.radius);
    s.body.clear(); s.ring.clear(); s.chip.clear(); s.lock.clear();

    if (!k) {
      // HUD-SKILL-R5 Direction A recessed locked socket: solid dark teal gradient, 2px border, inset top shadow, padlock + unlock level.
      const unlockLevel = cell.kind === 'locked' ? cell.unlockLevel : null;
      s.body.fillStyle(toInt(S.lockedBot), 1).fillRoundedRect(-hw, -hh, dw, dh, rad);
      s.body.fillStyle(toInt(S.lockedTop), 1).fillRoundedRect(-hw, -hh, dw, dh * 0.52, { tl: rad, tr: rad, bl: 0, br: 0 });
      s.body.fillStyle(0x000000, 0.35).fillRoundedRect(-hw, -hh, dw, d3(POD.insetShadowH + 1), { tl: rad, tr: rad, bl: 0, br: 0 });
      s.body.lineStyle(d3(POD.rimOff), toInt(S.lockedBorder), 1).strokeRoundedRect(-hw, -hh, dw, dh, rad);
      s.icon.setVisible(false); s.cost.setVisible(false); s.timer.setVisible(false);
      s.lock.setVisible(true).setPosition(0, unlockLevel === null ? 0 : d3(POD.lockDy));
      drawIcon(s.lock, 'lock', d3(POD.lockIcon), toInt(S.lockedIcon));
      s.unlock.setVisible(unlockLevel !== null);
      // I18N-R2 Reuse the short level template for locked skill pods.
      if (unlockLevel !== null) s.unlock.setText(t('hud.chipShort', { level: unlockLevel })).setPosition(0, d3(POD.unlockDy));
      return;
    }

    // HUD-SKILL-R3 Direction A 58x48 pod: recessed dark teal (short), bright teal + cyan rim (ready), deep teal + countdown ring (active).
    const active = k.state === 'active', ready = k.state === 'ready', lit = ready || active;
    const dy = s.down ? d3(POD.pressDy) : 0;
    const shadowCol = ready ? S.tileReadyShadow : active ? S.tileActiveShadow : S.tileOffShadow;
    const topCol = ready ? S.tileReadyTop : active ? S.tileActiveTop : S.tileOffTop;
    const botCol = ready ? S.tileReadyBot : active ? S.tileActiveBot : S.tileOffBot;
    const rimCol = ready ? S.tileReadyBorder : active ? S.tileActiveBorder : S.tileOffBorder;
    const rimW = d3(ready || active ? POD.rimReady : POD.rimOff);

    s.body.fillStyle(toInt(shadowCol), 1).fillRoundedRect(-hw, -hh + d3(POD.shadowDy), dw, dh, rad);
    s.body.fillStyle(toInt(botCol), 1).fillRoundedRect(-hw, -hh + dy, dw, dh, rad);
    s.body.fillStyle(toInt(topCol), 1).fillRoundedRect(-hw, -hh + dy, dw, dh * 0.55, { tl: rad, tr: rad, bl: 0, br: 0 });
    if (ready) {
      s.body.fillStyle(toInt(TOKENS.d4run.hud.lip), 0.45).fillRoundedRect(-hw, hh - d3(POD.insetShadowH) + dy, dw, d3(POD.insetShadowH), { tl: 0, tr: 0, bl: rad, br: rad });
    }
    s.body.lineStyle(rimW, toInt(rimCol), 1).strokeRoundedRect(-hw, -hh + dy, dw, dh, rad);

    // Skill icon: preloaded .webp art when available, dimmed when short of energy.
    const artKey = skillArtKey(k.id);
    const tex = this.scene.textures?.exists?.(artKey) ? artKey : hudIconKey(k.id, 'on');
    s.icon.setVisible(true).setTexture(tex).setDisplaySize(d3(K.icon), d3(K.icon))
      .setAlpha(lit ? 1 : POD.offIconAlpha).setPosition(0, d3(POD.iconDy) + dy);
    if (lit) s.icon.clearTint(); else s.icon.setTint(toInt(S.iconDimTint));
    s.lock.setVisible(false); s.unlock.setVisible(false);

    if (active) {
      // HUD-TOP-R11 perimeter countdown track + cyan progress stroke clockwise from top-centre (Direction A 66x56 rx16).
      const rw = d3(K.tileW + 8), rh = d3(K.tile + 8), rr = d3(K.radius + 2);
      const trackPts = perimeterPath(rw, rh, rr, 1, POD.ringSteps);
      s.ring.lineStyle(d3(K.ring), toInt(TOKENS.d3.white), 0.18).beginPath().moveTo(trackPts[0]!.x, trackPts[0]!.y + dy);
      for (const p of trackPts.slice(1)) s.ring.lineTo(p.x, p.y + dy);
      s.ring.strokePath();
      const pts = perimeterPath(rw, rh, rr, k.ring ?? 1, POD.ringSteps);
      s.ring.lineStyle(d3(K.ring), toInt(S.tileReadyBorder), 1).beginPath().moveTo(pts[0]!.x, pts[0]!.y + dy);
      for (const p of pts.slice(1)) s.ring.lineTo(p.x, p.y + dy);
      s.ring.strokePath();
    }

    // Cost / timer pill (48x18 full pill seated inside the bottom of the pod, 3px padding; Direction A .a-cost).
    const label = active ? s.timer : s.cost, other = active ? s.cost : s.timer;
    const pw = d3(POD.pillW), ph = d3(POD.pillH), px = -pw / 2, py = hh - d3(POD.pillInsetBot) - ph + dy, cy = py + ph / 2;
    other.setVisible(false);
    label.setVisible(true).setText(active ? t('hud.skillSeconds', { n: secs }) : String(k.cost)).setPosition(0, cy);
    if (active) {
      label.setColor(S.timerGold);
      s.chip.fillStyle(toInt(S.timerBg), 1).fillRoundedRect(px, py, pw, ph, ph / 2);
      s.chip.lineStyle(d3(POD.pillStroke), toInt(S.timerGold), 1).strokeRoundedRect(px, py, pw, ph, ph / 2);
    } else if (ready) {
      label.setColor(S.costReadyText);
      s.chip.fillStyle(toInt(S.costReadyBg), 1).fillRoundedRect(px, py, pw, ph, ph / 2);
      s.chip.lineStyle(d3(POD.pillStroke), toInt(S.costReadyBorder), 1).strokeRoundedRect(px, py, pw, ph, ph / 2);
    } else {
      label.setColor(S.costOffText);
      s.chip.fillStyle(toInt(S.costOffBg), 1).fillRoundedRect(px, py, pw, ph, ph / 2);
      s.chip.lineStyle(d3(POD.pillStroke), toInt(S.costOffBorder), 1).strokeRoundedRect(px, py, pw, ph, ph / 2);
    }
  }

  /** HUD-SKILL-R2 Direction A continuous segmented conduit rail tucked behind the pods; tick marks remain visible at 0 energy. */
  private drawBar(): void {
    const q = (h: Half): string => (h.target === null ? 'n' : `${h.shown.toFixed(3)}:${h.target >= 1 ? 1 : 0}`);
    const key = `${q(this.halves[0])}|${q(this.halves[1])}`;
    if (key === this.barKey) return;
    this.barKey = key;
    const e = TOKENS.d4run.energy, bar = this.l.energy.bar, chip = this.l.energy.chip, g = this.bar.clear();
    const tuck = K.railTuck, rx = d3(bar.x - tuck), rw = d3(bar.w + 2 * tuck), ry = d3(bar.y), rh = d3(bar.h);
    const bdr = d3(CONDUIT.border), mid = chip.x + chip.w / 2, visibleHalf = (bar.w - chip.w) / 2;

    // Continuous dark conduit chassis with top highlight border, bottom shadow border, and inset top shade.
    g.fillStyle(toInt(e.railBg), 1).fillRect(rx, ry, rw, rh);
    g.fillStyle(0x000000, 0.38).fillRect(rx, ry, rw, d3(CONDUIT.insetShadowH));
    g.lineStyle(bdr, toInt(e.railTopBorder), 1).lineBetween(rx, ry + bdr / 2, rx + rw, ry + bdr / 2);
    g.lineStyle(bdr, toInt(e.railBotBorder), 1).lineBetween(rx, ry + rh - bdr / 2, rx + rw, ry + rh - bdr / 2);

    // Centre-out fills for each equipped half.
    const fy = ry + d3(CONDUIT.fillPadY), fh = rh - 2 * d3(CONDUIT.fillPadY), fr = d3(CONDUIT.fillRadius);
    for (const side of [0, 1] as const) {
      const half = this.halves[side], on = half.target !== null, k = on ? Math.min(1, Math.max(0, half.shown)) : 0;
      if (!on || k <= 0) continue;
      const ready = half.target !== null && half.target >= 1 && k >= 0.999;
      const reach = chip.w / 2 + visibleHalf * k;
      const fw = d3(reach), fx = side === 0 ? d3(mid - reach) : d3(mid);
      const caps = side === 0 ? { tl: fr, bl: fr, tr: 0, br: 0 } : { tl: 0, bl: 0, tr: fr, br: fr };
      if (ready) {
        g.fillStyle(toInt(e.fillReadyBot), 1).fillRoundedRect(fx, fy, fw, fh, caps);
        g.fillStyle(toInt(e.fillReady), 1).fillRoundedRect(fx, fy, fw, fh * 0.65, caps);
        g.fillStyle(toInt(e.fillReadyTop), 1).fillRoundedRect(fx, fy, fw, fh * 0.28, caps);
      } else {
        g.fillStyle(toInt(e.fillDimBot), 1).fillRoundedRect(fx, fy, fw, fh, caps);
        g.fillStyle(toInt(e.fillDimTop), 1).fillRoundedRect(fx, fy, fw, fh * 0.5, caps);
      }
    }

    // Subtle vertical segment ticks across the entire conduit so 0 energy still reads as a live gauge.
    const tickW = d3(CONDUIT.tickW), step = d3(CONDUIT.tickStep), tickTop = ry + bdr, tickH = rh - 2 * bdr;
    g.fillStyle(toInt(TOKENS.d3.white), CONDUIT.tickAlpha);
    for (let tx = rx + step; tx < rx + rw - tickW; tx += step) {
      g.fillRect(tx, tickTop, tickW, tickH);
    }
  }

  /** HUD-SKILL-R2 Direction A anchored centre energy medallion (62x30 pill): bolt + energy number, charged cyan or zero slate border. */
  private placeChip(energy: number): void {
    const key = String(energy);
    if (key === this.chipKey) return;
    this.chipKey = key;
    const e = TOKENS.d4run.energy, c = this.l.energy.chip, p = cen(c), h = d3(c.h), w = d3(c.w), r = h / 2, zero = energy === 0;
    const text = String(energy);
    if (text !== this.energy.text) this.energy.setText(text);
    this.energy.setColor(zero ? e.coreTextZero : e.coreText);
    this.bolt.setTint(toInt(zero ? e.boltZero : e.fillReady));
    const bCol = zero ? e.coreBorderZero : e.coreBorderCharged;
    const sCol = zero ? e.coreShadow : e.coreChargedShadow;
    const x0 = p.x - w / 2, y0 = p.y - h / 2;
    this.chipG.clear()
      .fillStyle(toInt(sCol), 1).fillRoundedRect(x0, y0 + d3(CONDUIT.coreShadowDy), w, h, r)
      .fillStyle(toInt(e.coreBot), 1).fillRoundedRect(x0, y0, w, h, r)
      .fillStyle(toInt(e.coreTop), 1).fillRoundedRect(x0, y0, w, h * 0.55, { tl: r, tr: r, bl: 0, br: 0 })
      .lineStyle(d3(CONDUIT.coreBorder), toInt(bCol), 1).strokeRoundedRect(x0, y0, w, h, r);
    const boltW = d3(CONDUIT.boltW), gap = d3(CONDUIT.boltGap), total = boltW + gap + this.energy.width, left = p.x - total / 2;
    this.bolt.setPosition(left + boltW / 2, p.y);
    this.energy.setPosition(left + boltW + gap + this.energy.width / 2, p.y);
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
