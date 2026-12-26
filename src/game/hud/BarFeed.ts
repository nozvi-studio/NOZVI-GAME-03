// P1 HUD event mapping (MEC-003/006/007/008 §8): which sim events become which top bar messages (HUD-TOP-R5..R8).
// Holds the message queue of one run. Sounds, haptics and visuals come from the JuicePlayer (P3a).
import type { SimEvent, SimSnapshot } from '../../core';
import type { GameBalance } from '../config/gameBalance';
import type { JuiceInput } from '../juice/types';
import { t } from '../text';
import { incomingMsg, levelUpSteps, msgStep, rejectMsg, runStartSteps, skillNewMsg, terrainMsg, tipMsg, tipStep } from './barMessages';
import { barCancel, barEnqueue, barMode, barReplace, barTick, eatCancelsBar, IDLE_BAR,
  type BarMode, type BarMsg, type BarStep, type TopBarState } from './topBarModel';

export class BarFeed {
  private bar: TopBarState = IDLE_BAR;
  private startBanner: string[] = [];
  private shrunkTo: number | null = null;
  private checkpointCount: number;
  private orbTipShown = false;
  private doubleTapTipShown: boolean;

  /** `checkpoints`: the save's unlocked checkpoints, read again on every level up. */
  constructor(private readonly balance: GameBalance, private readonly checkpoints: () => readonly number[],
    private readonly bestLevelAtStart: number) {
    this.checkpointCount = checkpoints().length;
    // HUD-SKILL-R7 tip once per player
    this.doubleTapTipShown = bestLevelAtStart >= balance.skills[balance.loadout.order[0]!].unlockLevel;
  }

  mode(): BarMode {
    return barMode(this.bar);
  }

  tick(dtMs: number): void {
    this.bar = barTick(this.bar, dtMs);
  }

  clear(): void {
    this.bar = IDLE_BAR;
  }

  // MEC-003 §8 run-start challenge line (challenge level at run start) as a short bar message.
  // Held until the countdown's 'go' so the message does not play under the digit and expire during the countdown.
  holdRunStart(snapshot: Readonly<SimSnapshot> | null): void {
    this.startBanner = snapshot?.challenge ? [t(`bar.challenge.${snapshot.level}`)] : [];
  }

  playRunStart(): void {
    if (this.startBanner.length) this.say(runStartSteps(this.startBanner, this.balance));
    this.startBanner = [];
  }

  /** HUD-TOP-R7 an eat in the batch drops what is queued before the batch is read; sticky tips survive. */
  cancelOnEat(events: SimEvent[]): void {
    if (eatCancelsBar(events)) this.bar = barCancel(this.bar);
  }

  /** Reads one sim event; a checkpoint that came with a level up joins the juice batch behind it. */
  take(e: SimEvent, batch: JuiceInput[]): void {
    switch (e.type) {
      case 'shrunk':
        this.shrunkTo = e.from > e.to ? e.to : null; // MEC-001-R4 chip only when the snake shrank
        break;
      case 'levelUp':
        this.levelUp(e, batch);
        break;
      case 'terrainChanged': // MEC-019-R9, FT-8: name only when the template changes
        // I18N-R2 Terrain events carry stable ids; only the view maps them to player text.
        if (e.newTemplate) this.sayMsg(terrainMsg(t(`biome.terrain.${e.templateId}`), t));
        break;
      case 'hazardIncoming':
        if (e.family === 'fence' || e.family === 'maze' || e.family === 'terrain') this.sayMsg(incomingMsg(e.family, t));
        break;
      case 'orbSpawned':
        this.orbSpawned();
        break;
      case 'skillRejected':
        if (e.reason !== 'empty') this.sayMsg(rejectMsg(e.reason, e.skill ? this.balance.skills[e.skill].cost : 0, t));
        break;
      case 'skillUnlocked':
        this.skillUnlocked(e);
        break;
      case 'slotUnlocked':
        this.sayTip(tipMsg('slotNew', t));
        break;
      case 'mangoStolen':
        this.sayTip(tipMsg('stolen', t)); // MEC-016 §8
        break;
      default:
        break;
    }
  }

  private orbSpawned(): void {
    if (this.orbTipShown || this.bestLevelAtStart >= 2) return;
    this.orbTipShown = true;
    this.sayTip(tipMsg('orb', t));
  }

  private skillUnlocked(e: Extract<SimEvent, { type: 'skillUnlocked' }>): void {
    if (e.slot === null) {
      this.sayTip(tipMsg('skillNext', t));
      return;
    }
    this.sayMsg(skillNewMsg(e.skill, t));
    if (this.doubleTapTipShown) return;
    this.doubleTapTipShown = true; // HUD-SKILL-R7
    this.sayTip(tipMsg('doubleTap', t));
  }

  private levelUp(e: Extract<SimEvent, { type: 'levelUp' }>, batch: JuiceInput[]): void {
    const cps = this.checkpoints();
    let newCheckpoint: number | null = null;
    const firstCheckpoint = this.checkpointCount === 0;
    if (cps.length > this.checkpointCount) { // MEC-008 §8 checkpoint bar message, plus the sticky first-unlock tip
      newCheckpoint = Math.max(...cps);
      this.checkpointCount = cps.length;
      batch.push({ type: 'checkpointUnlocked', level: newCheckpoint }); // P3a-R6
    }
    const steps = levelUpSteps(e, { shrunkTo: this.shrunkTo, newCheckpoint, firstCheckpoint }, this.balance, t);
    this.bar = barReplace(this.bar, steps, this.balance.ui.topBar.queueMax); // HUD-TOP-R6
    this.shrunkTo = null;
  }

  private say(steps: readonly BarStep[]): void {
    this.bar = barEnqueue(this.bar, steps, this.balance.ui.topBar.queueMax);
  }

  private sayMsg(msg: BarMsg): void {
    this.say([msgStep(msg, this.balance)]);
  }

  private sayTip(msg: BarMsg): void {
    this.say([tipStep(msg, this.balance)]); // HUD-TOP-R7 sticky one-shot tip
  }
}
