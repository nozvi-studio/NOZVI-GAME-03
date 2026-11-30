import type Phaser from 'phaser';
import { FONT_TITLE, FONT_UI, TOKENS, toInt } from '../uiTokens';
import { d3, ui } from '../ui/layout';
import { bindPress } from '../scenes/ui';
import { attachFeedback } from '../ui/feedback';
import { quotaFlash, flashAlpha } from '../ui/barEdgeModel';
import { hudIconKey } from './hudIcons';
import { D3_RUN, D4_RUN, type D3HudLayout, type R } from './d3HudLayout';
import { scoreLabel, type HudView } from './hudModel';
import type { BarMode } from './topBarModel';
import type { HudTarget, Pt } from '../juice/types';
import type { Balance } from '../../core';
import { motionFor, type Motion } from '../motion';
import { reduceMotion } from '../render/palette';

// Mockup px of the pause glyph (U5-R1 bigger glyph: bars at x -10..-3 and 3..10).
const M = { pauseBarW: 7, pauseBarH: 22, pauseBarX: 10, pauseGap: 3, pauseRadius: 3, playHalf: 11, playBack: 8, playTip: 11, disabledAlpha: 0.4 } as const;
// HUD-TOP-R3 star pip on the cap and the scrim inset from the bar end (mockup px).
const STAR_PX = 12, SCRIM_INSET = 4;
const cen = (r: R): { x: number; y: number } => ({ x: d3(r.x + r.w / 2), y: d3(r.y + r.h / 2) });

