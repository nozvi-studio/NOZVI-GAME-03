// HUD-TOP-R1..R6 RUN-LOOK-R4 level badge and mango bar; one bar message at a time covers both.
import type Phaser from 'phaser';
import type { GameBalance } from '../config/gameBalance';
import { t } from '../i18n';
import type { Pt } from '../juice/types';
import { motionFor, type Motion } from '../motion';
import { reduceMotion } from '../render/palette';
import { flashAlpha, quotaFlash } from '../ui/barEdgeModel';
import { d3 } from '../ui/layout';
import { FONT_UI, TOKENS, toInt } from '../uiTokens';
import { BarMessage } from './BarMessage';
import { D3_RUN, type D3HudLayout, type R } from './d3HudLayout';
import { HUD_PART } from './hudArt';
import { hudIconKey } from './hudIcons';
import { skillPartKey } from './skillArt';
import { HudFill, hudImage, placePart, type HudImage } from './hudImage';
import type { HudView } from './hudModel';
import type { BarMode } from './topBarModel';

const L = D3_RUN.levelBar;
const BADGE_R = HUD_PART.levelBadge.w / 2;
/** Text centres and the challenge star, from the centre of the badge. */
const CAP = { labelY: -10.8, numberY: 3.2, pipX: 17, pipY: -17, pipScale: 0.45 } as const;
const STROKE = 3.4;
/** The badge covers the start of the lane, so a bar with one mango already shows a little of its fill. */
const FILL_MIN = 0.14;

export class LevelBar {
  private readonly pill: HudImage;
  private readonly fill: HudFill;
  private readonly flash: Phaser.GameObjects.Graphics;
  private readonly badge: Phaser.GameObjects.Container;
  private readonly level: Phaser.GameObjects.Text;
  private readonly pip: HudImage;
  private readonly mango: Phaser.GameObjects.Image;
  private readonly label: Phaser.GameObjects.Text;
  private readonly message: BarMessage;
  private readonly motion: Motion;
  private readonly cfg: GameBalance['motion'];
  private rect: R;
  private view: HudView | null = null;
  private mode: BarMode = { mode: 'progress' };
  private drawKey = '';
  private levelFont = L.capFont as number;
  private quotaTarget = -1;
  private readonly quota = { v: 0 };
  private flashAt = -1;
  private lastMango = false;
  private stopPulse: (() => void) | null = null;

