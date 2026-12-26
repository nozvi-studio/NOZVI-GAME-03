import { loadBalance } from './balance';
// Minimal rendering/input boundary double: tests execute real game/HUD handlers without a browser.
export class Signals {
  private listeners = new Map<string, { fn: (...args: any[]) => void; once: boolean; context?: unknown }[]>();
  on(key: string, fn: (...args: any[]) => void, context?: unknown): this { return this.subscribe(key, fn, false, context); }
  once(key: string, fn: (...args: any[]) => void, context?: unknown): this { return this.subscribe(key, fn, true, context); }
  private subscribe(key: string, fn: (...args: any[]) => void, once: boolean, context?: unknown): this {
    this.listeners.set(key, [...(this.listeners.get(key) ?? []), { fn, once, context }]); return this;
  }
  off(key: string, fn: (...args: any[]) => void): this {
    this.listeners.set(key, (this.listeners.get(key) ?? []).filter(l => l.fn !== fn)); return this;
  }
  /** Listeners still subscribed, for one key or for all (scene contract tests: shutdown leaves none behind). */
  count(key?: string): number { return [...this.listeners].reduce((n, [k, l]) => n + (key === undefined || k === key ? l.length : 0), 0); }
  emit(key: string, ...args: any[]): void {
    for (const l of [...(this.listeners.get(key) ?? [])]) { if (l.once) this.off(key, l.fn); l.fn.apply(l.context, args); }
  }
}
export class DrawObject extends Signals {
  name = ''; text = ''; visible = true; alpha = 1; x = 0; y = 0; scale = 1; scaleX = 1; scaleY = 1;
  width = 0; height = 0; list: DrawObject[] = []; commands: [string, ...unknown[]][] = [];
  input: { enabled: boolean } | null = null;
  mask?: object;
  setName(v: string): this { this.name = v; return this; }
  setText(v: string): this { this.text = v; this.width = v.length * 10; return this; }
  setVisible(v: boolean): this { this.visible = v; return this; }
  setAlpha(v: number): this { this.alpha = v; return this; }
  setPosition(x: number, y: number): this { this.x = x; this.y = y; return this; }
  setScale(x: number, y = x): this { this.scale = x; this.scaleX = x; this.scaleY = y; return this; }
  setSize(w: number, h: number): this { this.width = w; this.height = h; return this; }
  setX(v: number): this { this.x = v; return this; }
  setY(v: number): this { this.y = v; return this; }
  setOrigin(): this { return this; }
  texture = '';
  crop: number[] | null = null;
  setTexture(k?: string): this { if (k !== undefined) this.texture = k; return this; }
  setCrop(x: number, y: number, w: number, h: number): this { this.crop = [x, y, w, h]; return this; }
  setAngle(): this { return this; }
  setWordWrapWidth(): this { return this; }
  setAlign(): this { return this; }
  setColor(): this { return this; }
  setDepth(): this { return this; }
  setInteractive(): this { this.input = { enabled: true }; return this; }
  disableInteractive(): this { if (this.input) this.input.enabled = false; return this; }
  setMask(mask: object): this { this.mask = mask; return this; }
  clearMask(_destroy?: boolean): this { this.mask = undefined; return this; }
  createGeometryMask(): object { return {}; }
  saveTexture(): this { return this; }
  draw(): this { return this; }
  add(items: DrawObject | DrawObject[]): this { this.list.push(...(Array.isArray(items) ? items : [items])); return this; }
  getIndex(o: DrawObject): number { return this.list.indexOf(o); }
  addAt(o: DrawObject, i: number): this { this.list.splice(i, 0, o); return this; }
  clear(): this { this.commands = []; return this; }
  fillStyle(...a: unknown[]): this { this.commands.push(['fillStyle', ...a]); return this; }
  lineStyle(...a: unknown[]): this { this.commands.push(['lineStyle', ...a]); return this; }
  fillRect(...a: unknown[]): this { this.commands.push(['fillRect', ...a]); return this; }
  strokeRect(...a: unknown[]): this { this.commands.push(['strokeRect', ...a]); return this; }
  setLetterSpacing(..._a: unknown[]): this { return this; }
  setStrokeStyle(..._a: unknown[]): this { return this; }
  setRadius(r: number): this { this.width = this.height = 2 * r; return this; }
  setFillStyle(..._a: unknown[]): this { return this; }
  fillRoundedRect(...a: unknown[]): this { this.commands.push(['fillRoundedRect', ...a]); return this; }
  strokeRoundedRect(...a: unknown[]): this { this.commands.push(['strokeRoundedRect', ...a]); return this; }
  fillCircle(...a: unknown[]): this { this.commands.push(['fillCircle', ...a]); return this; }
  strokeCircle(...a: unknown[]): this { this.commands.push(['strokeCircle', ...a]); return this; }
  fillPoints(...a: unknown[]): this { this.commands.push(['fillPoints', ...a]); return this; }
  fillTriangle(...a: unknown[]): this { this.commands.push(['fillTriangle', ...a]); return this; }
  beginPath(): this { return this; }
  moveTo(): this { return this; }
  lineTo(): this { return this; }
  closePath(): this { return this; }
  fillPath(): this { return this; }
  strokePath(): this { return this; }
  arc(): this { return this; }
  fillEllipse(...a: unknown[]): this { this.commands.push(['fillEllipse', ...a]); return this; }
  strokeEllipse(...a: unknown[]): this { this.commands.push(['strokeEllipse', ...a]); return this; }
  fillGradientStyle(...a: unknown[]): this { this.commands.push(['fillGradientStyle', ...a]); return this; }
  lineBetween(...a: unknown[]): this { this.commands.push(['lineBetween', ...a]); return this; }
  removeAll(..._a: unknown[]): this { return this; }
  setStroke(..._a: unknown[]): this { return this; }
  setShadow(..._a: unknown[]): this { return this; }
  setFontFamily(..._a: unknown[]): this { return this; }
  setFontSize(..._a: unknown[]): this { return this; }
  setFontStyle(..._a: unknown[]): this { return this; }
  setLineSpacing(..._a: unknown[]): this { return this; }
  setStyle(..._a: unknown[]): this { return this; }
  setDisplaySize(..._a: unknown[]): this { return this; }
  setRotation(..._a: unknown[]): this { return this; }
  setTint(..._a: unknown[]): this { return this; }
  clearTint(..._a: unknown[]): this { return this; }
  setScrollFactor(..._a: unknown[]): this { return this; }
  destroy(): void {}
}
export function sceneHarness() {
  const objects: DrawObject[] = [];
  const delayed: { fn: () => void; removed: boolean; delay: number }[] = [];
  const make = (x = 0, y = 0): DrawObject => { const o = new DrawObject().setPosition(x, y); objects.push(o); return o; };
  const registry = new Map<string, unknown>([['balance', loadBalance()]]);
  const adds: Record<string, unknown>[] = [];
  const scene = {
    make: { graphics: (_c?: unknown, _a?: boolean) => make() },
    add: { graphics: () => make(), text: (x: number, y: number, text: string, _style?: unknown) => make(x, y).setText(text),
      image: (x: number, y: number, key: string) => make(x, y).setTexture(key).setName(key),
      circle: (x: number, y: number, r: number) => { const o = make(x, y); o.width = o.height = 2 * r; return o; },
      rectangle: (x: number, y: number, w: number, h: number) => { const o = make(x, y); o.width = w; o.height = h; return o; },
      zone: (x: number, y: number, w: number, h: number) => { const o = make(x, y); o.width = w; o.height = h; return o; },
      container: (x: number, y: number, children: DrawObject[] = []) => make(x, y).add(children) },
    textures: (() => { const keys = new Set<string>(); return { exists: (k: string) => keys.has(k),
      createCanvas: (k: string) => { keys.add(k); const ctx = new Proxy({} as Record<string, unknown>, { get: (t, p: string) => p === 'createLinearGradient' ? () => ({ addColorStop: () => {} }) : (t[p] ?? (() => {})), set: (t, p: string, v) => { t[p] = v; return true; } });
        return { context: ctx, getContext: () => ctx, refresh: () => {} }; } }; })(),
    sys: { isActive: () => true, game: { device: { input: { touch: false } } } }, game: { events: new Signals() },
    events: new Signals(), input: Object.assign(new Signals(), { keyboard: new Signals(), setGlobalTopOnly: (_v: boolean) => {} }),
    time: { delayedCall: (delay: number, fn: () => void) => { const t = { fn, removed: false, delay }; delayed.push(t); return { remove: () => { t.removed = true; } }; } },
    tweens: { add: (v: Record<string, unknown>) => { adds.push(v); return { stop: () => {} }; }, killTweensOf: (_v: unknown) => {},
      chain: (_v: unknown) => ({ stop: () => {} }) },
    registry: { get: (k: string) => registry.get(k), set: (k: string, v: unknown) => registry.set(k, v) },
  };
  return { scene, objects, registry, delayed, adds, find: (name: string) => objects.find(o => o.name === name)!,
    last: (name: string) => [...objects].reverse().find(o => o.name === name)!,
    flush: () => { for (const t of delayed.splice(0)) if (!t.removed) t.fn(); } };
}
