// HUD-TOP-R5 R6 one message on the level bar: a coloured pill over the whole bar, icon and text centred.
import type Phaser from 'phaser';
import type { GameBalance } from '../config/gameBalance';
import { motionFor, type Motion } from '../motion';
import { reduceMotion } from '../render/palette';
import { d3 } from '../ui/layout';
import { FONT_TITLE, TOKENS, toInt } from '../uiTokens';
import { D3_RUN, type R } from './d3HudLayout';
import { hudIconKey } from './hudIcons';
import { TextFit } from './hudImage';
import type { BarMsg, BarTone } from './topBarModel';

const L = D3_RUN.levelBar;
/** Same rings as the other pills: dark outline, rim, face with a darker foot. */
const RING = { outline: 1.8, rim: 3.2, foot: 3, lip: 3 } as const;

interface ToneLook { readonly rim: string; readonly face: string; readonly foot: string; readonly ink: string }
const LOOK = ((): Record<BarTone, ToneLook> => {
  const B = TOKENS.d4run.bar, F = TOKENS.d4run.family;
  return {
    gold: { rim: F.gold[0], face: B.fillMid, foot: B.msgGoldLip, ink: B.goldInk },
    cyan: { rim: B.msgCyanBorder, face: B.cyanTint, foot: B.msgCyanLip, ink: B.cyanInk },
    mint: { rim: F.rim[1], face: B.mintTint, foot: B.mintTint, ink: B.mintInk },
    warn: { rim: F.gold[2], face: B.warnTint, foot: B.warnTint, ink: B.warnInk },
  };
})();

export class BarMessage {
  private readonly pill: Phaser.GameObjects.Graphics;
  private readonly icon: Phaser.GameObjects.Image;
  private readonly text: Phaser.GameObjects.Text;
  private readonly fit: TextFit;
  private readonly motion: Motion;
  private readonly cfg: GameBalance['motion'];
  private rect: R = { x: 0, y: 0, w: 0, h: 0 };
  private shown: BarMsg | null = null;
  private ink = '';

  constructor(scene: Phaser.Scene) {
    this.pill = scene.add.graphics().setName('bar-message-pill').setVisible(false);
    this.icon = scene.add.image(0, 0, hudIconKey('up')).setDisplaySize(d3(L.msgIcon), d3(L.msgIcon)).setVisible(false);
    this.text = scene.add.text(0, 0, '', { fontFamily: FONT_TITLE, fontSize: `${d3(L.font)}px`, color: LOOK.gold.ink })
      .setOrigin(0.5).setName('bar-message').setVisible(false);
    this.fit = new TextFit(this.text, d3(L.font), d3(L.msgMinFont));
    this.motion = motionFor(scene);
    this.cfg = (scene.registry.get('balance') as GameBalance).motion;
  }

  /** The rect of the whole level bar. */
  place(r: R): void {
    this.rect = r;
    if (this.shown) this.paint(this.shown);
  }

  show(msg: BarMsg | null): void {
    const entered = msg !== null && (msg.text !== this.shown?.text || msg.tone !== this.shown.tone);
    this.shown = msg;
    for (const o of [this.pill, this.icon, this.text]) o.setVisible(msg !== null);
    if (!msg) return;
    this.paint(msg);
    // HUD-TOP-R6 a gold message bounces once when it appears.
    if (entered && msg.tone === 'gold' && !reduceMotion()) this.motion.snap(this.text, this.cfg.releaseOvershoot, this.cfg.tapUpMs);
  }

  private paint(msg: BarMsg): void {
    const look = LOOK[msg.tone], F = TOKENS.d4run.family, r = this.rect;
    const x = r.x, y = r.y + L.pillY, w = r.w, h = L.pillH;
    const ring = (inset: number, color: string, cut = 0): void => {
      const height = h - 2 * inset - cut;
      this.pill.fillStyle(toInt(color), 1).fillRoundedRect(d3(x + inset), d3(y + inset), d3(w - 2 * inset), d3(height), d3(height / 2));
    };
    this.pill.clear().fillStyle(toInt(F.lip), 1).fillRoundedRect(d3(x), d3(y + RING.lip), d3(w), d3(h), d3(h / 2));
    ring(0, F.outline);
    ring(RING.outline, look.rim);
    ring(RING.outline + RING.rim, look.foot);
    ring(RING.outline + RING.rim, look.face, RING.foot);
    this.write(msg, look.ink);
  }

  private write(msg: BarMsg, ink: string): void {
    const icon = d3(L.msgIcon), gap = d3(L.msgGap), width = d3(this.rect.w), lane = width - 2 * d3(L.padX) - icon - gap;
    if (ink !== this.ink) { this.ink = ink; this.text.setColor(ink); }
    this.text.setText(msg.text);
    this.fit.fit(`${msg.text}|${width}`, lane);
    const left = d3(this.rect.x) + (width - icon - gap - this.text.width) / 2, y = d3(this.rect.y + L.pillY + L.pillH / 2);
    this.icon.setTexture(hudIconKey(msg.icon)).setDisplaySize(icon, icon).setTint(toInt(ink)).setPosition(left + icon / 2, y);
    this.text.setPosition(left + icon + gap + this.text.width / 2, y);
    for (const o of [this.icon, this.text]) this.motion.rebase(o);
  }
}
