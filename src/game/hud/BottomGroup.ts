import type Phaser from 'phaser';
import { FONT_UI, TOKENS, toInt } from '../uiTokens';
import { d3 } from '../ui/layout';
import { D3_RUN, hintPlacement, type D3HudLayout } from './d3HudLayout';
import type { HudView } from './hudModel';
import type { Balance } from '../../core';
import { fingerPose, fingerShown } from './fingerHintModel';

const T = TOKENS.d3;
// D3-R26 first-input finger glyph proportions (360-wide D3 px): tip radius, body size, gap left of the hint text, y offset, press scale.
const FINGER = { tip: 7, bodyW: 12, bodyH: 18, gap: 18, dy: 6, pressScale: 0.88, outline: 2 } as const;

// D3-R9 + HUD-SKILL-R1 bottom group: only the steer hint (R2) and the first-input finger; energy and skills live in SkillRow.
export class BottomGroup {
  private readonly hint: Phaser.GameObjects.Text;
  private readonly cfg: Balance['motion'];
  private last: HudView | null = null;
  private readonly finger: Phaser.GameObjects.Graphics; private touch = false; private reduced = false; private fingerOn = false;
  private placedText = ''; private fingerX = 0; private fingerY = 0;
  private stormKey: boolean | null = null;

  constructor(private readonly scene: Phaser.Scene, private l: D3HudLayout) {
    const H = D3_RUN.hint;
    this.hint = scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: `${d3(H.font)}px`, fontStyle: '900', color: TOKENS.d4run.hud.labelLight })
      .setOrigin(0.5).setName('steer-hint').setVisible(false);
    this.cfg = (scene.registry.get('balance') as Balance).motion;
    this.finger = this.buildFinger();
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

  /** D3-R26 C4: the finger glyph is drawn once (white tip with ink outline over a rounded body), origin at the tip centre. */
  private buildFinger(): Phaser.GameObjects.Graphics {
    const F = FINGER, g = this.scene.add.graphics().setName('first-input-finger').setVisible(false);
    g.fillStyle(toInt(T.white), 1).fillRoundedRect(-d3(F.bodyW) / 2, 0, d3(F.bodyW), d3(F.bodyH), d3(F.bodyW) / 2);
    g.fillCircle(0, 0, d3(F.tip)).lineStyle(d3(F.outline), toInt(T.inkDeep), 1).strokeCircle(0, 0, d3(F.tip));
    return g;
  }
  /** D3-R26 C3: touch only; reduced motion makes the glyph static. */
  setTouch(touch: boolean, reduced: boolean): void { this.touch = touch; this.reduced = reduced; this.syncHint(this.last); }
  /** D3-R26 per-frame finger pose; early-outs while hidden. */
  tick(now: number): void {
    if (!this.fingerOn) return;
    const p = fingerPose(now, this.reduced, this.cfg.d3);
    this.finger.setPosition(this.fingerX + d3(p.dx), this.fingerY).setAlpha(p.alpha).setScale(p.press ? FINGER.pressScale : 1);
  }

  private placeHint(): void {
    const h = this.l.hint; if (!h) return;
    this.placedText = this.hint.text;
    const hintW = this.hint.width / d3(1);
    const p = hintPlacement(this.l, hintW, FINGER, [], this.cfg.d3.hintTravelPx);
    if (!p) return;
    this.hint.setPosition(d3(p.hint.cx), d3(p.hint.cy));
    this.fingerX = d3(p.finger.x);
    this.fingerY = d3(p.finger.y);
  }
  /** D3-R9 R2: the wait prompt is white text under the board; no hint slot in D-pad mode, so it is hidden there. */
  private syncHint(v: HudView | null): void {
    const wait = this.l.hint ? v?.wait ?? null : null, show = wait !== null;
    if (this.hint.visible !== show) this.hint.setVisible(show);
    if (show && wait !== this.hint.text) this.hint.setText(wait);
    if (show && wait !== this.placedText) this.placeHint();
    this.fingerOn = fingerShown(this.touch, !!this.l.hint, show); this.finger.setVisible(this.fingerOn);
  }
}
