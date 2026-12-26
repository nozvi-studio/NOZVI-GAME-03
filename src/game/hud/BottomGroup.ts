import type Phaser from 'phaser';
import { FONT_UI, TOKENS } from '../uiTokens';
import { d3 } from '../ui/layout';
import { D3_RUN, hintPlacement, type D3HudLayout } from './d3HudLayout';
import type { HudView } from './hudModel';
import type { GameBalance } from '../config/gameBalance';
import { fingerPose, fingerShown } from './fingerHintModel';
import { SWIPE_HAND_KEY } from './hudIcons';
import { HUD_PART } from './hudArt';
import { hudImage, type HudImage } from './hudImage';

/** From the centre of the hint area, in D3 px: the picture points up, its fingertip is left of the middle. */
const HAND = { y: 1.5, tipX: -3.5, pressScale: 0.94 } as const;
const TRAIL = { y: -32.5, before: 6 } as const;

// D3-R9 HUD-SKILL-R1 RUN-LOOK-R9 bottom group: the swiping hand with its trail, and the steer hint under it; energy and skills live in SkillRow.
export class BottomGroup {
  private readonly hint: Phaser.GameObjects.Text;
  private readonly track: Phaser.GameObjects.Container;
  private readonly trail: HudImage;
  private readonly hand: Phaser.GameObjects.Image;
  private readonly cfg: GameBalance['motion'];
  private last: HudView | null = null;
  private touch = false; private reduced = false; private fingerOn = false;
  private stormKey: boolean | null = null; private hintsOn = true;

  constructor(private readonly scene: Phaser.Scene, private l: D3HudLayout) {
    const H = D3_RUN.hint;
    this.hint = scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: `${d3(H.font)}px`, fontStyle: '900', color: TOKENS.d4run.hud.labelLight })
      .setOrigin(0.5).setStroke(TOKENS.d4run.steer.textStroke, d3(H.stroke)).setName('steer-hint').setVisible(false);
    this.cfg = (scene.registry.get('balance') as GameBalance).motion;
    this.trail = hudImage(scene, 'swipeTrail').setOrigin(0, 0.5).setName('swipe-trail').setVisible(false);
    this.hand = scene.add.image(0, 0, '').setVisible(false).setName('first-input-finger');
    this.track = scene.add.container(0, 0, [this.trail, this.hand]).setName('steer-track-group').setVisible(false);
    const startX = HAND.tipX - this.cfg.d3.hintTravelPx / 2 - TRAIL.before;
    this.trail.setPosition(d3(startX), d3(TRAIL.y));
    this.hand.setPosition(0, d3(HAND.y));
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

  /** D3-R26 C3: touch only; reduced motion makes the hand static at centre. */
  setTouch(touch: boolean, reduced: boolean): void { this.touch = touch; this.reduced = reduced; this.syncHint(this.last); }

  /** META3-R15 Show Hints setting gates the finger guide. */
  setHints(on: boolean): void { this.hintsOn = on; this.syncHint(this.last); }

  /** D3-R26 per-frame hand glide with its trail; early-outs while hidden. */
  tick(now: number): void {
    if (!this.fingerOn) return;
    if (!this.hand.visible && this.scene.textures.exists(SWIPE_HAND_KEY)) this.hand.setTexture(SWIPE_HAND_KEY).setVisible(true); // PLAY does not wait for a slow download
    const p = fingerPose(now, this.reduced, this.cfg.d3);
    const k = p.press ? HAND.pressScale : 1, H = D3_RUN.hint, trail = HUD_PART.swipeTrail;
    this.hand.setPosition(d3(p.dx), d3(HAND.y)).setAlpha(p.alpha).setDisplaySize(d3(H.handW * k), d3(H.handH * k));
    this.trail.setVisible(p.trail > 0).setAlpha(p.alpha).setDisplaySize(d3(trail.w * p.trail), d3(trail.h));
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