  constructor(private readonly scene: Phaser.Scene, l: D3HudLayout) {
    const F = TOKENS.d4run.family;
    const text = (size: number, color: string): Phaser.GameObjects.Text =>
      scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: `${d3(size)}px`, fontStyle: '900', color }).setOrigin(0.5);
    this.rect = l.levelBar;
    this.motion = motionFor(scene);
    this.cfg = (scene.registry.get('balance') as GameBalance).motion;
    this.pill = hudImage(scene, 'levelPill');
    this.fill = new HudFill(scene, 'levelFill', 'right');
    this.flash = scene.add.graphics().setAlpha(0);
    const mango = skillPartKey('mangoBig', false);
    this.mango = scene.add.image(0, 0, scene.textures.exists(mango) ? mango : hudIconKey('mango')).setDisplaySize(d3(L.mangoW), d3(L.mangoH));
    this.label = text(L.quotaFont, F.text).setOrigin(1, 0.5).setStroke(F.outline, d3(STROKE)).setName('quota-label');
    const disc = hudImage(scene, 'levelBadge').setPosition(0, d3(HUD_PART.levelBadge.h / 2 - BADGE_R));
    // I18N-R2 The level cap is player text, even when abbreviated.
    const cap = text(L.capLabelFont, F.capLabel).setText(t('hud.levelAbbr')).setPosition(0, d3(CAP.labelY));
    this.level = text(L.capFont, F.capNumber).setPosition(0, d3(CAP.numberY)).setName('level');
    this.pip = hudImage(scene, 'scoreStar').setPosition(d3(CAP.pipX), d3(CAP.pipY)).setName('level-pip').setVisible(false);
    this.pip.setDisplaySize(d3(HUD_PART.scoreStar.w * CAP.pipScale), d3(HUD_PART.scoreStar.h * CAP.pipScale));
    this.badge = scene.add.container(0, 0, [disc, cap, this.level, this.pip]).setName('level-badge');
    this.message = new BarMessage(scene);
    this.place(l);
  }

  place(l: D3HudLayout): void {
    const r = this.rect = l.levelBar;
    placePart(this.pill, 'levelPill', r.x + L.pillX, r.y + L.pillY);
    this.badge.setPosition(d3(r.x + BADGE_R), d3(r.y + BADGE_R));
    this.fill.place(r.x + L.laneX, r.y + L.laneY);
    const lane = HUD_PART.levelFill;
    this.flash.clear().fillStyle(toInt(TOKENS.d3.white), 1)
      .fillRoundedRect(d3(r.x + L.laneX), d3(r.y + L.laneY), d3(lane.w), d3(lane.h), d3(lane.h / 2));
    this.message.place(r);
    this.drawKey = '';
    this.draw();
    for (const o of [this.mango, this.label]) this.motion.rebase(o);
  }

  apply(v: HudView, bar: BarMode): void {
    this.view = v;
    this.mode = bar;
    this.syncQuota(v.quotaFill);
    this.draw();
    if (v.quotaLast !== this.lastMango) this.pulse(v.quotaLast);
  }

  /** MOT-4-R8 a white overlay on the bar fades over motion.d3.flashMs. */
  tick(now: number): void {
    if (this.flashAt < 0) return;
    const a = flashAlpha(now - this.flashAt, this.cfg.d3.flashMs);
    this.flash.setAlpha(a);
    if (a === 0) this.flashAt = -1;
  }

  point(): Pt { return { x: d3(this.rect.x + this.rect.w / 2), y: d3(this.rect.y + this.rect.h / 2) }; }

  bump(scale: number, ms: number): void {
    for (const o of [this.mango, this.label]) this.motion.snap(o, scale, ms, () => { this.lastMango = false; }); // re-arm the pulse the bump interrupted
  }

  /** Reduce Motion changed: the next apply starts the pulse again if it may. */
  motionChanged(): void { this.pulse(false); }

  /** MOT-4-R8 the mango pulses while one mango is left. */
  private pulse(on: boolean): void {
    this.lastMango = on;
    this.stopPulse?.();
    this.stopPulse = on ? this.motion.pulse(this.mango) : null;
  }

  private syncQuota(quota: number): void {
    if (quota === this.quotaTarget) return;
    const prev = this.quotaTarget, jump = prev < 0 || quota < prev;
    this.quotaTarget = quota;
    if (quotaFlash(prev, quota) && !reduceMotion()) { this.flashAt = this.scene.time.now; this.flash.setAlpha(1); }
    if (!jump) this.bump(this.cfg.releaseOvershoot, this.cfg.tapUpMs);
    this.motion.ease(this.quota, quota, jump ? 0 : this.cfg.barEaseMs, () => { this.draw(); });
  }

  /** Share of the lane that is filled. HUD-TOP-R6: full at a level-up, then it drains to the new level's value. */
  private share(): number {
    if (this.mode.mode === 'full') return 1;
    return this.mode.mode === 'drain' ? 1 - this.mode.k * (1 - this.quota.v) : this.quota.v;
  }

  private draw(): void {
    const v = this.view, msg = this.mode.mode === 'message' ? this.mode.msg : null;
    const share = msg ? 0 : this.share();
    this.fill.show(share > 0 ? HUD_PART.levelFill.w * (FILL_MIN + (1 - FILL_MIN) * share) : 0);
    const key = [msg?.text, msg?.tone, v?.level, v?.challenge, v?.maxed, v?.quota.done, v?.quota.total].join('|');
    if (key === this.drawKey) return;
    this.drawKey = key;
    this.message.show(msg);
    this.badge.setVisible(!msg);
    this.pill.setVisible(!msg);
    this.label.setVisible(!msg && !!v);
    this.mango.setVisible(!msg && !!v && !v.maxed);
    if (!v) return;
    this.setLevel(v.level);
    this.pip.setVisible(v.challenge || v.maxed);
    this.placeLabel(v.maxed ? v.quota.done.toUpperCase() : `${v.quota.done}${v.quota.total}`, v.maxed);
  }

  private setLevel(level: number): void {
    const text = String(level), font = text.length > 1 ? L.capFontWide : L.capFont;
    if (font !== this.levelFont) { this.levelFont = font; this.level.setFontSize(`${d3(font)}px`); }
    if (text !== this.level.text) this.level.setText(text);
  }

  /** "2/6" ends at the right end of the lane, the mango stands before it; MAX stands alone in the middle. */
  private placeLabel(text: string, centred: boolean): void {
    if (text !== this.label.text) this.label.setText(text);
    const x = centred ? d3(this.rect.x + L.maxCenter) + this.label.width / 2 : d3(this.rect.x + L.labelRight), y = d3(this.rect.y + L.pillY + L.pillH / 2);
    const mangoX = x - this.label.width - d3(L.mangoGap + L.mangoW / 2) + d3(STROKE / 2);
    if (x === this.label.x && y === this.label.y && mangoX === this.mango.x) return; // keep a running bump intact
    this.label.setPosition(x, y);
    this.mango.setPosition(mangoX, y);
    for (const o of [this.mango, this.label]) this.motion.rebase(o);
  }
}
