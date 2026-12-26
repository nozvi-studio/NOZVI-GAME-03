// ANIM-SNAKE-R9 / SKA-R12b the live Rigby2D hero over the meta screens: one overlay rig per ready skin, placed on the DOM hero slot.
import Phaser from 'phaser';
import type { GameBalance, SnakeRigShared } from '../config/gameBalance';
import { SnakeRig } from '../art/snakeRig';
import { skinRigLoaderOf, type SkinRigLoader } from '../art/skinRigLoader';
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
import type { MetaHeroAnim, MetaHeroSlot } from '../dom/uiBridge';
import { reduceMotion } from '../render/palette';
import type { HeroBackdrop } from './heroBackdrop';
import type { HeroPedestal } from './heroPedestal';
import type { MetaPartHost } from './metaPartHost';

/** What is drawn around the shown rig; the hero places and hides it, the scene destroys it. */
export interface HeroScenery {
  readonly backdrop: HeroBackdrop;
  readonly pedestal: HeroPedestal;
}

export class MetaHero {
  private rigs = new Map<RiggedSkinId, SnakeRig>();
  private active: SnakeRig | null = null;
  private cfg: SnakeRigShared | null = null;
  private slot: MetaHeroSlot | null = null;
  private loader: SkinRigLoader | null = null;
  private offLoader: (() => void)[] = [];
  private fidgetCadence: FidgetCadence | null = null;
  private context: SnakeRigContext = 'menu';
  /** SKA-R14 skins with a ready overlay rig when the reveal began (null outside a reveal). */
  private revealReady: ReadonlySet<string> | null = null;
  private liveKey = '';

  /** `announce`: the answer of liveSkins() changed. */
  constructor(private readonly host: MetaPartHost, private readonly scenery: HeroScenery, private readonly announce: () => void) {}

  /** SKA-R12b overlay rigs come and go with the shared loader: create one per ready rig, then on rigReady; destroy on eviction. */
  init(): void {
    const scene = this.host.scene;
    const balance = scene.registry?.get('balance') as GameBalance | undefined;
    const cfg = balance?.ui?.snakeRig;
    if (!balance || !cfg || !SnakeRig.isWebGL(scene)) return;
    const loader = skinRigLoaderOf(scene);
    if (!loader) return;
    this.loader = loader;
    this.cfg = cfg;
    this.fidgetCadence = balance.skinAnim.fidget;
    this.host.capFrameDelta(balance.flow.maxFrameDeltaMs);
    this.host.ensureHeroCam();
    for (const skin of RIGGED_SKINS) if (loader.isReady(skin)) this.addRig(skin);
    // SKA-R12b only reacts to rigReady / evict: downloads run on the persistent RigLoaderScene, so sleep / wake never touch them.
    this.offLoader = [loader.onReady(id => this.onRigReady(id)), loader.onEvict(id => this.dropRig(id))];
    if (this.slot) this.setSlot(this.slot);
  }

  /** ANIM-SNAKE-R9 / ANIM-CAT-R5 / SKA-R12b bind or clear the DOM hero slot; `fresh` = the rig just became ready (start at idle t = 0). */
  setSlot(slot: MetaHeroSlot | null, fresh = false): boolean {
    const prevSkin = this.slot?.skin ?? null;
    const prevRig = this.active;
    this.slot = slot;
    const rig = slot && this.cfg && this.canShowRig(slot) ? this.rigs.get(slot.skin) ?? null : null;
    if (!slot || !rig) return this.refuse();
    if (prevRig && prevRig !== rig) prevRig.setVisible(false);
    this.active = rig;
    this.loader?.touch(slot.skin); // SKA-R11 the shown rig stays most recently used
    if (slot.initialAnim) rig.play(slot.initialAnim, { loop: slot.loop });
    else if (fresh || prevSkin !== slot.skin || prevRig !== rig || slot.fit === 'box') rig.reset(); // SKA-R4 / SKA-R12b idle at t = 0
    // META3-R48 it cannot be sized to the portrait: the portrait stays, never a smaller animal
    if (slot.fit === 'box' && !rig.visibleBounds()) return this.refuse();
    this.sync(0);
    this.emitLive();
    return true;
  }

  /** ANIM-SNAKE-R9 / ANIM-CAT-R5 trigger a meta animation clip (poke / celebrate / denied / idle) on the active rig. */
  play(anim: MetaHeroAnim, opts?: { loop?: boolean }): void {
    if (!this.active || !this.slot || !this.canShowRig(this.slot)) return;
    this.active.play(anim, opts);
  }

  /** SKA-R16 the fidget clips the shown rig can play. */
  fidgets(): SnakeRig['availableFidgets'] {
    return this.active?.availableFidgets ?? [];
  }

  /** META3-R48 where the shown rig is drawn (viewport CSS px); null when nothing is shown. */
  drawnRect(): ReturnType<typeof metaDrawnRect> {
    const scene = this.host.scene;
    const cam = scene.cameras?.main;
    if (!this.active || !this.cfg || !this.slot || !cam) return null;
    return metaDrawnRect(this.slot.readRect(), scene.game?.canvas?.getBoundingClientRect?.(), cam.width, cam.height, this.cfg, this.boundsFor(this.active, this.slot), this.slot.fit);
  }

  /** ANIM-SNAKE-R9 current active rig clip name (used by tests and QA). */
  currentAnim(): string | null {
    return this.active?.currentAnim ?? this.rigs.values().next().value?.currentAnim ?? null;
  }

  /** ANIM-SNAKE-R9 / ANIM-CAT-R5 true when at least one meta skin rig is loaded and eligible on this renderer. */
  isReady(): boolean {
    return this.rigs.size > 0 && Boolean(this.cfg && SnakeRig.isWebGL(this.host.scene));
  }

