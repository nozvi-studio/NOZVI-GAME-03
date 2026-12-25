// HUD-SKILL-R3 R5 RUN-LOOK-R7 one round skill socket: locked, asleep, ready or running, with its cost or its countdown.
import type Phaser from 'phaser';
import type { GameBalance } from '../config/gameBalance';
import { t } from '../i18n';
import type { Pt } from '../juice/types';
import { motionFor, type Motion } from '../motion';
import { d3 } from '../ui/layout';
import { denied } from '../ui/touchFx';
import { FONT_UI, TOKENS, toInt } from '../uiTokens';
import { D3_RUN, type R } from './d3HudLayout';
import { hudPartKey, type HudPart } from './hudArt';
import { hudImage, type HudImage } from './hudImage';
import type { SkillState, SkillView } from './hudModel';
import { skillReadyEdge } from './hudMotion';
import { SkillIcon } from './SkillIcon';
import type { SlotCell } from './skillRowModel';

const K = D3_RUN.skillRow;
/** From the centre of the socket, in D3 px. */
const AT = { disc: -4, lit: -5.5, icon: -6, plate: 21.5, timer: 21 } as const;
const PLATE = { w: 40, h: 16 } as const;
const RING = { r: 22, track: 8, line: 4.5 } as const;
const TOP = -Math.PI / 2;
const SOCKET: Record<SkillState, HudPart> = { off: 'socketOff', ready: 'socket', active: 'socket' };

export class SkillSlot {
  readonly container: Phaser.GameObjects.Container;
  private readonly visual: Phaser.GameObjects.Container;
  private readonly glow: HudImage;
  private readonly socket: HudImage;
  private readonly lit: HudImage;
  private readonly icon: SkillIcon;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly cost: Phaser.GameObjects.Text;
  private readonly unlock: Phaser.GameObjects.Text;
  private readonly timerPlate: Phaser.GameObjects.Graphics;
  private readonly timer: Phaser.GameObjects.Text;
  private readonly motion: Motion;
  private readonly dip = { v: 1 };
  private key = '';
  private state: SkillState | null = null;
  private locked = true;

  constructor(private readonly scene: Phaser.Scene, slot: 0 | 1, private readonly cfg: GameBalance['motion'],
    on: { use(): void; denied(): void }) {
    const F = TOKENS.d4run.family, name = `skill-${slot}`;
    const text = (part: string, font: number, color: string, y: number): Phaser.GameObjects.Text =>
      scene.add.text(0, d3(y), '', { fontFamily: FONT_UI, fontSize: `${d3(font)}px`, fontStyle: '900', color })
        .setOrigin(0.5).setName(`${name}-${part}`).setVisible(false);
    this.motion = motionFor(scene);
    this.glow = hudImage(scene, 'socketGlow').setY(d3(AT.disc)).setVisible(false);
    this.socket = hudImage(scene, 'socketLocked');
    this.lit = hudImage(scene, 'socketLit').setY(d3(AT.lit)).setVisible(false);
    this.icon = new SkillIcon(scene, name, this.glow, cfg.skillIcon);
    this.icon.container.setY(d3(AT.icon));
    this.icon.slash.setY(d3(AT.icon));
    this.ring = scene.add.graphics().setY(d3(AT.icon)).setName(`${name}-ring`);
    this.cost = text('cost', K.costFont, F.cost, AT.plate);
    this.unlock = text('unlock', K.unlockFont, F.cost, AT.plate);
    this.timerPlate = scene.add.graphics().setVisible(false);
    this.timerPlate.fillStyle(toInt(F.timerBg), 1).fillRoundedRect(d3(-PLATE.w / 2), d3(AT.timer - PLATE.h / 2), d3(PLATE.w), d3(PLATE.h), d3(PLATE.h / 2));
    this.timer = text('timer', K.costFont, F.timer, AT.timer);
    this.visual = scene.add.container(0, 0, [this.glow, this.socket, this.lit, this.icon.container, this.icon.slash, this.ring,
      this.cost, this.unlock, this.timerPlate, this.timer]).setName(`${name}-visual`);
    this.container = scene.add.container(0, 0, [this.visual]).setName(name).setSize(d3(K.tileW), d3(K.tile)).setInteractive({ useHandCursor: true });
    this.container.on('pointerdown', (_p: unknown, _x: number, _y: number, e?: Phaser.Types.Input.EventData) => {
      e?.stopPropagation();
      if (this.locked) on.denied();
      else on.use();
    });
  }

