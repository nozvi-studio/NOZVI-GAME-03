// META-BG-R1..R5 & ANIM-SNAKE-R9 persistent parallel Phaser scene rendering the animated Aqua Marsh BgLoop
// behind DOM meta screens plus the unzoomed Rigby2D overlay of its parts: the hero (with pedestal and reveal backdrop) and the Home logo.
import Phaser from 'phaser';
import { skinRigLoaderOf } from '../art/skinRigLoader';
import { MARSH_BG } from '../assets/bundles';
import { BgLoop } from '../bg/bgLoop';
import { coverCamera } from '../bg/coverFit';
import { HeroBackdrop } from '../bg/heroBackdrop';
import { HeroPedestal } from '../bg/heroPedestal';
import { MetaHero } from '../bg/metaHero';
import { MetaLogo } from '../bg/metaLogo';
import type { MetaPartHost } from '../bg/metaPartHost';
import type { MetaHeroAnim, MetaHeroSlot, MetaLogoSlot } from '../dom/uiBridge';

export const META_BG_KEY = 'MetaBg';
export const META_BG_READY_EVENT = 'meta-bg-ready';
export const META_BG_FAILED_EVENT = 'meta-bg-failed';
/** SKA-R13 game event: liveHeroSkins() changed (rig ready / evicted, slot or context change). */
export const META_HERO_LIVE_EVENT = 'meta-hero-live';
/** LOGO-R5 game event: isLogoLive() changed (the live logo rig shown / hidden in the Home slot). */
export const META_LOGO_LIVE_EVENT = 'meta-logo-live';

const DEFAULT_WIND = 1.15;
const FALLBACK_BG_HEX = '#043c44';

export class MetaBgScene extends Phaser.Scene {
  private bgLoop: BgLoop | null = null;
  private heroCam: Phaser.Cameras.Scene2D.Camera | null = null;
  private maxFrameDeltaMs = 100;
  private failed = false;
  // The parts live as long as the scene object: `destroy` drops their Phaser objects, their slots survive a restart.
  /** META3-R48 canvas dim + halo / ray layers behind the live hero, only while the slot asks for them. */
  private readonly backdrop = new HeroBackdrop(this);
  private readonly pedestal = new HeroPedestal(this);
  private readonly hero = new MetaHero(this.partHost(), { backdrop: this.backdrop, pedestal: this.pedestal },
    () => this.game?.events?.emit(META_HERO_LIVE_EVENT));
  private readonly logo = new MetaLogo(this.partHost(), () => this.game?.events?.emit(META_LOGO_LIVE_EVENT));

  constructor() {
    super(META_BG_KEY);
  }

  // ASSET-R7 the background, the logo and the props came with the `home` bundle, so with a warm store there is nothing to wait for.
  preload(): void {
    if (this.game.renderer.type === Phaser.WEBGL) skinRigLoaderOf(this)?.preloadInto(this); // SKA-R12 the equipped rig, when the bundle could not bring it
  }

  create(): void {
    this.failed = this.game.renderer.type !== Phaser.WEBGL || !BgLoop.isLoaded(this, MARSH_BG.key);
    if (this.failed) {
      this.game.events.emit(META_BG_FAILED_EVENT);
      return;
    }

    try {
      this.cameras.main.setBackgroundColor(FALLBACK_BG_HEX);
      this.bgLoop = BgLoop.create(this, MARSH_BG.key).setWind(DEFAULT_WIND);
      this.hero.init();
      this.logo.init();
      this.fitCamera();
      this.scene.sendToBack();
      this.scale.on(Phaser.Scale.Events.RESIZE, this.fitCamera, this);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
      this.registry.set('metaBgReady', true);
      this.game.events.emit(META_BG_READY_EVENT);
    } catch {
      this.failed = true;
      this.game.events.emit(META_BG_FAILED_EVENT);
    }
  }

  update(_time: number, delta: number): void {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(0, delta), this.maxFrameDeltaMs) : 0;
    this.logo.update(dt);
    this.hero.update(dt);
  }

  /** ANIM-SNAKE-R9 / SKA-R12b bind or clear the DOM hero slot; true when the live rig took it. */
  setHeroSlot(slot: MetaHeroSlot | null): boolean {
    return this.hero.setSlot(slot);
  }

  /** ANIM-SNAKE-R9 / ANIM-CAT-R5 */
  playHeroAnim(anim: MetaHeroAnim, opts?: { loop?: boolean }): void {
    this.hero.play(anim, opts);
  }

  /** SKA-R16 */
  heroFidgets(): ReturnType<MetaHero['fidgets']> {
    return this.hero.fidgets();
  }

  /** META3-R48 */
  heroDrawnRect(): ReturnType<MetaHero['drawnRect']> {
    return this.hero.drawnRect();
  }

  /** ANIM-SNAKE-R9 (tests and QA) */
  currentHeroAnim(): string | null {
    return this.hero.currentAnim();
  }

  /** ANIM-SNAKE-R9 / ANIM-CAT-R5 */
  isSnakeRigReady(): boolean {
    return this.hero.isReady();
  }

  /** SKA-R2 / SKA-R14 */
  setHeroContext(context: 'menu' | 'reveal'): void {
    this.hero.setContext(context);
  }

  /** SKA-R13 */
  liveHeroSkins(): readonly string[] {
    return this.hero.liveSkins();
  }

  /** LOGO-R4 / LOGO-R6 / LOGO-R9 bind or clear the Home logo slot. */
  setLogoSlot(slot: MetaLogoSlot | null): void {
    this.logo.setSlot(slot);
  }

  /** LOGO-R7 */
  tapLogo(): void {
    this.logo.tap();
  }

  /** LOGO-R5 */
  isLogoLive(): boolean {
    return this.logo.isLive();
  }

  private partHost(): MetaPartHost {
    return { scene: this, ensureHeroCam: () => this.ensureHeroCam(), capFrameDelta: ms => { this.maxFrameDeltaMs = ms; } };
  }

  /** LOGO-R4 the unzoomed overlay camera shared with the hero rigs (created once). */
  private ensureHeroCam(): Phaser.Cameras.Scene2D.Camera | null {
    if (this.heroCam) return this.heroCam;
    const cam = this.cameras?.main;
    if (!cam) return null;
    this.heroCam = this.cameras.add(0, 0, cam.width, cam.height);
    if (this.bgLoop) this.heroCam.ignore(this.bgLoop.objects as Phaser.GameObjects.GameObject[]);
    return this.heroCam;
  }

  private fitCamera = (): void => {
    if (!this.bgLoop || !this.cameras?.main) return;
    const cam = this.cameras.main;
    const fit = coverCamera(cam.width, cam.height, this.bgLoop.width, this.bgLoop.height);
    cam.setZoom(fit.zoom);
    cam.centerOn(fit.centerX, fit.centerY);
    this.heroCam?.setSize(cam.width, cam.height);
    this.hero.resync();
  };

  private onShutdown = (): void => {
    this.scale.off(Phaser.Scale.Events.RESIZE, this.fitCamera, this);
    this.hero.destroy();
    this.logo.destroy();
    this.backdrop.destroy(); // META3-R48
    this.pedestal.destroy(); // META3-R38
    this.logo.retract(); // LOGO-R5 last: the listener finds everything gone
    this.heroCam = null;
    this.bgLoop = null;
  };
}
