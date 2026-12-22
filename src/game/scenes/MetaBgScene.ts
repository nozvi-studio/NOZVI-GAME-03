// META-BG-R1..R5 & ANIM-SNAKE-R9 persistent parallel Phaser scene rendering the animated Aqua Marsh BgLoop
// behind DOM meta screens plus the unzoomed Rigby2D snake hero overlay aligned to DOM hero slots.
import Phaser from 'phaser';
import type { Balance, SnakeRigShared } from '../../core';
import { SnakeRig } from '../art/snakeRig';
import {
  logoPlacement,
  requestTap,
  startIntro,
  startLoopStill,
  stepLogo,
  type LogoPlayback,
  type LogoTiming,
} from '../art/logoRigModel';
import { rigPagesLoaded, skinRigLoaderOf, type RigbyCacheEntry, type SkinRigLoader } from '../art/skinRigLoader';
import type { FidgetCadence, SnakeRigContext } from '../art/snakeRigMachine';
import { skinProfile } from '../art/skins';
import {
  RIGGED_SKINS,
  metaDrawnRect,
  metaHeroPlacement,
  metaPedestalPlacement,
  shouldUseSkinRig,
  type MetaPedestalPlacement,
  type RiggedSkinId,
} from '../art/snakeRigModel';
import { BgLoop } from '../bg/bgLoop';
import { coverCamera } from '../bg/coverFit';
import { REVEAL_RAY_TEXTURES } from '../dom/screens/revealBackdrop';
import type { BackdropLayer, MetaHeroAnim, MetaHeroSlot, MetaLogoSlot } from '../dom/uiBridge';
import { reduceMotion } from '../render/palette';
import { x } from '../lab/x';

export const META_BG_KEY = 'MetaBg';
export const META_BG_READY_EVENT = 'meta-bg-ready';
export const META_BG_FAILED_EVENT = 'meta-bg-failed';
/** SKA-R13 game event: liveHeroSkins() changed (rig ready / evicted, slot or context change). */
export const META_HERO_LIVE_EVENT = 'meta-hero-live';
/** LOGO-R5 game event: isLogoLive() changed (the live logo rig shown / hidden in the Home slot). */
export const META_LOGO_LIVE_EVENT = 'meta-logo-live';

const ASSET_KEY = 'marsh-bg';
const SKELETON_URL = '/bg/marsh-loop/bg.json';
const ATLAS_URL = '/bg/marsh-loop/bg.atlas';
const LOGO_KEY = 'logo';
const LOGO_SKELETON_URL = '/rigs/logo/logo.json';
const LOGO_ATLAS_URL = '/rigs/logo/logo.atlas';
/** The vendored Rigby2D loader names every file of a rig `rigby2d:<key>:...` (skeleton, atlas, pages). */
const LOGO_FILE_PREFIX = `rigby2d:${LOGO_KEY}:`;
const DEFAULT_WIND = 1.15;
const FALLBACK_BG_HEX = '#043c44';
// META3-R38 canvas pedestal look (mirrors the DOM disc in screens.css): lip / rim colours and fractions of the ellipse.
const PEDESTAL_DEPTH = -1;
const BACKDROP_DEPTH = -10; // META3-R48 dim, then its layers: all under the pedestal and the rig
const BACKDROP_TEXTURE_PX = 512; // side of a painted halo texture (the ray art is 512 too)
const DEG_PER_MS_PER_RPM = 360 / 60000;
const PEDESTAL_LIP_COLOR = 0x083236;
const PEDESTAL_RIM_COLOR = 0x0a4a50;
const PEDESTAL_LIGHT_COLOR = 0xecfff8;
const PEDESTAL_LIGHT_ALPHA = 0.6;
const PEDESTAL_LIP_FRAC = 0.35;
const PEDESTAL_BODY_FRAC = 0.94;
const PEDESTAL_LIGHT_FRAC = 0.55;
const PEDESTAL_LIGHT_LIFT_FRAC = 0.12;

