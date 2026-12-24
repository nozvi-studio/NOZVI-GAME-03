// LOGO-R4..R9 the Home logo overlay: own fields, visibility and failure path (never touches the hero or the background).
import Phaser from 'phaser';
import type { GameBalance } from '../config/gameBalance';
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
import { LOGO_RIG } from '../assets/bundles';
import { isRigLoaded } from '../assets/rigCache';
import type { MetaLogoSlot } from '../dom/uiBridge';
import { reduceMotion } from '../render/palette';
import type { MetaPartHost } from './metaPartHost';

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
interface RigbyFactoryPlugin { rigby?: (x: number, y: number, key: string, anim: string, loop: boolean) => LogoRigObject }

export class MetaLogo {
  private rig: LogoRigObject | null = null;
  private slot: MetaLogoSlot | null = null;
  private state: LogoPlayback = startIntro();
  private timing: LogoTiming | null = null;
  private unitsW = 1;
  private shown = false;

  /** `announce`: the answer of isLive() changed. */
  constructor(private readonly host: MetaPartHost, private readonly announce: () => void) {}

  /** LOGO-R4 the logo rig is created after load on the overlay camera only; any failure leaves it not live (never fails the background). */
  init(): void {
    const scene = this.host.scene;
    const balance = scene.registry?.get('balance') as GameBalance | undefined;
    const cfg = balance?.ui?.logoRig;
    if (!balance || !cfg || !SnakeRig.isWebGL(scene)) return;
    if (!isRigLoaded(scene, LOGO_RIG.key)) return;
    const factory = scene.add as unknown as RigbyFactoryPlugin;
    if (typeof factory.rigby !== 'function') return;
    try {
      const cam = this.host.ensureHeroCam();
      if (!cam) return;
      const rig = factory.rigby(0, 0, LOGO_RIG.key, 'intro', false);
      rig.timeScale = 0; // the scene clock drives the clip time by hand (as the hero rigs do)
      rig.setVisible(false);
      scene.cameras.main.ignore(rig as unknown as Phaser.GameObjects.GameObject);
      this.rig = rig;
      this.timing = { introS: cfg.introS, loopS: cfg.loopS, tapS: cfg.tapS, tapMixS: cfg.tapMixS };
      this.unitsW = cfg.unitsW;
      this.host.capFrameDelta(balance.flow.maxFrameDeltaMs);
      if (this.slot) this.setSlot(this.slot);
    } catch {
      this.rig = null; // logo only: the background stays healthy
    }
  }

  /** LOGO-R4 / LOGO-R6 / LOGO-R9 bind or clear the Home logo slot; every bind restarts at `intro` (Reduce Motion: the still loop frame). */
  setSlot(slot: MetaLogoSlot | null): void {
    this.slot = slot;
    if (!slot || !this.rig) {
      this.hide();
      return;
    }
    if (!this.canShow()) {
      this.hide();
      return;
    }
    this.state = reduceMotion() ? startLoopStill() : startIntro();
    this.playClip(0);
    this.sync();
  }

  /** LOGO-R7 a tap while `loop` plays mixes into `tap`; ignored during intro / tap and under Reduce Motion. */
  tap(): void {
    if (!this.rig || !this.slot || !this.timing || !this.canShow()) return;
    const next = requestTap(this.state, reduceMotion());
    if (!next) return;
    this.state = next;
    this.playClip(this.timing.tapMixS);
    this.sync();
  }

  /** LOGO-R5 true while the live logo rig is drawn in the Home slot (the static image hides). */
  isLive(): boolean {
    return this.shown;
  }

  update(dtMs: number): void {
    if (!this.rig || !this.slot || !this.timing) return;
    if (!this.canShow()) {
      this.hide();
      return;
    }
    const reduced = reduceMotion();
    if (reduced) {
      // LOGO-R8 no intro, no tap: hold the first frame of `loop`. Defensive: under Reduce Motion uiHost turns the meta background off (static image shows); this only runs if the scene is live while reduced.
      if (this.state.anim !== 'loop' || this.state.time !== 0) {
        this.state = startLoopStill();
        this.playClip(0);
      }
    } else {
      const step = stepLogo(this.state, dtMs / 1000, this.timing, false);
      this.state = step.state;
      if (step.switched) this.playClip(0); // intro / tap end -> loop (mix 0, loop = true)
    }
    this.sync();
  }

  /** Destroys the rig and keeps the slot; `retract` then says it is gone. */
  destroy(): void {
    this.rig?.destroy();
    this.rig = null;
  }

  /** LOGO-R5 emit so the static image comes back (apart from destroy: the scene announces after everything is gone). */
  retract(): void {
    this.setShown(false);
  }

  private canShow(): boolean {
    return Boolean(this.rig && this.timing && SnakeRig.isWebGL(this.host.scene));
  }

  /** LOGO-R6 the model decides the clip; the Rigby2D object only plays it (loop only for `loop`). */
  private playClip(mix: number): void {
    if (!this.rig) return;
    this.rig.play(this.state.anim, this.state.anim === 'loop', mix);
    this.rig.timeScale = 0;
  }

  /** LOGO-R4 place on the overlay camera from the slot rect and write the model time into the clip. */
  private sync(): void {
    const scene = this.host.scene;
    const rig = this.rig;
    if (!rig || !this.slot || !scene.cameras?.main) return;
    const cam = scene.cameras.main;
    const place = logoPlacement(this.slot.readRect(), scene.game?.canvas?.getBoundingClientRect?.(), cam.width, cam.height, this.unitsW);
    if (!place.visible) {
      this.hide();
      return;
    }
    rig.setVisible(true);
    rig.setPosition(place.x, place.y);
    rig.setScale(place.scale);
    this.writeTime(rig);
    this.setShown(true);
  }

  private writeTime(rig: LogoRigObject): void {
    const entry = rig.state.tracks[0];
    if (entry) {
      entry.time = this.state.time;
      // the scene clock drives time by hand: drive the mix time too (same as the lab study)
      const m = entry as unknown as { mixTime?: number; mixDuration?: number; previous?: unknown };
      if (typeof m.mixTime === 'number') {
        m.mixTime = this.state.time;
        if (m.previous && typeof m.mixDuration === 'number' && m.mixTime >= m.mixDuration) m.previous = null;
      }
    }
    rig.state.apply(rig.skeleton, rig.pose);
  }

  private hide(): void {
    this.rig?.setVisible(false);
    this.setShown(false);
  }

  private setShown(on: boolean): void {
    if (on === this.shown) return;
    this.shown = on;
    this.announce();
  }
}
