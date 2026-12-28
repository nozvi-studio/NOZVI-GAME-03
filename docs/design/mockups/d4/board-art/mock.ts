// Mockup only (BOARD-ART, Gate A): L20 with the real map, the real timings and, on the left, the game's own drawing code.
import Phaser from 'phaser';
import type { GateView, SimSnapshot, SpikeView, CoconutView } from '../../../../../src/core';
import { parseGameBalance } from '../../../../../src/game/config/gameBalance';
import { rigbyPhaser } from '../../../../../src/game/vendor/rigby2d/rigby2d-phaser-0.5.1.mjs';
import { HazardRigLayer } from '../../../../../src/game/art/hazardRig';
import { HAZARD_RIG_REGISTRY } from '../../../../../src/game/art/hazardRigModel';
import { setBoard, setRenderScale } from '../../../../../src/game/layout';
import { boardLook } from '../../../../../src/game/render/biomePalette';
import { buildBoardTexture, drawBoardFrame } from '../../../../../src/game/render/board';
import { drawCycles } from '../../../../../src/game/render/cycles';
import { drawMovers, pathDirs } from '../../../../../src/game/render/movers';
import { newPulse, telegraphCtx, telegraphPulse } from '../../../../../src/game/render/telegraph';
import rawBalance from '../../../../../config/balance.json';
import terrain from '../../../../../config/terrain.json';

const b = parseGameBalance(rawBalance), tel = telegraphCtx(b), look = boardLook(4), N = 15, SIZE = 340, R = Math.min(3, Math.max(2, devicePixelRatio));
const FILL = 0.88; // share of the picture square a sprite fills
setRenderScale(R); setBoard({ x: 0, y: 0, size: SIZE });
const st: Record<string, string> = { gate: 'A', speed: '1', coco: 'coconut_shell' };
const PICS = ['spike_flat', 'spike_warn', 'spike_up', 'gateA_open', 'gateA_warn', 'gateA_closed', 'gateB_open', 'gateB_warn', 'gateB_closed', 'coconut_shell', 'coconut_brown', 'coconut_face', 'coconut_blink', 'coconut_trail', 'lane_warn', 'lane_rest'];
const map = terrain.blueprints.find(m => m.biome === 4)! as unknown as { rows: string[]; pieces: { family: string; periodMs: number; offsetMs: number; cells?: [number, number][]; lane?: { axis: string; index: number; from: string } }[] };

type Phases = { downMs: number; warnMs: number; upMs: number };
const GATE: Phases = { downMs: b.gate.openMs, warnMs: b.gate.warnMs, upMs: b.gate.closedMs };
/** Same rule as cellTime / cyclePhase in src/core/hazards. */
function cycle(p: Phases, t: number): { vis: 'down' | 'warn' | 'up'; warnLeftMs: number; since: number } {
  if (t < 0 || t < p.downMs || t >= p.downMs + p.warnMs + p.upMs) return { vis: 'down', warnLeftMs: 0, since: t };
  return t < p.downMs + p.warnMs ? { vis: 'warn', warnLeftMs: p.downMs + p.warnMs - t, since: t - p.downMs } : { vis: 'up', warnLeftMs: 0, since: t - p.downMs - p.warnMs };
}
const at = (p: { periodMs: number; offsetMs: number }, now: number): number => now < p.offsetMs ? -1 : (now - p.offsetMs) % p.periodMs;
const lane = (l: { axis: string; index: number; from: string }) => {
  const c = Array.from({ length: N }, (_, i) => l.axis === 'row' ? { x: i, y: l.index } : { x: l.index, y: i });
  return l.from === 'end' ? c.reverse() : c;
};
function roll(id: number, path: { x: number; y: number }[], t: number): CoconutView[] {
  const w = b.coconut.warnMs, i = Math.floor((t - w) / b.coconut.cellMs);
  if (t < 0 || i >= path.length) return [];
  return [{ id, path, cell: i < 0 ? null : path[i]!, state: t < w ? 'warn' : 'move', t: t < w ? t : (t - w) % b.coconut.cellMs, warnMs: w } as CoconutView];
}
function snap(now: number): SimSnapshot {
  const gate: GateView[] = [], spike: SpikeView[] = [], coconut: CoconutView[] = [];
  map.pieces.forEach((p, id) => {
    const t = at(p, now);
    if (p.family === 'coconut') coconut.push(...roll(id, lane(p.lane!), t));
    else {
      const c = cycle(p.family === 'gate' ? GATE : b.spike, t), cells = p.cells!.map(([x, y]) => ({ x, y, delay: 0, vis: c.vis, warnLeftMs: c.warnLeftMs }));
      if (p.family === 'gate') gate.push({ id, t: now, lifeMs: 1e9, state: 'live', fence: [], gate: cells });
      else spike.push({ id, t: now, lifeMs: 1e9, ending: false, cells });
    }
  });
  const cells = map.rows.flatMap((r, y) => r.split(' ').flatMap((c, x) => /^[RF]/.test(c) ? [{ x, y, kind: c[0], state: 'solid', leftMs: 0 }] : []));
  return { timeMs: now, hazards: [], fixedTerrain: { name: 'mock', cells }, families: { gate, spike, coconut, npc: [], bird: null, bomb: [], shrink: null } } as unknown as SimSnapshot;
}