interface LogoRigObject {
  timeScale: number;
  skeleton: unknown;
  pose: unknown;
  state: { tracks: ({ time: number } | null | undefined)[]; apply(skeleton: unknown, pose: unknown): void };
  play(anim: string, loop?: boolean, mix?: number): unknown;
  setVisible(v: boolean): unknown;
  setPosition(x: number, y: number): unknown;
  setScale(s: number): unknown;
  destroy(): void;
}
interface RigbyLoaderPlugin { rigby?: (key: string, skeletonUrl: string, atlasUrl: string) => void }
interface RigbyFactoryPlugin { rigby?: (x: number, y: number, key: string, anim: string, loop: boolean) => LogoRigObject }

/** SPIKE everything Home's live layer needs (Boot queues it with ?x=home). */
export function queueHomeAssets(scene: Phaser.Scene): boolean {
  const ok = BgLoop.preload(scene, ASSET_KEY, SKELETON_URL, ATLAS_URL);
  SnakeRig.preloadProps(scene);
  for (const url of REVEAL_RAY_TEXTURES) scene.load.image(url, url); // META3-R47 the reveal's ray fans
  skinRigLoaderOf(scene)?.preloadInto(scene); // SKA-R12 the equipped rig only
  // LOGO-R4 the Home logo rig; its load errors stay on the logo path (see onLoadError).
  (scene.load as unknown as RigbyLoaderPlugin).rigby?.(LOGO_KEY, LOGO_SKELETON_URL, LOGO_ATLAS_URL);
  return ok;
}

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
  // LOGO-R4..R9 the Home logo overlay: own fields, visibility and failure path (never touches the hero or `failed`).
  private logoRig: LogoRigObject | null = null;
  private logoSlot: MetaLogoSlot | null = null;
  private logoState: LogoPlayback = startIntro();
  private logoTiming: LogoTiming | null = null;
  private logoUnitsW = 1;
  private logoFailed = false;
  private logoShown = false;
  /** META3-R38 canvas pedestal behind the live hero (created once, redrawn only when size or tint change). */
  private pedestal: Phaser.GameObjects.Graphics | null = null;
  private pedestalKey = '';
  /** META3-R48 canvas dim + halo / ray layers behind the live hero, only while the slot asks for them. */
  private backdropDim: Phaser.GameObjects.Graphics | null = null;
  private backdropKey = '';
  private backdropSpec: MetaHeroSlot['backdrop'] | null = null;
  private backdropLayers: { layer: BackdropLayer; image: Phaser.GameObjects.Image; angle: number }[] = [];

  constructor() {
    super(META_BG_KEY);
  }

  preload(): void {
    this.failed = false;
    this.logoFailed = false;
    if (this.game.renderer.type !== Phaser.WEBGL) {
      this.failed = true;
      return;
    }
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, this.onLoadError, this);
    if (x('home') && this.cache.json.exists(`${ASSET_KEY}:fx`)) return;
    if (!queueHomeAssets(this)) this.failed = true;
  }

  create(): void {
    this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, this.onLoadError, this);
    if (this.failed || !this.cache.json.exists(`${ASSET_KEY}:fx`)) {
      this.game.events.emit(META_BG_FAILED_EVENT);
      return;
    }

    try {
      this.cameras.main.setBackgroundColor(FALLBACK_BG_HEX);
      this.bgLoop = BgLoop.create(this, ASSET_KEY).setWind(DEFAULT_WIND);
      this.initSnakeHeroOverlay();
      this.initLogoOverlay();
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

  /** META3-R48 a box-fitted rig (the reveal) is sized by what it draws; every other slot by its skeleton header. */
  private boundsFor(rig: SnakeRig, slot: MetaHeroSlot): SnakeRig['bounds'] {
    return slot.fit === 'box' ? rig.visibleBounds() : rig.bounds;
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
    this.updateLogo(dt);
    if (!this.activeRig || !this.rigCfg || !this.heroSlot) return;
    if (!this.canShowRig(this.heroSlot)) {
      this.activeRig.setVisible(false);
      this.hidePedestal();
      this.hideBackdrop();
      this.emitLive();
      return;
    }
    this.syncHeroTransform(dt);
  }

  /** LOGO-R4 / LOGO-R6 / LOGO-R9 bind or clear the Home logo slot; every bind restarts at `intro` (Reduce Motion: the still loop frame). */
  setLogoSlot(slot: MetaLogoSlot | null): void {
    this.logoSlot = slot;
    if (!slot || !this.logoRig) {
      this.hideLogo();
      return;
    }
    if (!this.canShowLogo()) {
      this.hideLogo();
      return;
    }
    this.logoState = reduceMotion() ? startLoopStill() : startIntro();
    this.playLogoClip(0);
    this.syncLogo();
  }

  /** LOGO-R7 a tap while `loop` plays mixes into `tap`; ignored during intro / tap and under Reduce Motion. */
  tapLogo(): void {
    if (!this.logoRig || !this.logoSlot || !this.logoTiming || !this.canShowLogo()) return;
    const next = requestTap(this.logoState, reduceMotion());
    if (!next) return;
    this.logoState = next;
    this.playLogoClip(this.logoTiming.tapMixS);
    this.syncLogo();
  }

  /** LOGO-R5 true while the live logo rig is drawn in the Home slot (the static image hides). */
  isLogoLive(): boolean {
    return this.logoShown;
  }

  /** LOGO-R4 the logo rig is created after load on the overlay camera only; any failure leaves it not live (never fails the background). */
  private initLogoOverlay(): void {
    const balance = this.registry?.get('balance') as Balance | undefined;
    const cfg = balance?.ui?.logoRig;
    if (!balance || !cfg || this.logoFailed || !SnakeRig.isWebGL(this)) return;
    const cache = this.cache?.custom?.['rigby2d'] as { get?: (k: string) => RigbyCacheEntry | undefined } | undefined;
    const textures = this.textures as { exists?(key: string): boolean } | undefined;
    if (!rigPagesLoaded(cache?.get?.(LOGO_KEY), textures?.exists ? k => textures.exists!(k) : undefined)) return;
    const factory = this.add as unknown as RigbyFactoryPlugin;
    if (typeof factory.rigby !== 'function') return;
    try {
      const cam = this.ensureHeroCam();
      if (!cam) return;
      const rig = factory.rigby(0, 0, LOGO_KEY, 'intro', false);
      rig.timeScale = 0; // the scene clock drives the clip time by hand (as the hero rigs do)
      rig.setVisible(false);
      this.cameras.main.ignore(rig as unknown as Phaser.GameObjects.GameObject);
      this.logoRig = rig;
      this.logoTiming = { introS: cfg.introS, loopS: cfg.loopS, tapS: cfg.tapS, tapMixS: cfg.tapMixS };
      this.logoUnitsW = cfg.unitsW;
      this.maxFrameDeltaMs = balance.flow.maxFrameDeltaMs;
      if (this.logoSlot) this.setLogoSlot(this.logoSlot);
    } catch {
      this.logoRig = null; // logo only: the background stays healthy
    }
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

  private canShowLogo(): boolean {
    return Boolean(this.logoRig && this.logoTiming && SnakeRig.isWebGL(this));
  }

  /** LOGO-R6 the model decides the clip; the Rigby2D object only plays it (loop only for `loop`). */
  private playLogoClip(mix: number): void {
    if (!this.logoRig) return;
    this.logoRig.play(this.logoState.anim, this.logoState.anim === 'loop', mix);
    this.logoRig.timeScale = 0;
  }

  private updateLogo(dtMs: number): void {
    if (!this.logoRig || !this.logoSlot || !this.logoTiming) return;
    if (!this.canShowLogo()) {
      this.hideLogo();
      return;
    }
    const reduced = reduceMotion();
    if (reduced) {
      // LOGO-R8 no intro, no tap: hold the first frame of `loop`. Defensive: under Reduce Motion uiHost turns the meta background off (static image shows); this only runs if the scene is live while reduced.
      if (this.logoState.anim !== 'loop' || this.logoState.time !== 0) {
        this.logoState = startLoopStill();
        this.playLogoClip(0);
      }
    } else {
      const step = stepLogo(this.logoState, dtMs / 1000, this.logoTiming, false);
      this.logoState = step.state;
      if (step.switched) this.playLogoClip(0); // intro / tap end -> loop (mix 0, loop = true)
    }
    this.syncLogo();
  }

  /** LOGO-R4 place on the overlay camera from the slot rect and write the model time into the clip. */
  private syncLogo(): void {
    const rig = this.logoRig;
    if (!rig || !this.logoSlot || !this.cameras?.main) return;
    const cam = this.cameras.main;
    const place = logoPlacement(this.logoSlot.readRect(), this.game?.canvas?.getBoundingClientRect?.(), cam.width, cam.height, this.logoUnitsW);
    if (!place.visible) {
      this.hideLogo();
      return;
    }
    rig.setVisible(true);
    rig.setPosition(place.x, place.y);
    rig.setScale(place.scale);
    const entry = rig.state.tracks[0];
    if (entry) {
      entry.time = this.logoState.time;
      // the scene clock drives time by hand: drive the mix time too (same as the lab study)
      const m = entry as unknown as { mixTime?: number; mixDuration?: number; previous?: unknown };
      if (typeof m.mixTime === 'number') {
        m.mixTime = this.logoState.time;
        if (m.previous && typeof m.mixDuration === 'number' && m.mixTime >= m.mixDuration) m.previous = null;
      }
    }
    rig.state.apply(rig.skeleton, rig.pose);
    this.setLogoShown(true);
  }

  private hideLogo(): void {
    this.logoRig?.setVisible(false);
    this.setLogoShown(false);
  }

  private setLogoShown(on: boolean): void {
    if (on === this.logoShown) return;
    this.logoShown = on;
    this.game?.events?.emit(META_LOGO_LIVE_EVENT);
  }

  /** SKA-R12b overlay rigs come and go with the shared loader: create one per ready rig, then on rigReady; destroy on eviction. */
  private initSnakeHeroOverlay(): void {
    const balance = this.registry?.get('balance') as Balance | undefined;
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
    this.hidePedestal();
    this.hideBackdrop();
  }

  private hidePedestal(): void {
    this.pedestal?.setVisible(false);
  }

  private hideBackdrop(): void {
    this.backdropDim?.destroy();
    this.backdropDim = null;
    this.backdropKey = '';
    for (const l of this.backdropLayers.splice(0)) l.image.destroy();
    this.backdropSpec = null;
  }

  /** META3-R47 / R48 the reveal's dim, halo and spinning rays behind the live rig (the DOM drops its own while the rig shows). */
  private syncBackdrop(dtMs: number, canvasRect: DOMRect | undefined, gameW: number, gameH: number): void {
    const want = this.heroSlot?.backdrop;
    const rect = want?.readRect();
    if (!want || !rect || !canvasRect || !(canvasRect.width > 0) || !(canvasRect.height > 0) || !(rect.width > 0) || typeof this.add?.graphics !== 'function') {
      this.hideBackdrop();
      return;
    }
    if (this.backdropSpec !== want) {
      this.hideBackdrop();
      this.backdropSpec = want;
      const dim = this.add.graphics();
      dim.setDepth(BACKDROP_DEPTH);
      this.cameras.main.ignore(dim as unknown as Phaser.GameObjects.GameObject);
      this.backdropDim = dim;
      want.layers.forEach((layer, i) => {
        if (!this.ensureBackdropTexture(layer)) return;
        const image = this.add.image(0, 0, layer.key);
        image.setDepth(BACKDROP_DEPTH + 1 + i);
        this.cameras.main.ignore(image as unknown as Phaser.GameObjects.GameObject);
        this.backdropLayers.push({ layer, image, angle: layer.angleDeg ?? 0 });
      });
    }
    const key = `${gameW}x${gameH}:${want.dimColor}:${want.dimAlpha}`;
    if (this.backdropDim && key !== this.backdropKey) {
      this.backdropKey = key;
      this.backdropDim.clear();
      this.backdropDim.fillStyle(want.dimColor, want.dimAlpha);
      this.backdropDim.fillRect(0, 0, gameW, gameH);
    }
    const k = gameW / canvasRect.width;
    const x = (rect.left + rect.width / 2 - canvasRect.left) * k;
    const y = (rect.top + rect.height / 2 - canvasRect.top) * k;
    for (const l of this.backdropLayers) {
      const side = l.layer.sizeFrac * rect.width * k;
      l.angle = (l.angle + l.layer.rpm * DEG_PER_MS_PER_RPM * dtMs) % 360;
      l.image.setPosition(x, y);
      l.image.setDisplaySize(side, side);
      l.image.setAlpha(l.layer.alpha);
      l.image.setAngle(l.angle);
    }
  }

  /** META3-R47 a layer's texture: preloaded art, or painted once. */
  private ensureBackdropTexture(layer: BackdropLayer): boolean {
    if (this.textures?.exists(layer.key)) return true;
    if (!layer.paint) return false;
    const texture = this.textures?.createCanvas(layer.key, BACKDROP_TEXTURE_PX, BACKDROP_TEXTURE_PX);
    if (!texture) return false;
    layer.paint(texture.context, BACKDROP_TEXTURE_PX);
    texture.refresh();
    return true;
  }

  /** META3-R38 draw / place the pedestal behind the live rig; only while the slot asks for one (Home asks for none). */
  private syncPedestal(place: MetaPedestalPlacement): void {
    const tint = this.heroSlot?.readPedestalTint?.() ?? null;
    if (tint === null || !place.visible || typeof this.add?.graphics !== 'function') {
      this.hidePedestal();
      return;
    }
    if (!this.pedestal) {
      const g = this.add.graphics();
      g.setDepth(PEDESTAL_DEPTH); // below the rig (depth 0)
      this.cameras.main.ignore(g as unknown as Phaser.GameObjects.GameObject); // drawn by the unzoomed hero camera only
      this.pedestal = g;
      this.pedestalKey = '';
    }
    const key = `${Math.round(place.width)}x${Math.round(place.height)}:${tint}`;
    if (key !== this.pedestalKey) {
      this.pedestalKey = key;
      this.drawPedestal(this.pedestal, place.width, place.height, tint);
    }
    this.pedestal.setPosition(place.x, place.topY + place.height / 2);
    this.pedestal.setVisible(true);
  }

  /** META3-R38 same look as the DOM disc: hard lower lip, rim, tinted body, light top. Local origin = the ellipse centre. */
  private drawPedestal(g: Phaser.GameObjects.Graphics, w: number, h: number, tint: number): void {
    const lip = h * PEDESTAL_LIP_FRAC;
    g.clear();
    g.fillStyle(PEDESTAL_LIP_COLOR, 1);
    g.fillEllipse(0, lip, w, h);
    g.fillStyle(PEDESTAL_RIM_COLOR, 1);
    g.fillEllipse(0, 0, w, h);
    g.fillStyle(tint, 1);
    g.fillEllipse(0, 0, w * PEDESTAL_BODY_FRAC, h * PEDESTAL_BODY_FRAC);
    g.fillStyle(PEDESTAL_LIGHT_COLOR, PEDESTAL_LIGHT_ALPHA);
    g.fillEllipse(0, -h * PEDESTAL_LIGHT_LIFT_FRAC, w * PEDESTAL_LIGHT_FRAC, h * PEDESTAL_LIGHT_FRAC);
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
      this.hidePedestal();
      this.hideBackdrop();
      return;
    }
    this.activeRig.setVisible(true);
    this.activeRig.updateOverlay(dtMs, place.x, place.feetY, place.scale);
    this.syncBackdrop(dtMs, canvasRect, cam.width, cam.height);
    this.syncPedestal(metaPedestalPlacement(slotRect, canvasRect, cam.width, cam.height, this.rigCfg));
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

  private onLoadError = (file?: { key?: string }): void => {
    // LOGO-R5 a logo file error only leaves the logo not live; any other file still fails the background.
    if (typeof file?.key === 'string' && file.key.startsWith(LOGO_FILE_PREFIX)) {
      this.logoFailed = true;
      return;
    }
    if (typeof file?.key === 'string' && REVEAL_RAY_TEXTURES.includes(file.key)) return; // META3-R47 a missing ray fan only drops that layer
    this.failed = true;
  };

  private onShutdown = (): void => {
    this.scale.off(Phaser.Scale.Events.RESIZE, this.fitCamera, this);
    for (const off of this.offLoader.splice(0)) off();
    this.loader?.detach(this); // SKA-R11 only a boot preload can still be queued on this scene's loader
    this.loader = null;
    this.heroContext = 'menu';
    this.revealReady = null;
    this.liveKey = '';
    for (const rig of this.skinRigs.values()) rig.destroy();
    this.skinRigs.clear();
    this.activeRig = null;
    this.logoRig?.destroy();
    this.logoRig = null;
    this.hideBackdrop(); // META3-R48
    this.pedestal?.destroy(); // META3-R38
    this.pedestal = null;
    this.pedestalKey = '';
    this.setLogoShown(false); // LOGO-R5 emit so the static image comes back
    this.heroCam = null;
    this.bgLoop = null;
  };
}
