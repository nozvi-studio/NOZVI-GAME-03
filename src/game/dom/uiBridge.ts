// D4-P1-R6 / D4-P3-R3 / D4-P4-R4 typed bridge interfaces between DOM screens/overlays and Phaser/Session. Pure types: no Phaser.
import type { GameBalance } from '../config/gameBalance';
import type { Session } from '../../session';
import type { SkinId } from '../art/skins';
import type { FidgetClip, HeroFit } from '../art/snakeRigModel';
import type { Synth } from '../audio/synth';
import type { PauseView } from '../hud/overlayModel';
import type { MotionClock } from './clock';
import type { DeathCardOptions, DeathHero } from './overlays/deathCardOverlay';
import type { StageRect } from './stageSync';

export type ScreenId = 'home' | 'characters' | 'loadout' | 'results' | 'settings' | 'marble';

/** ANIM-SNAKE-R10 meta-screen snake rig animation clips driven from DOM events. */
export type MetaHeroAnim = 'idle' | 'poke' | 'celebrate' | 'denied' | FidgetClip;

export interface MetaHeroSlot {
  readonly skin: SkinId;
  readonly readRect: () => StageRect;
  readonly initialAnim?: MetaHeroAnim;
  readonly loop?: boolean;
  /** META3-R38 ask for a canvas pedestal behind the live rig; tint is 0xRRGGBB, read each frame (null = none). Absent = no pedestal. */
  readonly readPedestalTint?: () => number | null;
  /** META3-R48 `box`: contain-fit the rig's own bounds into `readRect()` and centre them; HEAD-R1 a HeadTuning: that screen's head size (default: feet line and head size). */
  readonly fit?: HeroFit;
  /** META3-R47 / R48 ask for a canvas backdrop behind the live rig: a full-screen dim plus layers centred on `readRect()` (viewport CSS px). Absent = none. */
  readonly backdrop?: {
    readonly dimColor: number;
    readonly dimAlpha: number;
    readonly readRect: () => StageRect;
    readonly layers: readonly BackdropLayer[];
  };
}

/** META3-R47 one square canvas layer: side = `sizeFrac` x the backdrop rect width, spun at `rpm` (negative: counter-clockwise). */
export interface BackdropLayer {
  /** Texture key; without `paint` it must already be loaded. */
  readonly key: string;
  readonly sizeFrac: number;
  readonly rpm: number;
  readonly alpha: number;
  readonly angleDeg?: number;
  /** Paints a `px` x `px` texture once. */
  readonly paint?: (ctx: CanvasRenderingContext2D, px: number) => void;
}

/** ANIM-SNAKE-R10 Phaser-free port for syncing a DOM hero slot to the MetaBgScene Rigby2D snake rig. */
export interface MetaHeroPort {
  setSlot(slot: MetaHeroSlot | null): boolean;
  play(anim: MetaHeroAnim, opts?: { loop?: boolean }): void;
  isLive(): boolean;
  /** SKA-R16 the fidget clips the bound rig can play (empty / absent: none). */
  fidgets?(): readonly FidgetClip[];
  /** SKA-R13 / SKA-R14 make a skin's rig resident (load on demand); no-op without a live meta scene. */
  load?(skin: SkinId): void;
  /** SKA-R2 / SKA-R14 hero context: reveal around the Marble reveal, menu otherwise. */
  setContext?(context: 'menu' | 'reveal'): void;
}

/** LOGO-R4 / LOGO-R7 Phaser-free port: bind the Home logo slot to the MetaBgScene logo rig and forward taps. */
export interface MetaLogoSlot {
  readonly readRect: () => StageRect;
}
export interface MetaLogoPort {
  setSlot(slot: MetaLogoSlot | null): void;
  tap(): void;
}

export interface LoopHooks {
  sleep(): void;
  wake(): void;
  inputEnabled(on: boolean): void;
  keyboardCapture(on: boolean): void;
  canvasVisible(on: boolean): void;
  /** META-BG-R1..R5: enable/disable the live Phaser meta background; returns true when live & ready. */
  setMetaBg?(active: boolean): boolean;
  /** ANIM-SNAKE-R10/R12: true when the Rigby2D snake hero is loaded and eligible on the Phaser renderer. */
  isSnakeRigReady?(): boolean;
  /** SKA-R13 skins whose DOM portrait a live rig replaces now (absent: every rigged skin while isSnakeRigReady, the pre-S2 rule). */
  liveHeroSkins?(): readonly string[];
  /** SKA-R13 subscribe to liveHeroSkins changes; returns unsubscribe. */
  onLiveHeroChange?(fn: () => void): () => void;
  /** LOGO-R5 true while the live logo rig is shown in the Home slot (the static image hides). */
  isLogoLive?(): boolean;
  /** LOGO-R5 subscribe to isLogoLive changes; returns unsubscribe. */
  onLogoLiveChange?(fn: () => void): () => void;
}