const pulse = newPulse();
/** Pooled pictures by key, the way the sprite layer will work. */
class Art {
  private readonly pool = new Map<string, Phaser.GameObjects.Image>();
  private seen = new Set<string>();
  constructor(private readonly s: Phaser.Scene, private readonly into: Phaser.GameObjects.Container) {}
  begin(): void { this.seen = new Set(); }
  put(key: string, frame: string, x: number, y: number, size: number, o: { sx?: number; sy?: number; rot?: number; a?: number; foot?: boolean } = {}): void {
    if (size > 90) frame += '@big';
    if (!this.s.textures.exists(frame)) return;
    let i = this.pool.get(key);
    if (!i) { i = this.s.add.image(0, 0, frame); this.into.add(i); this.pool.set(key, i); }
    const d = size / FILL, sy = o.sy ?? 1; // foot: squash towards the floor, not towards the centre
    i.setTexture(frame).setPosition(x, y + (o.foot ? size * (1 - sy) / 2 : 0)).setDisplaySize(d * (o.sx ?? 1), d * sy).setRotation(o.rot ?? 0).setAlpha(o.a ?? 1).setVisible(true);
    this.seen.add(key);
  }
  end(): void { for (const [k, i] of this.pool) if (!this.seen.has(k)) i.setVisible(false); }
}
/** Landing: starts at full danger size (R3), overshoots, settles. */
const pop = (ms: number): [number, number] => { const k = Math.exp(-ms / 70) * Math.cos(ms / 32); return [1 + 0.1 * k, 1 - 0.08 * k + 0.14 * Math.exp(-(((ms - 60) / 30) ** 2))]; };
const BLINK_EVERY = 1100, BLINK = 130;
function coconutArt(art: Art, key: string, x: number, y: number, size: number, turn: number, hop: number, now: number, d = { x: 1, y: 0 }): void {
  art.put(`${key}t`, 'coconut_trail', x - d.x * size * 0.72, y - d.y * size * 0.72, size * 0.9, { rot: Math.atan2(d.y, d.x), a: 0.85 });
  art.put(`${key}s`, st.coco!, x, y - hop, size, { rot: turn });
  art.put(`${key}f`, now % BLINK_EVERY < BLINK ? 'coconut_blink' : 'coconut_face', x, y - hop, size * 0.94);
}
function lanes(art: Art, s: SimSnapshot, cell: number): void {
  const lit = new Set(s.families.coconut.filter(c => c.state === 'warn').flatMap(c => c.path.map(q => `${q.x},${q.y}`)));
  for (const c of s.families.coconut) {
    const warn = c.state === 'warn', dirs = pathDirs(c.path), gone = c.cell ? c.path.findIndex(q => q.x === c.cell!.x && q.y === c.cell!.y) : -1;
    const p = warn ? telegraphPulse(c.warnMs - c.t, c.warnMs, tel.cfg, false, pulse) : null, base = p ? (p.urgent ? 1 : 0.4 + 0.6 * p.alpha) : 0.75, k = p?.scale ?? 1;
    c.path.forEach((q, i) => {
      if (i < gone || (!warn && lit.has(`${q.x},${q.y}`))) return; // the ball has passed, or a warning lane crosses here
      const wave = warn ? 0.5 + 0.5 * Math.cos((i / 5 - c.t / 380) * 2 * Math.PI) : 1; // light runs in the rolling direction
      art.put(`l${c.id}:${i}`, warn ? 'lane_warn' : 'lane_rest', (q.x + 0.5) * cell, (q.y + 0.5) * cell, cell * 0.62 * k, { rot: Math.atan2(dirs[i]!.y, dirs[i]!.x), a: base * (0.75 + 0.25 * wave) });
    });
  }
}
function pieces(art: Art, s: SimSnapshot, cell: number, now: number): void {
  const one = (key: string, c: { x: number; y: number; vis: string; warnLeftMs: number }, f: [string, string, string], warnMs: number, upSize: number, since: number) => {
    const x = (c.x + 0.5) * cell, y = (c.y + 0.5) * cell;
    if (c.vis === 'down') art.put(key, f[0], x, y, cell * 0.92);
    else if (c.vis === 'warn') {
      const p = telegraphPulse(c.warnLeftMs, warnMs, tel.cfg, false, pulse), shake = p.urgent ? Math.sin(now / 14) * cell * 0.03 : 0;
      art.put(key, f[1], x + shake, y, cell * 0.96 * p.scale);
    } else { const [sx, sy] = pop(since); art.put(key, f[2], x, y - cell * (upSize - 1) / 2, cell * upSize, { sx, sy, foot: true }); }
  };
  map.pieces.forEach((p, id) => {
    if (p.family === 'coconut') return;
    const g = p.family === 'gate', since = cycle(g ? GATE : b.spike, at(p, now)).since;
    const f = g ? [`gate${st.gate}_open`, `gate${st.gate}_warn`, `gate${st.gate}_closed`] : ['spike_flat', 'spike_warn', 'spike_up'];
    const v = (g ? s.families.gate.find(q => q.id === id)?.gate : s.families.spike.find(q => q.id === id)?.cells) ?? [];
    v.forEach((c, i) => { one(`p${id}:${i}`, c, f as [string, string, string], g ? b.gate.warnMs : b.spike.warnMs, g ? 1.0 : 1.12, since); });
  });
  for (const c of s.families.coconut) if (c.cell) {
    const i = c.path.findIndex(q => q.x === c.cell!.x && q.y === c.cell!.y), d = pathDirs(c.path)[i]!, k = i + c.t / b.coconut.cellMs;
    coconutArt(art, `c${c.id}`, (c.cell.x + 0.5) * cell, (c.cell.y + 0.5) * cell, cell * 1.02, k * 2.1 * (d.x || d.y), 0, now, d);
  }
}

