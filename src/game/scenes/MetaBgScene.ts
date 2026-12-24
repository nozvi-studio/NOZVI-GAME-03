// META-BG-R1..R5 & ANIM-SNAKE-R9 persistent parallel Phaser scene rendering the animated Aqua Marsh BgLoop
// behind DOM meta screens plus the unzoomed Rigby2D snake hero overlay aligned to DOM hero slots.
import Phaser from 'phaser';
import type { GameBalance, SnakeRigShared } from '../config/gameBalance';
import { SnakeRig } from '../art/snakeRig';
import { skinRigLoaderOf, type SkinRigLoader } from '../art/skinRigLoader';
import { MARSH_BG } from '../assets/bundles';
import type { FidgetCadence, SnakeRigContext } from '../art/snakeRigMachine';
import { skinProfile } from '../art/skins';
import {
  RIGGED_SKINS,
  metaDrawnRect,
  metaHeroPlacement,
  metaPedestalPlacement,
  shouldUseSkinRig,
  type RiggedSkinId,
} from '../art/snakeRigModel';
import { rigHead } from '../art/headFit';
import { BgLoop } from '../bg/bgLoop';
import { HeroBackdrop } from '../bg/heroBackdrop';
import { HeroPedestal } from '../bg/heroPedestal';
import { MetaLogo } from '../bg/metaLogo';
import type { MetaPartHost } from '../bg/metaPartHost';
import { coverCamera } from '../bg/coverFit';
import type { MetaHeroAnim, MetaHeroSlot, MetaLogoSlot } from '../dom/uiBridge';
import { reduceMotion } from '../render/palette';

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
  private skinRigs = new Map<RiggedSkinId, SnakeRig>();
  private activeRig: SnakeRig | null = null;
  private rigCfg: SnakeRigShared | null = null;
  private maxFrameDeltaMs = 100;
  private heroSlot: MetaHeroSlot | null = null;
  private failed = false;
  private loader: SkinRigLoader | null = null;
  private offLoader: (() => void)[] = [];
  private fidgetCadence: FidgetCadence | null = null;
  private heroContext: SnakeRigContext = 'menu';
  /** SKA-R14 skins with a ready overlay rig when the reveal began (null outside a reveal). */
  private revealReady: ReadonlySet<string> | null = null;
  private liveKey = '';
  /** META3-R48 canvas dim + halo / ray layers behind the live hero, only while the slot asks for them. */
  private readonly backdrop = new HeroBackdrop(this);
  private readonly pedestal = new HeroPedestal(this);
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
      this.initSnakeHeroOverlay();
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

  /** ANIM-SNAKE-R9 / ANIM-CAT-R5 / SKA-R12b bind or clear the DOM hero slot; `fresh` = the rig just became ready (start at idle t = 0). */
  setHeroSlot(slot: MetaHeroSlot | null, fresh = false): boolean {
    const prevSkin = this.heroSlot?.skin ?? null;
    const prevRig = this.activeRig;
    this.heroSlot = slot;
    const rig = slot && this.rigCfg && this.canShowRig(slot) ? this.skinRigs.get(slot.skin) ?? null : null;
    if (!slot || !rig) {
      this.hideAllRigs();
      this.emitLive();
      return false;
    }
    if (prevRig && prevRig !== rig) prevRig.setVisible(false);
    this.activeRig = rig;
    this.loader?.touch(slot.skin); // SKA-R11 the shown rig stays most recently used
    if (slot.initialAnim) rig.play(slot.initialAnim, { loop: slot.loop });
    else if (fresh || prevSkin !== slot.skin || prevRig !== rig || slot.fit === 'box') rig.reset(); // SKA-R4 / SKA-R12b idle at t = 0
    if (slot.fit === 'box' && !rig.visibleBounds()) { // META3-R48 it cannot be sized to the portrait: the portrait stays, never a smaller animal
      this.hideAllRigs();
      this.emitLive();
      return false;
    }
    this.syncHeroTransform(0);
    this.emitLive();
    return true;
  }

  /** ANIM-SNAKE-R9 / ANIM-CAT-R5 trigger a meta animation clip (poke / celebrate / denied / idle) on the active rig. */
  playHeroAnim(anim: MetaHeroAnim, opts?: { loop?: boolean }): void {
    if (!this.activeRig || !this.heroSlot || !this.canShowRig(this.heroSlot)) return;
    this.activeRig.play(anim, opts);
  }

  /** SKA-R16 the fidget clips the shown rig can play. */
  heroFidgets(): SnakeRig['availableFidgets'] {
    return this.activeRig?.availableFidgets ?? [];
  }

  /** META3-R48 where the shown rig is drawn (viewport CSS px); null when nothing is shown. */
  heroDrawnRect(): ReturnType<typeof metaDrawnRect> {
    const cam = this.cameras?.main;
    if (!this.activeRig || !this.rigCfg || !this.heroSlot || !cam) return null;
    return metaDrawnRect(this.heroSlot.readRect(), this.game?.canvas?.getBoundingClientRect?.(), cam.width, cam.height, this.rigCfg, this.boundsFor(this.activeRig, this.heroSlot), this.heroSlot.fit);
  }

  /** META3-R48 HEAD-R1 a slot with a fit sizes the rig by what it draws; the others by its skeleton header. */
  private boundsFor(rig: SnakeRig, slot: MetaHeroSlot): SnakeRig['bounds'] {
    if (!slot.fit) return rig.bounds;
    return (slot.fit !== 'box' && rigHead(slot.skin)) || rig.visibleBounds();
  }

  /** ANIM-SNAKE-R9 current active rig clip name (used by tests and QA). */
  currentHeroAnim(): string | null {
    return this.activeRig?.currentAnim ?? this.skinRigs.values().next().value?.currentAnim ?? null;
  }

  /** ANIM-SNAKE-R9 / ANIM-CAT-R5 true when at least one meta skin rig is loaded and eligible on this renderer. */
  isSnakeRigReady(): boolean {
    return this.skinRigs.size > 0 && Boolean(this.rigCfg && SnakeRig.isWebGL(this));
  }

  update(_time: number, delta: number): void {
    const dt = Number.isFinite(delta) ? Math.min(Math.max(0, delta), this.maxFrameDeltaMs) : 0;
    this.logo.update(dt);
    if (!this.activeRig || !this.rigCfg || !this.heroSlot) return;
    if (!this.canShowRig(this.heroSlot)) {
      this.activeRig.setVisible(false);
      this.pedestal.hide();
      this.backdrop.destroy();
      this.emitLive();
      return;
    }
    this.syncHeroTransform(dt);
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

  /** SKA-R12b overlay rigs come and go with the shared loader: create one per ready rig, then on rigReady; destroy on eviction. */
  private initSnakeHeroOverlay(): void {
    const balance = this.registry?.get('balance') as GameBalance | undefined;
    const cfg = balance?.ui?.snakeRig;
    if (!balance || !cfg || !SnakeRig.isWebGL(this)) return;
    const loader = skinRigLoaderOf(this);
    if (!loader) return;
    this.loader = loader;
    this.rigCfg = cfg;
    this.fidgetCadence = balance.skinAnim.fidget;
    this.maxFrameDeltaMs = balance.flow.maxFrameDeltaMs;
    this.ensureHeroCam();
    for (const skin of RIGGED_SKINS) if (loader.isReady(skin)) this.addOverlayRig(skin);
    // SKA-R12b only reacts to rigReady / evict: downloads run on the persistent RigLoaderScene, so sleep / wake never touch them.
    this.offLoader = [loader.onReady(id => this.onRigReady(id)), loader.onEvict(id => this.dropOverlayRig(id))];
    if (this.heroSlot) this.setHeroSlot(this.heroSlot);
  }

  /** SKA-R7 / SKA-R12b the hero overlay for one skin: context of the screen, the skin's fidgets (MetaBgScene hero only). */
  private addOverlayRig(skin: string): SnakeRig | null {
    const existing = this.skinRigs.get(skin);
    if (existing || !this.rigCfg) return existing ?? null;
    try {
      const rig = SnakeRig.createOverlay(this, this.rigCfg, skin, {
        context: this.heroContext,
        fidgets: this.fidgetCadence ? { count: skinProfile(skin).fidgets, cadence: this.fidgetCadence, rand: Math.random } : undefined,
      });
      rig.setVisible(false);
      this.cameras.main.ignore(rig.rig as unknown as Phaser.GameObjects.GameObject);
      this.skinRigs.set(skin, rig);
      this.registry.set('metaSnakeRigReady', true);
      return rig;
    } catch {
      return null;
    }
  }

  /** SKA-R12b swap the static head for the rig if the slot still shows this skin; SKA-R13 otherwise it only fills the LRU. */
  private onRigReady(skin: string): void {
    if (!this.addOverlayRig(skin)) return;
    if (this.heroSlot?.skin === skin) this.setHeroSlot(this.heroSlot, true);
    else this.emitLive();
  }

  /** SKA-R11 eviction destroys this skin's overlay rig (the loader frees cache and textures right after). */
  private dropOverlayRig(skin: string): void {
    const rig = this.skinRigs.get(skin);
    if (!rig) return;
    if (this.activeRig === rig) this.activeRig = null;
    rig.destroy();
    this.skinRigs.delete(skin);
    this.emitLive();
  }

  /** SKA-R2 / SKA-R14 marbleScreen sets reveal around the reveal, menu after (poke / denied ignored in reveal). */
  setHeroContext(context: 'menu' | 'reveal'): void {
    if (context === this.heroContext) return;
    this.heroContext = context;
    this.revealReady = context === 'reveal' ? new Set(this.skinRigs.keys()) : null;
    for (const rig of this.skinRigs.values()) rig.setContext(context);
    if (this.heroSlot) this.setHeroSlot(this.heroSlot);
    else this.emitLive();
  }

  /** SKA-R13 the skins whose DOM portrait the live rig replaces right now (uiHost hides only these). */
  liveHeroSkins(): readonly string[] {
    return this.activeRig && this.heroSlot && this.canShowRig(this.heroSlot) ? [this.heroSlot.skin] : [];
  }

  private emitLive(): void {
    const key = this.liveHeroSkins().join(',');
    if (key === this.liveKey) return;
    this.liveKey = key;
    this.game?.events?.emit(META_HERO_LIVE_EVENT);
  }

  private hideAllRigs(): void {
    for (const rig of this.skinRigs.values()) rig.setVisible(false);
    this.activeRig = null;
    this.pedestal.hide();
    this.backdrop.destroy();
  }

  private canShowRig(slot: MetaHeroSlot): boolean {
    // SKA-R14 a rig not ready when the reveal began stays static for the whole reveal (no swap mid-reveal).
    if (this.heroContext === 'reveal' && this.revealReady && !this.revealReady.has(slot.skin)) return false;
    return shouldUseSkinRig({
      isWebGL: SnakeRig.isWebGL(this),
      reduced: reduceMotion(),
      skin: slot.skin,
      rigLoaded: SnakeRig.isLoaded(this, slot.skin),
    });
  }

  private syncHeroTransform(dtMs: number): void {
    if (!this.activeRig || !this.rigCfg || !this.heroSlot || !this.cameras?.main) return;
    const cam = this.cameras.main;
    const canvasRect = this.game?.canvas?.getBoundingClientRect?.();
    const slotRect = this.heroSlot.readRect();
    const place = metaHeroPlacement(slotRect, canvasRect, cam.width, cam.height, this.rigCfg, this.boundsFor(this.activeRig, this.heroSlot), this.heroSlot.fit);
    if (!place.visible) {
      this.activeRig.setVisible(false);
      this.pedestal.hide();
      this.backdrop.destroy();
      return;
    }
    this.activeRig.setVisible(true);
    this.activeRig.updateOverlay(dtMs, place.x, place.feetY, place.scale);
    this.backdrop.update(this.heroSlot.backdrop, dtMs, canvasRect, cam.width, cam.height);
    this.pedestal.update(metaPedestalPlacement(slotRect, canvasRect, cam.width, cam.height, this.rigCfg), this.heroSlot);
  }

  private fitCamera = (): void => {
    if (!this.bgLoop || !this.cameras?.main) return;
    const cam = this.cameras.main;
    const fit = coverCamera(cam.width, cam.height, this.bgLoop.width, this.bgLoop.height);
    cam.setZoom(fit.zoom);
    cam.centerOn(fit.centerX, fit.centerY);
    this.heroCam?.setSize(cam.width, cam.height);
    if (this.heroSlot && this.activeRig) this.syncHeroTransform(0);
  };

  private onShutdown = (): void => {
    this.scale.off(Phaser.Scale.Events.RESIZE, this.fitCamera, this);
    for (const off of this.offLoader.splice(0)) off();
    this.loader?.detach(this); // SKA-R11 only this scene's own preload can still be queued on its loader
    this.loader = null;
    this.heroContext = 'menu';
    this.revealReady = null;
    this.liveKey = '';
    for (const rig of this.skinRigs.values()) rig.destroy();
    this.skinRigs.clear();
    this.activeRig = null;
    this.logo.destroy();
    this.backdrop.destroy(); // META3-R48
    this.pedestal.destroy(); // META3-R38
    this.logo.retract(); // LOGO-R5
    this.heroCam = null;
    this.bgLoop = null;
  };
}