export interface PhaserPort {
  /** ASSET-R8 calls back when everything a run draws is in, or the wait limit is over. */
  prepareRun(done: () => void): void;
  /** ASSET-R11 the Marble machine can be opened: bring its art in, behind whatever is more urgent. Safe to call again. */
  warmMarble?(): void;
  startScene(key: 'Game' | 'Settings' | 'Home' | 'Characters' | 'Results' | 'Loadout' | 'Marble', data?: Record<string, unknown>): void;
  emit?(event: string): void;
  metaHero?: MetaHeroPort;
  metaLogo?: MetaLogoPort;
}

export interface PauseHandlers {
  onResume(): void;
  onSettings(): void;
  onQuit(): void;
}

export interface OverlayPort {
  isModalOpen(): boolean;
  showPause(v: PauseView, h: PauseHandlers): void;
  /** ONB-R11 the first run has no pause menu: only "Tap to continue" over the board. */
  showResume(onResume: () => void): void;
  /** Closes the pause menu or "Tap to continue". */
  hidePause(): void;
  countdown(n: number | 'go' | null, card: { title: string; subtitle: string } | null): void;
  /** GAMEOVER-R1..R5 Game Over overlay. */
  deathCard(opts: DeathCardOptions, hero?: DeathHero): void;
  hideAll(): void;
}

export interface ScreenCtx {
  bridge: UiBridge;
  clock?: MotionClock;
  params?: Record<string, unknown>;
}

/** May change the level a run starts at and whether it counts for progress; `from` is the screen on which PLAY was pressed. */
export type RunPlanner = (request: { level: number; from: ScreenId | null }) => { level: number; unranked: boolean };

/** ECO-R30 a card that Home shows as soon as it is there, because the player asked for it on another screen. */
export type HomeCard = 'gift';

export type ScreenRender = (el: HTMLElement, ctx: ScreenCtx) => void | (() => void);

export interface UiBridge {
  session: Session;
  balance?: GameBalance;
  synth: Synth;
  t: (key: string, vars?: Record<string, string | number>) => string;
  overlays: OverlayPort;
  metaHero?: MetaHeroPort;
  metaLogo?: MetaLogoPort;
  open(id: ScreenId, params?: Record<string, unknown>): symbol;
  close(token: symbol): boolean;
  startRun(level?: number, source?: 'home' | 'results'): void;
  playAgain(): void;
  goSettings(): void;
  goCharacters(): void;
  goLoadout(level?: number, fromResults?: boolean): void;
  goHome(card?: HomeCard): void;
  /** ECO-R30 the card asked for with `goHome`; the second call gives null. */
  takeHomeCard?(): HomeCard | null;
  goMarble(): void;
  openSettingsOverlay(onClosed: () => void): void;
  pause(): void;
  resume(): void;
  quitToHome(): void;
  /** NAV-R3 / NAV-R7 recompute the persistent dock from the save (coins, marbles, skin dot) after a screen changed them. */
  refreshNav?(): void;
  /** Re-render the active screen and the dock after the save was rewritten from outside (same screen token). */
  refresh?(): void;
  /** ECO-R20 the app is in front again: a changed date is saved, and shown unless the screen is busy (`setNavBusy`: a dialog or a reveal). */
  refreshDays?(): void;
  /** NAV-R10 a dialog or a reveal is up, or the Marble machine shoots: hide the dock and ignore Esc until it reports false. */
  setNavBusy?(busy: boolean): void;
  /** ONB-R17 R18 keeps the lock on a tab of the dock (before it is drawn), or lets it spring open now. */
  holdNavLock?(slot: 'shop' | 'skill', on: boolean): void;
  /** NAV-R2 Home registers its PLAY action for the centre coin (null on unmount). */
  setNavPlay?(fn: (() => void) | null): void;
}