let clock = 9000;
(window as unknown as { mockAt(ms: number): void }).mockAt = ms => { clock = ms; st.speed = '0'; paint(); }; // for captures
class Base extends Phaser.Scene {
  preload(): void {
    for (const p of PICS) { this.load.image(p, `./img/${p}-s.webp`); this.load.image(`${p}@big`, `./img/${p}.webp`); }
    const load = this.load as unknown as { rigby(k: string, s: string, a: string): void };
    for (const r of Object.values(HAZARD_RIG_REGISTRY)) load.rigby(r.key, `/${r.skeleton}`, `/${r.atlas}`);
    load.rigby('coco', './rig/coconut.json', './rig/coconut.atlas'); load.rigby('coco-lane', './rig/coconut_lane.json', './rig/coconut_lane.atlas');
  }
}
class BoardScene extends Base {
  private g!: Phaser.GameObjects.Graphics; private rigs!: HazardRigLayer; private floor!: Art; private top!: Art;
  constructor(private readonly fresh: boolean) { super('b'); }
  create(): void {
    this.cameras.main.setOrigin(0).setZoom(R);
    const cell = SIZE / N, fr = this.add.graphics().setPosition(10, 20); drawBoardFrame(fr, look, SIZE, cell);
    const im = this.add.image(0, 0, buildBoardTexture(this, look, N)).setOrigin(0).setDisplaySize(SIZE, SIZE);
    const low = this.add.container(0, 0), high = this.add.container(0, 0); this.g = this.add.graphics();
    const board = this.add.container(10, 20, [im, low, this.g, high]);
    this.rigs = new HazardRigLayer(this, board, this.g, b); this.floor = new Art(this, low); this.top = new Art(this, high);
  }
  override update(): void {
    const cell = SIZE / N, s = snap(clock); this.g.clear();
    if (this.fresh) { this.floor.begin(); lanes(this.floor, s, cell); this.floor.end(); this.top.begin(); pieces(this.top, s, cell, clock); this.top.end(); }
    else { drawCycles(this.g, s, cell, tel, false, look); drawMovers(this.g, s, cell, tel, false, look); }
    this.rigs.sync(s, cell, clock);
  }
}
interface RigObj extends Phaser.GameObjects.GameObject { setScale(k: number): RigObj; setPosition(x: number, y: number): RigObj; setVisible(v: boolean): RigObj; setAlpha(a: number): RigObj; timeScale: number }
class CocoScene extends Base {
  private art!: Art; private small?: RigObj; private big?: RigObj;
  constructor(private readonly rig: boolean) { super('c'); }
  create(): void {
    this.cameras.main.setOrigin(0).setZoom(R);
    const g = this.add.graphics().setPosition(10, 12), cell = SIZE / N;
    for (let x = 0; x < N; x++) for (let y = 0; y < 8; y++) g.fillStyle((x + y) % 2 ? look.groundA : look.groundB).fillRect(x * cell, y * cell, cell + 0.5, cell + 0.5);
    this.art = new Art(this, this.add.container(10, 12));
    if (this.rig) { const add = this.add as unknown as { rigby(x: number, y: number, k: string, a: string, l: boolean): RigObj }; this.small = add.rigby(0, 0, 'coco', 'roll_right', true); this.big = add.rigby(180, 118, 'coco', 'roll_right', true).setScale(100 / 200); }
  }
  override update(): void {
    const cell = SIZE / N, period = 3600, t = clock % period, [c] = roll(1, lane({ axis: 'row', index: 0, from: 'start' }), t), k = clock / b.coconut.cellMs;
    this.art.begin();
    if (c) lanes(this.art, { families: { coconut: [c] } } as unknown as SimSnapshot, cell);
    if (this.rig) {
      for (const o of [this.small!, this.big!]) o.timeScale = Number(st.speed);
      this.small!.setVisible(!!c?.cell); if (c?.cell) this.small!.setPosition(10 + (c.cell.x + 0.5) * cell, 12 + 0.5 * cell).setScale(cell / 200);
    } else {
      if (c?.cell) coconutArt(this.art, 's', (c.cell.x + 0.5) * cell, 0.5 * cell, cell * 1.02, k * 2.1, 0, clock);
      coconutArt(this.art, 'b', 170, 106, 102, k * 2.1, 0, clock);
    }
    this.art.end();
  }
}
const { RigbyPlugin } = rigbyPhaser(Phaser);
const start = (id: string, h: number, scene: Phaser.Scene) => new Phaser.Game({ type: Phaser.WEBGL, parent: id, width: 360 * R, height: h * R, transparent: true, banner: false, render: { pixelArt: false, antialias: true }, // zoom alone would switch pixelArt on
   audio: { noAudio: true },
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / R }, plugins: { scene: [{ key: 'RigbyPlugin', plugin: RigbyPlugin, mapping: 'rigby' }] }, scene });
start('before', 380, new BoardScene(false)); start('after', 380, new BoardScene(true)); start('rig', 210, new CocoScene(true)); start('tex', 210, new CocoScene(false));
let last = performance.now();
const tick = (n: number): void => { clock += Math.min(50, n - last) * Number(st.speed); last = n; requestAnimationFrame(tick); };
requestAnimationFrame(tick);