  place(r: R): void {
    this.container.setPosition(d3(r.x + r.w / 2), d3(r.y + r.h / 2));
  }

  apply(cell: SlotCell): void {
    this.locked = cell.kind !== 'skill';
    this.moveTo(cell.kind === 'skill' ? cell.view.state : null);
    const key = cell.kind === 'skill' ? this.skillKey(cell.view) : `locked|${cell.unlockLevel}`;
    if (cell.kind === 'skill') this.icon.show(cell.view.id, cell.view.state);
    if (key === this.key) return;
    this.key = key;
    if (cell.kind === 'skill') this.paintSkill(cell.view);
    else this.paintLocked(cell.unlockLevel);
  }

  setReduced(on: boolean): void { this.icon.setReduced(on); }
  shake(): void { denied(this.scene, this.visual); }

  /** RUN-LOOK-R8 press and pop; the scissors also cut. */
  cast(): void {
    this.motion.release(this.visual);
    this.icon.cast();
  }

  /** MOT-4-R11 pop when the energy is there, a short dip when it is gone. */
  private moveTo(next: SkillState | null): void {
    const edge = skillReadyEdge(this.state, next);
    this.state = next;
    if (edge === 'pop') this.motion.release(this.visual);
    if (edge !== 'dip') return;
    this.dip.v = this.cfg.reducedPressAlpha;
    this.visual.setAlpha(this.dip.v);
    this.motion.ease(this.dip, 1, this.cfg.readyDipMs, v => { this.visual.setAlpha(v); });
  }

  private skillKey(k: SkillView): string {
    return `${k.id}|${k.state}|${k.cost}` + (k.state === 'active' ? `|${(k.ring ?? 1).toFixed(2)}|${Math.ceil(k.leftMs / 1000)}` : '');
  }

  private paintSkill(k: SkillView): void {
    const F = TOKENS.d4run.family, active = k.state === 'active';
    this.look(SOCKET[k.state], k.state !== 'off', k.state === 'ready');
    this.unlock.setVisible(false);
    this.cost.setVisible(!active);
    this.timerPlate.setVisible(active);
    this.timer.setVisible(active);
    this.ring.clear();
    if (active) {
      this.timer.setText(t('hud.skillSeconds', { n: Math.ceil(k.leftMs / 1000) }));
      if (k.ring !== 0) this.drawRing(k.ring ?? 1);
    } else this.cost.setText(String(k.cost)).setColor(k.state === 'off' ? F.costOff : F.cost);
  }

  private paintLocked(level: number | null): void {
    this.look(level === null ? 'socketEmpty' : 'socketLocked', false, false); // open but no skill chosen: nothing to write on a plate
    this.icon.hide();
    this.ring.clear();
    for (const o of [this.cost, this.timerPlate, this.timer]) o.setVisible(false);
    this.unlock.setVisible(level !== null);
    if (level !== null) this.unlock.setText(t('hud.chipShort', { level })); // I18N-R2
  }

  private look(socket: HudPart, lit: boolean, glow: boolean): void {
    this.socket.setTexture(hudPartKey(socket));
    this.lit.setVisible(lit);
    this.glow.setVisible(glow);
  }

  /** HUD-TOP-R11 what is left of the skill, clockwise from the top. */
  private drawRing(share: number): void {
    const F = TOKENS.d4run.family, r = d3(RING.r);
    this.ring.lineStyle(d3(RING.track), toInt(F.ringTrack), 1).strokeCircle(0, 0, r);
    this.ring.lineStyle(d3(RING.line), toInt(F.ring), 1).beginPath();
    this.ring.arc(0, 0, r, TOP, TOP + share * 2 * Math.PI);
    this.ring.strokePath();
  }

  point(): Pt { return { x: this.container.x, y: this.container.y }; }
}
