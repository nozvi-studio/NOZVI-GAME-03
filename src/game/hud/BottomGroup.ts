import type Phaser from 'phaser';
import { FONT_UI, TOKENS, toInt } from '../uiTokens';
import { d3 } from '../ui/layout';
import { D3_RUN, hintPlacement, type D3HudLayout } from './d3HudLayout';
import type { HudView } from './hudModel';
import type { GameBalance } from '../config/gameBalance';
import { fingerPose, fingerShown } from './fingerHintModel';
import { hudIconKey } from './hudIcons';

// Direction A "Stacked Motion Track" constants (hud-energy-steer.html #dir-a, 360-wide D3 px).
const TRACK = {
  border: 2, bgAlpha: 0.78, insetShadowH: 2, insetShadowAlpha: 0.3,
  chevInset: 14, chevFont: 16, chevAlpha: 0.8,
  trailInset: 34, trailH: 4, trailOuterAlpha: 0.2, trailCoreFrac: 0.55, trailCoreAlpha: 0.65,
  handPressScale: 0.92, handDy: 3,
} as const;

// D3-R9 + HUD-SKILL-R1 bottom group: Direction A stacked motion track (above) + steer-hint text (below); energy and skills live in SkillRow.
export class BottomGroup {
  private readonly hint: Phaser.GameObjects.Text;
  private readonly track: Phaser.GameObjects.Container;
  private readonly trackG: Phaser.GameObjects.Graphics;
  private readonly chevL: Phaser.GameObjects.Text;
  private readonly chevR: Phaser.GameObjects.Text;
  private readonly hand: Phaser.GameObjects.Image;
  private readonly cfg: GameBalance['motion'];
  private last: HudView | null = null;
  private touch = false; private reduced = false; private fingerOn = false;
  private stormKey: boolean | null = null; private hintsOn = true;

  constructor(scene: Phaser.Scene, private l: D3HudLayout) {
    const H = D3_RUN.hint, S = TOKENS.d4run.steer;
    this.hint = scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: `${d3(H.font)}px`, fontStyle: '900', color: TOKENS.d4run.hud.labelLight })
      .setOrigin(0.5).setShadow(0, d3(H.shadowY), S.textShadow, 0, false, true).setName('steer-hint').setVisible(false);
    this.cfg = (scene.registry.get('balance') as GameBalance).motion;
    this.trackG = scene.add.graphics().setName('steer-track');
    const chevStyle = { fontFamily: FONT_UI, fontSize: `${d3(TRACK.chevFont)}px`, fontStyle: '900', color: S.chevron };
    this.chevL = scene.add.text(0, 0, '‹', chevStyle).setOrigin(0.5).setAlpha(TRACK.chevAlpha);
    this.chevR = scene.add.text(0, 0, '›', chevStyle).setOrigin(0.5).setAlpha(TRACK.chevAlpha);
    this.hand = scene.add.image(0, 0, hudIconKey('hand')).setDisplaySize(d3(H.hand), d3(H.hand)).setName('first-input-finger');
    this.track = scene.add.container(0, 0, [this.trackG, this.chevL, this.chevR, this.hand]).setName('steer-track-group').setVisible(false);
    this.paintTrack();
    this.placeHint();
  }

  /** D3-R9 R4: re-place the hint on a new layout (D-pad toggled mid-run). */
  place(l: D3HudLayout): void {
    this.l = l;
    this.placeHint();
    this.syncHint(this.last);
  }

  apply(v: HudView, storm = false): void {
    this.last = v;
    if (this.stormKey !== storm) {
      this.stormKey = storm;
      this.hint.setColor(storm ? TOKENS.d4run.hud.labelStorm : TOKENS.d4run.hud.labelLight);
    }
    this.syncHint(v);
  }

  /** Direction A swipe-rail capsule: dark-teal pill, subtle inset top shadow, left/right chevrons, glowing cyan trail. */
  private paintTrack(): void {
    const H = D3_RUN.hint, S = TOKENS.d4run.steer;
    const w = d3(H.trackW), h = d3(H.trackH), hw = w / 2, hh = h / 2, r = h / 2;
    const g = this.trackG.clear();
    g.fillStyle(toInt(S.trackBg), TRACK.bgAlpha).fillRoundedRect(-hw, -hh, w, h, r);
    g.fillStyle(0x000000, TRACK.insetShadowAlpha).fillRoundedRect(-hw, -hh, w, d3(TRACK.insetShadowH + 2), { tl: r, tr: r, bl: 0, br: 0 });
    g.lineStyle(d3(TRACK.border), toInt(S.trackBorder), 1).strokeRoundedRect(-hw, -hh, w, h, r);

    const trailW = w - 2 * d3(TRACK.trailInset), trailH = d3(TRACK.trailH), coreW = trailW * TRACK.trailCoreFrac;
    g.fillStyle(toInt(S.trail), TRACK.trailOuterAlpha).fillRoundedRect(-trailW / 2, -trailH / 2, trailW, trailH, trailH / 2);
    g.fillStyle(toInt(S.trail), TRACK.trailCoreAlpha).fillRoundedRect(-coreW / 2, -trailH / 2, coreW, trailH, trailH / 2);

    const cx = hw - d3(TRACK.chevInset);
    this.chevL.setPosition(-cx, -d3(1));
    this.chevR.setPosition(cx, -d3(1));
    this.hand.setPosition(0, d3(TRACK.handDy));
  }

  /** D3-R26 C3: touch only; reduced motion makes the hand static at centre. */
  setTouch(touch: boolean, reduced: boolean): void { this.touch = touch; this.reduced = reduced; this.syncHint(this.last); }

  /** META3-R15 Show Hints setting gates the finger guide. */
  setHints(on: boolean): void { this.hintsOn = on; this.syncHint(this.last); }

  /** D3-R26 per-frame hand glide along the swipe rail; early-outs while hidden. */
  tick(now: number): void {
    if (!this.fingerOn) return;
    const p = fingerPose(now, this.reduced, this.cfg.d3);
    const sz = d3(D3_RUN.hint.hand) * (p.press ? TRACK.handPressScale : 1);
    this.hand.setPosition(d3(p.dx), d3(TRACK.handDy)).setAlpha(p.alpha).setDisplaySize(sz, sz);
  }

  private placeHint(): void {
    const p = hintPlacement(this.l);
    if (!p) return;
    this.track.setPosition(d3(p.track.x + p.track.w / 2), d3(p.track.y + p.track.h / 2));
    this.hint.setPosition(d3(p.hint.cx), d3(p.hint.cy));
  }

  /** D3-R9 R2: the wait prompt is white text under the board; no hint slot in D-pad mode, so both track and text hide there. */
  private syncHint(v: HudView | null): void {
    const wait = this.l.hint ? v?.wait ?? null : null, show = wait !== null;
    if (this.hint.visible !== show) this.hint.setVisible(show);
    if (show && wait !== this.hint.text) this.hint.setText(wait);
    this.fingerOn = fingerShown(this.touch, !!this.l.hint, show, this.hintsOn);
    if (this.track.visible !== this.fingerOn) this.track.setVisible(this.fingerOn);
  }
}