const NAMES: [string, string][] = [['spike_flat', 'Gai: nghỉ'], ['spike_warn', 'Gai: cảnh báo'], ['spike_up', 'Gai: nguy hiểm'], ['gateA_open', 'Cổng A: mở'], ['gateA_warn', 'A: sắp đóng'], ['gateA_closed', 'A: đóng'],
  ['gateB_open', 'Cổng B: mở'], ['gateB_warn', 'B: sắp đóng'], ['gateB_closed', 'B: đóng'], ['coconut_shell', 'Dừa vàng'], ['coconut_brown', 'Dừa nâu'], ['coconut_face', 'Mặt dừa'], ['coconut_blink', 'Chớp mắt'], ['lane_warn', 'Làn: cảnh báo'], ['lane_rest', 'Làn: đang lăn']];
const img = (n: string, px: number): string => `<img src="./img/${n}.webp" width="${px}" height="${px}" alt="">`;
document.getElementById('sheet')!.innerHTML = ['#9b4612', '#33308e', '#24144d'].map(c => `<div class="floor" style="background:${c}">${NAMES.map(([n, t]) => `<figure>${img(n, 88)}${t}</figure>`).join('')}</div>`
  + `<div class="floor" style="background:${c}">${[35, 23].map(px => NAMES.map(([n]) => `<figure class="s">${img(n, px)}</figure>`).join('')).join('')}</div>`).join('');
const paint = (): void => { document.querySelectorAll<HTMLElement>('[data-k]').forEach(e => { const on = st[e.dataset.k!] === e.dataset.v; e.classList.toggle('on', on); e.setAttribute('aria-pressed', String(on)); }); };
document.addEventListener('click', e => { const t = (e.target as HTMLElement).closest<HTMLElement>('[data-k]'); if (t) { st[t.dataset.k!] = t.dataset.v!; paint(); } });
addEventListener('error', e => { document.getElementById('err')!.textContent = e.message; });
paint();
