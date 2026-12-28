// Doubles for the scene contract tests. No src imports here: vi.mock factories load this file.
import { DrawObject } from './scene';

/** Ordered record of what the doubles were asked to do. */
export const log: string[] = [];
export const rigFlags = { webgl: false, snake: false, hazard: false, board: false };
export function resetFakes(): void {
  log.length = 0;
  rigFlags.webgl = rigFlags.snake = rigFlags.hazard = rigFlags.board = false;
  FakeSnakeRig.made.length = 0;
}

export const phaserStub = () => ({
  default: {
    WEBGL: 2, CANVAS: 1, AUTO: 0, Scene: class { constructor(readonly sceneKey?: string | { key: string }) {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update', START: 'start' } },
    Core: { Events: { BLUR: 'blur', HIDDEN: 'hidden' } },
    Math: { Easing: { Cubic: { Out: (t: number) => t } } },
    Scale: { Events: { RESIZE: 'resize' }, FIT: 1, CENTER_BOTH: 1 },
    GameObjects: { Extern: class {} }, BlendModes: { NORMAL: 0, ADD: 1 },
    Geom: { Rectangle: Object.assign(class {}, { Contains: () => false }) },
  },
});

/** A Graphics that records every call, also the ones DrawObject does not know. */
export function recordingGraphics(base: DrawObject): DrawObject {
  const proxy: DrawObject = new Proxy(base, {
    get(target, prop) {
      if (prop === 'kind') return 'graphics';
      if (prop in target) {
        const v = Reflect.get(target, prop) as unknown;
        if (typeof v !== 'function') return v;
        return (...a: unknown[]) => { const r = (v as (...x: unknown[]) => unknown).apply(target, a); return r === target ? proxy : r; };
      }
      return (...a: unknown[]) => { target.commands.push([String(prop), ...a]); return proxy; };
    },
  });
  return proxy;
}

export class FakeSnakeRig {
  static made: FakeSnakeRig[] = [];
  static isWebGL(): boolean { return rigFlags.webgl; }
  static isLoaded(): boolean { return rigFlags.snake; }
  static create(_s: unknown, _b: unknown, _l: unknown, _c: unknown, _h: unknown, skin: string): FakeSnakeRig { return new FakeSnakeRig(skin, 'run'); }
  static createOverlay(_s: unknown, _c: unknown, skin: string): FakeSnakeRig { return new FakeSnakeRig(skin, 'overlay'); }
  readonly rig = { setDepth: () => {} };
  readonly bounds = { x: -50, y: -100, w: 100, h: 100 };
  readonly availableFidgets: never[] = [];
  currentAnim = 'idle';
  visible = true;
  destroyed = false;
  constructor(readonly skin: string, readonly kind: 'run' | 'overlay') { FakeSnakeRig.made.push(this); }
  visibleBounds() { return this.bounds; }
  setVisible(v: boolean): void { this.visible = v; }
  readonly body = new DrawObject();
  get parts(): DrawObject[] { return [this.body]; }
  setAlpha(a: number): void { this.body.setAlpha(a); }
  setContext(): void {}
  reset(): void {}
  play(anim: string): void { this.currentAnim = anim; }
  update(): void { log.push('snake.update'); }
  updateOverlay(): void { log.push('snake.updateOverlay'); }
  destroy(): void { this.destroyed = true; log.push(`snake.destroy:${this.kind}:${this.skin}`); }
}

export class FakeHazardRig {
  static isWebGL(): boolean { return rigFlags.webgl; }
  static isLoaded(): boolean { return rigFlags.hazard; }
  liveCount = 0;
  onDeathHit(): boolean { log.push('hazard.deathHit'); return true; }
  onShieldBroke(): void {}
  sync(): void { log.push('hazard.sync'); }
  reset(): void {}
  destroy(): void { log.push('hazard.destroy'); }
}

/** Draws the mango and orbs of the snapshot "as rigs": the procedural art of those cells must then be skipped. */
export class FakeBoardRig {
  static isWebGL(): boolean { return rigFlags.webgl && rigFlags.board; }
  static loadedKinds(): Set<string> { return new Set(); }
  rigged = new Set<string>();
  liveCount = 0;
  fallbackCount = 0;
  onEvents(): void { log.push('board.onEvents'); }
  sync(s: { mango: { x: number; y: number; golden: boolean } | null; orbs: readonly { x: number; y: number }[] }): void {
    log.push('board.sync');
    this.rigged = new Set(s.orbs.map(o => `pk:orb:${o.x},${o.y}`));
    if (s.mango) this.rigged.add(`pk:${s.mango.golden ? 'golden' : 'mango'}:${s.mango.x},${s.mango.y}`);
  }
  reset(): void {}
  destroy(): void { log.push('board.destroy'); }
}