  update(dtMs: number): void {
    if (!this.active || !this.cfg || !this.slot) return;
    if (!this.canShowRig(this.slot)) {
      this.hideShown(this.active);
      this.emitLive();
      return;
    }
    this.sync(dtMs);
  }

  /** Places the shown rig and its scenery again without moving time on (after a resize). */
  resync(): void {
    if (this.slot && this.active) this.sync(0);
  }

  /** SKA-R2 / SKA-R14 marbleScreen sets reveal around the reveal, menu after (poke / denied ignored in reveal). */
  setContext(context: 'menu' | 'reveal'): void {
    if (context === this.context) return;
    this.context = context;
    this.revealReady = context === 'reveal' ? new Set(this.rigs.keys()) : null;
    for (const rig of this.rigs.values()) rig.setContext(context);
    if (this.slot) this.setSlot(this.slot);
    else this.emitLive();
  }

  /** SKA-R13 the skins whose DOM portrait the live rig replaces right now (uiHost hides only these). */
  liveSkins(): readonly string[] {
    return this.active && this.slot && this.canShowRig(this.slot) ? [this.slot.skin] : [];
  }

  /** Leaves the loader and destroys the rigs; the slot is kept for a restart, the scenery is the scene's to destroy. */
  destroy(): void {
    for (const off of this.offLoader.splice(0)) off();
    this.loader?.detach(this.host.scene); // SKA-R11 only this scene's own preload can still be queued on its loader
    this.loader = null;
    this.context = 'menu';
    this.revealReady = null;
    this.liveKey = '';
    for (const rig of this.rigs.values()) rig.destroy();
    this.rigs.clear();
    this.active = null;
  }

  /** SKA-R7 / SKA-R12b the hero overlay for one skin: context of the screen, the skin's fidgets (MetaBgScene hero only). */
  private addRig(skin: string): SnakeRig | null {
    const scene = this.host.scene;
    const existing = this.rigs.get(skin);
    if (existing || !this.cfg) return existing ?? null;
    try {
      const rig = SnakeRig.createOverlay(scene, this.cfg, skin, {
        context: this.context,
        fidgets: this.fidgetCadence ? { count: skinProfile(skin).fidgets, cadence: this.fidgetCadence, rand: Math.random } : undefined,
      });
      rig.setVisible(false);
      scene.cameras.main.ignore(rig.rig as unknown as Phaser.GameObjects.GameObject);
      this.rigs.set(skin, rig);
      scene.registry.set('metaSnakeRigReady', true);
      return rig;
    } catch {
      return null;
    }
  }

  /** SKA-R12b swap the static head for the rig if the slot still shows this skin; SKA-R13 otherwise it only fills the LRU. */
  private onRigReady(skin: string): void {
    if (!this.addRig(skin)) return;
    if (this.slot?.skin === skin) this.setSlot(this.slot, true);
    else this.emitLive();
  }

  /** SKA-R11 eviction destroys this skin's overlay rig (the loader frees cache and textures right after). */
  private dropRig(skin: string): void {
    const rig = this.rigs.get(skin);
    if (!rig) return;
    if (this.active === rig) this.active = null;
    rig.destroy();
    this.rigs.delete(skin);
    this.emitLive();
  }

  private emitLive(): void {
    const key = this.liveSkins().join(',');
    if (key === this.liveKey) return;
    this.liveKey = key;
    this.announce();
  }

  /** The slot cannot be served: nothing of the hero stays on screen. */
  private refuse(): false {
    for (const rig of this.rigs.values()) rig.setVisible(false);
    this.active = null;
    this.hideScenery();
    this.emitLive();
    return false;
  }

  private hideShown(rig: SnakeRig): void {
    rig.setVisible(false);
    this.hideScenery();
  }

  private hideScenery(): void {
    this.scenery.pedestal.hide();
    this.scenery.backdrop.destroy();
  }

  /** META3-R48 HEAD-R1 a slot with a fit sizes the rig by what it draws; the others by its skeleton header. */
  private boundsFor(rig: SnakeRig, slot: MetaHeroSlot): SnakeRig['bounds'] {
    if (!slot.fit) return rig.bounds;
    return (slot.fit !== 'box' && rigHead(slot.skin)) || rig.visibleBounds();
  }

  private canShowRig(slot: MetaHeroSlot): boolean {
    // SKA-R14 a rig not ready when the reveal began stays static for the whole reveal (no swap mid-reveal).
    if (this.context === 'reveal' && this.revealReady && !this.revealReady.has(slot.skin)) return false;
    return shouldUseSkinRig({
      isWebGL: SnakeRig.isWebGL(this.host.scene),
      reduced: reduceMotion(),
      skin: slot.skin,
      rigLoaded: SnakeRig.isLoaded(this.host.scene, slot.skin),
    });
  }

  private sync(dtMs: number): void {
    const scene = this.host.scene;
    if (!this.active || !this.cfg || !this.slot || !scene.cameras?.main) return;
    const cam = scene.cameras.main;
    const canvasRect = scene.game?.canvas?.getBoundingClientRect?.();
    const slotRect = this.slot.readRect();
    const place = metaHeroPlacement(slotRect, canvasRect, cam.width, cam.height, this.cfg, this.boundsFor(this.active, this.slot), this.slot.fit);
    if (!place.visible) {
      this.hideShown(this.active);
      return;
    }
    this.active.setVisible(true);
    this.active.updateOverlay(dtMs, place.x, place.feetY, place.scale);
    this.scenery.backdrop.update(this.slot.backdrop, dtMs, canvasRect, cam.width, cam.height);
    this.scenery.pedestal.update(metaPedestalPlacement(slotRect, canvasRect, cam.width, cam.height, this.cfg), this.slot);
  }
}