function drawFlatPill(g: Phaser.GameObjects.Graphics, w: number, h: number, lip: number, border: number, surface: number, borderColor: number, lipColor: number, innerLip: number): void {
  const r = h / 2;
  g.clear();
  g.fillStyle(lipColor, 0.65).fillRoundedRect(-w / 2, -h / 2 + lip, w, h, r);
  g.fillStyle(innerLip, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
  g.fillStyle(surface, 1).fillRoundedRect(-w / 2, -h / 2, w, h - lip * 0.6, r);
  g.lineStyle(border, borderColor, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
}

// D4-P5-R2 unified flat top bar: white round pause, merged level/progress bar (HUD-TOP-R1..R6), fixed-width score pill (HUD-TOP-R4).
export class HudTop {
  readonly pauseButton: Phaser.GameObjects.Container;
  private readonly pauseBg: Phaser.GameObjects.Graphics;
  private readonly pauseG: Phaser.GameObjects.Graphics;
  private readonly barG: Phaser.GameObjects.Graphics;
  private readonly fillG: Phaser.GameObjects.Graphics;
  private readonly flashG: Phaser.GameObjects.Graphics;
  private readonly capG: Phaser.GameObjects.Graphics;
  private readonly cap: Phaser.GameObjects.Container;
  private readonly capLv: Phaser.GameObjects.Text;
  private readonly capNum: Phaser.GameObjects.Text;
  private readonly capStar: Phaser.GameObjects.Image;
  private readonly scrim: Phaser.GameObjects.Graphics;
  private readonly labelIcon: Phaser.GameObjects.Image;
  private readonly label: Phaser.GameObjects.Text;
  private readonly msgIcon: Phaser.GameObjects.Image;
  private readonly msgText: Phaser.GameObjects.Text;
  private readonly scorePill: Phaser.GameObjects.Graphics;
  private readonly scoreIcon: Phaser.GameObjects.Image;
  private readonly score: Phaser.GameObjects.Text;
  private pauseKey = '';
  private readonly pos: Record<'score' | 'levelBar', Pt>;
  private readonly motion: Motion;
  private readonly cfg: Balance['motion'];
  private scoreTarget = -1;
  private readonly scoreEase = { v: 0 };
  private quotaTarget = -1;
  private readonly quotaEase = { v: 0 };
  private view: HudView | null = null;
  private mode: BarMode = { mode: 'progress' };
  private modeKey = '';
  private storm = false;
  private flashAt = -1;
  private cueKey = '';
  private stopQuota: (() => void) | null = null;
  private drawKey = '';
  private bounce = false;
  private readonly colours = new Map<Phaser.GameObjects.Text, string>();
  private msgFitKey = '';
  private msgFont = d3(D3_RUN.levelBar.font);

  constructor(private readonly scene: Phaser.Scene, private l: D3HudLayout, onPause: () => void) {
    const d4run = TOKENS.d4run;
    const H = d4run.hud;
    const surf = toInt(H.surface), bdr = toInt(H.border), lipC = toInt(H.lip), inLip = toInt(H.innerLip), bdrPx = d3(D4_RUN.top.border);

    // Pause: glossy porcelain-white circle 48px with tactile lip matching gameplay.png.
    const pd = d3(l.pause.w), pr = pd / 2, pc = cen(l.pause), plip = d3(D4_RUN.top.pauseLip);
    this.pauseBg = scene.add.graphics();
    const paintPauseBg = (pressed: boolean): void => {
      const dy = pressed ? plip * 0.6 : 0;
      this.pauseBg.clear();
      this.pauseBg.fillStyle(lipC, 0.65).fillCircle(0, plip, pr);
      this.pauseBg.fillStyle(inLip, 1).fillCircle(0, dy, pr);
      this.pauseBg.fillStyle(surf, 1).fillCircle(0, dy - plip * 0.35, pr * 0.92);
      this.pauseBg.lineStyle(bdrPx, bdr, 1).strokeCircle(0, dy, pr);
    };
    paintPauseBg(false);
    this.pauseG = scene.add.graphics().setName('pause-glyph');
    const vis = scene.add.container(0, 0, [this.pauseBg, this.pauseG]);
    this.pauseButton = scene.add.container(pc.x, pc.y, [vis]).setName('pause-button').setSize(pd, pd).setInteractive({ useHandCursor: true });
    const fb = attachFeedback(scene, vis, 'hudButton', { source: this.pauseButton });
    bindPress(
      this.pauseButton,
      () => { fb.press(); paintPauseBg(true); this.pauseG.setY(plip * 0.6); },
      () => { fb.release(); paintPauseBg(false); this.pauseG.setY(0); },
      () => fb.fire(onPause),
      true,
    );

    // Merged level/progress bar (HUD-TOP-R1): layers are painted in drawBar.
    const L = D3_RUN.levelBar;
    this.barG = scene.add.graphics();
    this.fillG = scene.add.graphics();
    this.flashG = scene.add.graphics().setAlpha(0);
    this.capG = scene.add.graphics();
    this.capLv = scene.add.text(0, 0, 'LV', { fontFamily: FONT_UI, fontSize: `${d3(L.capLabelFont)}px`, fontStyle: '900', color: H.ink }).setOrigin(0.5);
    this.capNum = scene.add.text(0, 0, '', { fontFamily: FONT_TITLE, fontSize: `${d3(L.capFont)}px`, color: H.ink }).setOrigin(0.5).setName('level');
    this.capStar = scene.add.image(0, 0, hudIconKey('star')).setDisplaySize(d3(STAR_PX), d3(STAR_PX));
    this.cap = scene.add.container(0, 0, [this.capG, this.capLv, this.capNum, this.capStar]);
    this.scrim = scene.add.graphics();
    this.labelIcon = scene.add.image(0, 0, hudIconKey('mango')).setDisplaySize(d3(L.mangoIcon), d3(L.mangoIcon));
    this.label = scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: `${d3(L.font)}px`, fontStyle: '900', color: '#FFFFFF' }).setOrigin(1, 0.5).setName('quota-label');
    this.msgIcon = scene.add.image(0, 0, hudIconKey('up')).setDisplaySize(d3(L.msgIcon), d3(L.msgIcon)).setVisible(false);
    this.msgText = scene.add.text(0, 0, '', { fontFamily: FONT_TITLE, fontSize: `${d3(L.font)}px`, color: d4run.bar.goldInk }).setOrigin(0.5).setName('bar-message').setVisible(false);

    // Score: fixed rect (HUD-TOP-R4), no per-digit width.
    this.scorePill = scene.add.graphics();
    this.scoreIcon = scene.add.image(0, 0, hudIconKey('star')).setDisplaySize(d3(D3_RUN.score.icon), d3(D3_RUN.score.icon));
    this.score = scene.add.text(0, 0, '', { fontFamily: FONT_UI, fontSize: `${d3(D3_RUN.score.font)}px`, fontStyle: '900', color: H.ink }).setOrigin(0, 0.5).setName('score');

    this.motion = motionFor(scene);
    this.cfg = (scene.registry.get('balance') as Balance).motion;
    this.pos = { score: cen(l.score), levelBar: cen(l.levelBar) };
    this.layoutScore();
    this.drawBar();
    for (const o of [this.labelIcon, this.label]) this.motion.rebase(o);
  }

  place(l: D3HudLayout): void {
    this.l = l;
    this.pos.score = cen(l.score); this.pos.levelBar = cen(l.levelBar);
    this.layoutScore(); this.drawBar();
  }

  apply(v: HudView, bar: BarMode, paused: boolean, pauseEnabled: boolean, storm = false): void {
    this.view = v; this.storm = storm;
    this.setMode(bar);
    if (v.scoreValue !== this.scoreTarget) this.retargetScore(v.scoreValue);
    this.syncBars(v.quotaFill);
    this.drawBar();
    this.syncCues(v);
    const pk = `${paused}|${pauseEnabled}`;
    if (pk === this.pauseKey) return;
    this.pauseKey = pk;
    if (this.pauseButton.input) this.pauseButton.input.enabled = pauseEnabled;
    this.pauseButton.setAlpha(pauseEnabled ? 1 : M.disabledAlpha);
    this.drawPause(paused);
  }

  // HUD-TOP-R6 a gold message bounces once when it appears.
  private setMode(bar: BarMode): void {
    const key = bar.mode === 'message' ? `message|${bar.msg.text}|${bar.msg.tone}` : bar.mode;
    const entered = key !== this.modeKey;
    this.modeKey = key;
    this.mode = bar;
    this.bounce = entered && bar.mode === 'message' && bar.msg.tone === 'gold' && !reduceMotion();
  }

  // HUD-TOP-R1..R6 merged level/progress bar: flush "LV n" cap, gold fill, scrim label with mango icon; or one bar message.
  private drawBar(): void {
    const v = this.view, mode = this.mode;
    const L = D3_RUN.levelBar, r = this.l.levelBar;
    const key = [this.modeKey, mode.mode === 'drain' ? Math.round(mode.k * 1000) : '', v?.level, v?.challenge, v?.maxed, v?.quota.done, v?.quota.total,
      this.storm, Math.round(this.quotaEase.v * 1000), r.x, r.y, r.w, r.h].join('|');
    if (key === this.drawKey) return;
    this.drawKey = key;
    const T = TOKENS.d4run, B = T.bar, msg = mode.mode === 'message' ? mode.msg : null;
    const { x, y, w, h } = { x: d3(r.x), y: d3(r.y), w: d3(r.w), h: d3(r.h) }, rad = h / 2;
    const capW = msg ? 0 : d3(L.capW), trackX = x + capW, trackW = w - capW;
    const g = this.barG.clear();
    drawFlatPill(g, w, h, d3(D4_RUN.top.pillLip), d3(D4_RUN.top.border), toInt(T.hud.surface), toInt(T.hud.border), toInt(T.hud.lip), toInt(T.hud.innerLip));
    g.setPosition(x + w / 2, y + h / 2);
    this.flashG.clear().fillStyle(toInt(TOKENS.d3.white), 1).fillRoundedRect(x + 2, y + 2, w - 4, h - 4, rad - 2);
    const shownFill = this.quotaEase.v;
    const f = this.fillG.clear();
    const rightCaps = { tl: 0, bl: 0, tr: rad - 2, br: rad - 2 };
    if (msg) {
      const tint = msg.tone === 'gold' ? T.hud.mango : msg.tone === 'cyan' ? B.cyanTint : msg.tone === 'mint' ? B.mintTint : B.warnTint;
      f.fillStyle(toInt(tint), 1).fillRoundedRect(x + 2, y + 2, w - 4, h - 4, rad - 2);
    } else {
      const k = mode.mode === 'full' ? 1 : mode.mode === 'drain' ? 1 - mode.k * (1 - shownFill) : shownFill;
      f.fillStyle(toInt(T.hud.track), 1).fillRoundedRect(trackX, y + 2, trackW - 2, h - 4, rightCaps);
      if (k > 0) f.fillStyle(toInt(T.hud.mango), 1).fillRoundedRect(trackX, y + 2, Math.max(d3(4), (trackW - 2) * k), h - 4, rightCaps);
    }
    // cap: "LV" + number; gold with a star pip on challenge / max (ink stays dark: never white on gold)
    const gold = !!v && (v.challenge || v.maxed);
    this.cap.setVisible(!msg);
    if (!msg) {
      const c = this.capG.clear();
      c.fillStyle(toInt(gold ? B.capChallenge : T.hud.surface), 1).fillRoundedRect(x + 2, y + 2, capW - 2, h - 4, { tl: rad - 2, bl: rad - 2, tr: 0, br: 0 });
      const ink = gold ? B.goldInk : T.hud.ink, cx = x + capW / 2;
      this.setColour(this.capLv, ink).setPosition(cx, y + h * 0.3);
      this.setColour(this.capNum.setText(String(v?.level ?? '')), ink).setPosition(cx, y + h * 0.68);
      this.capStar.setVisible(gold).setPosition(x + capW - d3(STAR_PX), y + d3(STAR_PX));
    }
    // right label: scrim pill + mango icon + "n/N" (white on scrim) or "MAX" (gold ink on gold)
    const showLabel = !msg && !!v, maxed = !!v?.maxed;
    this.label.setVisible(showLabel); this.labelIcon.setVisible(showLabel && !maxed); this.scrim.setVisible(showLabel && !maxed);
    if (showLabel && v) {
      if (maxed) {
        this.setColour(this.label.setText(v.quota.done.toUpperCase()).setOrigin(0.5), B.goldInk).setPosition(trackX + trackW / 2, y + h / 2);
        this.motion.rebase(this.label);
      }
      else this.layoutLabel(`${v.quota.done}${v.quota.total}`, x + w, y + h / 2, this.storm ? T.hud.labelStorm : T.hud.labelLight);
    }
    // message: icon + text centred on the whole bar
    this.msgIcon.setVisible(!!msg); this.msgText.setVisible(!!msg);
    if (msg) {
      const ink = msg.tone === 'gold' ? B.goldInk : msg.tone === 'cyan' ? B.cyanInk : msg.tone === 'mint' ? B.mintInk : B.warnInk;
      this.setColour(this.msgText.setText(msg.text), ink);
      this.fitMessage(msg.text, w);
      this.msgIcon.setTexture(hudIconKey(msg.icon)).setDisplaySize(d3(L.msgIcon), d3(L.msgIcon)).setTint(toInt(ink));
      const total = d3(L.msgIcon) + d3(L.msgGap) + this.msgText.width, x0 = x + (w - total) / 2;
      this.msgIcon.setPosition(x0 + d3(L.msgIcon) / 2, y + h / 2);
      this.msgText.setPosition(x0 + d3(L.msgIcon) + d3(L.msgGap) + this.msgText.width / 2, y + h / 2);
      for (const o of [this.msgIcon, this.msgText]) this.motion.rebase(o);
      if (this.bounce) { this.bounce = false; this.motion.snap(this.msgText, this.cfg.releaseOvershoot, this.cfg.tapUpMs); }
    }
  }

  // HUD-TOP-R5 runtime fit: a message wider than the bar lane shrinks its font down to the 14 px design minimum (never an ellipsis).
  // Keyed on text + bar width so the per-frame apply never re-renders the text.
  private fitMessage(text: string, barW: number): void {
    const key = `${text}|${barW}`;
    if (key === this.msgFitKey) return;
    this.msgFitKey = key;
    const L = D3_RUN.levelBar, base = d3(L.font);
    const lane = barW - 2 * d3(L.scrimPadX) - d3(L.msgIcon) - d3(L.msgGap);
    this.setMsgFont(base);
    const tw = this.msgText.width;
    if (tw > lane) this.setMsgFont(Math.max(d3(L.msgMinFont), Math.floor(base * lane / tw)));
  }

  private setMsgFont(px: number): void {
    if (px === this.msgFont) return;
    this.msgFont = px;
    this.msgText.setFontSize(`${px}px`);
  }

  // setColor re-renders the text texture, so only call it when the colour changes.
  private setColour(t: Phaser.GameObjects.Text, c: string): Phaser.GameObjects.Text {
    if (this.colours.get(t) !== c) { this.colours.set(t, c); t.setColor(c); }
    return t;
  }

  private layoutLabel(text: string, right: number, cy: number, colour: string): void {
    const L = D3_RUN.levelBar, pad = d3(L.scrimPadX), ic = d3(L.mangoIcon), inset = d3(SCRIM_INSET);
    this.setColour(this.label.setText(text).setOrigin(1, 0.5), colour);
    const sw = this.label.width + ic + 2 * pad, sh = d3(L.scrimH), sx = right - inset - sw;
    this.scrim.clear().fillStyle(toInt(TOKENS.d4run.bar.scrim), 0.88).fillRoundedRect(sx, cy - sh / 2, sw, sh, sh / 2);
    const ix = sx + pad + ic / 2, lx = sx + sw - pad;
    if (ix === this.labelIcon.x && lx === this.label.x && cy === this.label.y) return; // keep a running bump intact
    this.labelIcon.setPosition(ix, cy);
    this.label.setPosition(lx, cy);
    for (const o of [this.labelIcon, this.label]) this.motion.rebase(o);
  }

  private retargetScore(target: number): void {
    const first = this.scoreTarget < 0, from = this.scoreEase.v;
    this.scoreTarget = target;
    this.score.setText(scoreLabel(target));
    if (first || target <= from) { this.motion.ease(this.scoreEase, target, 0, () => {}); return; }
    this.score.setText(scoreLabel(Math.round(from)));
    this.motion.ease(this.scoreEase, target, this.cfg.hudTickMs, x => { this.score.setText(scoreLabel(Math.round(x))); });
  }

  // HUD-TOP-R4 fixed rect: pill, icon and left-aligned text never move with the digit count.
  private layoutScore(): void {
    const H = TOKENS.d4run.hud, S = D3_RUN.score, r = this.l.score;
    const w = d3(r.w), h = d3(r.h), x = d3(r.x), cy = d3(r.y + r.h / 2);
    drawFlatPill(this.scorePill, w, h, d3(D4_RUN.top.pillLip), d3(D4_RUN.top.border), toInt(H.surface), toInt(H.border), toInt(H.lip), toInt(H.innerLip));
    this.scorePill.setPosition(x + w / 2, cy);
    this.scoreIcon.setPosition(x + d3(S.padX) + d3(S.icon) / 2, cy);
    this.score.setPosition(x + d3(S.padX) + d3(S.icon) + d3(S.gap), cy);
    this.motion.rebase(this.scoreIcon);
    this.motion.rebase(this.score);
  }

  // MOT-4-R8 quota flash: a white overlay on the bar fades over motion.d3.flashMs.
  tick(now: number): void {
    if (this.flashAt < 0) return;
    const a = flashAlpha(now - this.flashAt, this.cfg.d3.flashMs);
    this.flashG.setAlpha(a);
    if (a === 0) this.flashAt = -1;
  }

  // MOT-4-R8 the mango icon pulses while one mango is left; re-armed after a bump.
  private syncCues(v: HudView): void {
    const key = String(v.quotaLast);
    if (key === this.cueKey) return;
    this.cueKey = key;
    this.stopQuota?.();
    this.stopQuota = null;
    if (v.quotaLast) this.stopQuota = this.motion.pulse(this.labelIcon);
  }

  private syncBars(quota: number): void {
    if (quota === this.quotaTarget) return;
    const prev = this.quotaTarget, jump = prev < 0 || quota < prev;
    this.quotaTarget = quota;
    if (quotaFlash(prev, quota) && !reduceMotion()) { this.flashAt = this.scene.time.now; this.flashG.setAlpha(1); }
    if (!jump) this.bump('levelBar', this.cfg.releaseOvershoot, this.cfg.tapUpMs);
    this.motion.ease(this.quotaEase, quota, jump ? 0 : this.cfg.barEaseMs, () => { this.drawBar(); });
  }

  private drawPause(paused: boolean): void {
    const d4run = TOKENS.d4run;
    const g = this.pauseG.clear();
    g.fillStyle(toInt(d4run.hud.ink));
    const hb = ui(M.pauseBarH) / 2;
    if (paused) g.fillTriangle(-ui(M.playBack), -ui(M.playHalf), -ui(M.playBack), ui(M.playHalf), ui(M.playTip), 0);
    else g.fillRoundedRect(-ui(M.pauseBarX), -hb, ui(M.pauseBarW), 2 * hb, ui(M.pauseRadius)).fillRoundedRect(ui(M.pauseGap), -hb, ui(M.pauseBarW), 2 * hb, ui(M.pauseRadius));
  }

  point(target: 'score' | 'levelBar'): Pt { return this.pos[target]; }

  bump(target: 'score' | 'levelBar', scale: number, ms: number): void {
    const parts = target === 'score' ? [this.scoreIcon, this.score] : [this.labelIcon, this.label];
    for (const o of parts) this.motion.snap(o, scale, ms, target === 'score' ? undefined : () => { this.cueKey = ''; });
  }

  scoreText(): string { return this.score.text; }
}
