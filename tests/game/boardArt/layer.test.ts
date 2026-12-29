// BOARD-ART-R1, R2, R4, R7 the pooled sprites, and which drawing the painter uses.
import { beforeEach, expect, it, vi } from 'vitest';
import type { ArtPose } from '../../../src/game/art/boardArt';
import { BoardArtLayer } from '../../../src/game/art/BoardArtLayer';
import { BOARD_ART } from '../../../src/game/art/boardArt/frames';

class Sprite {
  x = 0; y = 0; w = 0; h = 0; visible = true; alpha = 1; rotation = 0; flipX = false; dead = false;
  constructor(public frame: string) {}
  setFrame(f: string): this { this.frame = f; return this; }
  setPosition(x: number, y: number): this { this.x = x; this.y = y; return this; }
  setDisplaySize(w: number, h: number): this { this.w = w; this.h = h; return this; }
  setRotation(r: number): this { this.rotation = r; return this; }
  setAlpha(a: number): this { this.alpha = a; return this; }
  setFlipX(f: boolean): this { this.flipX = f; return this; }
  setVisible(v: boolean): this { this.visible = v; return this; }
}
class Box {
  list: unknown[] = []; name = '';
  setName(n: string): this { this.name = n; return this; }
  add(o: unknown): this { this.list.push(o); return this; }
  addAt(o: unknown, i: number): this { this.list.splice(i, 0, o); return this; }
  getIndex(o: unknown): number { return this.list.indexOf(o); }
  destroy(): void { for (const o of this.list) (o as Sprite).dead = true; this.list = []; }
}
const made: Sprite[] = [], added: string[] = [];
const ground = { id: 'ground' }, hazards = { id: 'hazards' }, mango = { id: 'mango' }, overlay = { id: 'overlay' };
function setup(image = true, json: unknown = { spike_flat: { x: 0, y: 0, w: 96, h: 96 }, spike_up: { x: 98, y: 0, w: 96, h: 96 } }) {
  const board = new Box(); board.list = [ground, hazards, mango, overlay];
  const scene = {
    textures: { exists: (k: string) => image && k === BOARD_ART.key, get: () => ({ has: (n: string) => added.includes(n), add: (n: string) => { added.push(n); } }) },
    cache: { json: { get: () => json } },
    add: { container: () => new Box(), image: (_x: number, _y: number, _k: string, f: string) => { const s = new Sprite(f); made.push(s); return s; } },
  };
  return { board, layer: BoardArtLayer.create(scene as never, board as never, { ground, hazards, overlay } as never, 0.88) };
}
const pose = (o: Partial<ArtPose> = {}): ArtPose => ({ frame: 'spike_flat', x: 3, y: 4, scaleX: 1, scaleY: 1, rotation: 0, flipX: false, alpha: 1, layer: 'danger', ...o });
beforeEach(() => { made.length = 0; added.length = 0; vi.clearAllMocks(); });

it('BOARD-ART-R2 no layer without the picture or its frame table', () => {
  expect(setup(false).layer).toBeNull();
  expect(setup(true, null).layer).toBeNull();
});
it('the floor pictures lie above the ground layer, the pieces above the hazards and below the mango, the arrow on top', () => {
  const { board } = setup();
  expect(board.list.map(o => (o as { id?: string; name?: string }).id ?? (o as Box).name)).toEqual(['ground', 'board-art-ground', 'hazards', 'board-art-danger', 'mango', 'overlay', 'board-art-top']);
});
it('BOARD-ART-R4 a pose at cell (3, 4) with cell size 20 is drawn at (70, 90)', () => {
  const { layer } = setup(); layer!.sync([pose()], 20);
  expect(made[0]).toMatchObject({ x: 70, y: 90, frame: 'spike_flat', visible: true });
  expect(made[0]!.w).toBeCloseTo(20 / 0.88);
});
it('BOARD-ART-R14 a lift moves the sprite but not its place in the drawing order', () => {
  const { layer } = setup(); layer!.sync([pose({ dy: 0.1 }), pose({ dy: -0.5, frame: 'spike_up' })], 20);
  expect(made.map(m => [m.frame, m.y])).toEqual([['spike_flat', 92], ['spike_up', 80]]);
});
it('BOARD-ART-R7 a sprite is reused, hidden without a pose, and taken again', () => {
  const { layer } = setup();
  layer!.sync([pose()], 20); layer!.sync([pose({ frame: 'spike_up' })], 20);
  expect(made).toHaveLength(1); expect(made[0]!.frame).toBe('spike_up');
  layer!.sync([], 20); expect(made[0]!.visible).toBe(false);
  layer!.sync([pose({ x: 1 })], 20); expect(made).toHaveLength(1); expect(made[0]!.visible).toBe(true);
});
it('lower rows are drawn over upper rows, and poses of one row keep their order', () => {
  const { board, layer } = setup();
  layer!.sync([pose({ y: 6 }), pose({ y: 2, frame: 'spike_up' }), pose({ y: 6, frame: 'spike_up' })], 20);
  const box = board.list[3] as Box;
  expect((box.list as Sprite[]).map(s => `${s.y} ${s.frame}`)).toEqual(['50 spike_up', '130 spike_flat', '130 spike_up']);
});
it('reset hides every sprite; destroy removes them', () => {
  const { layer } = setup(); layer!.sync([pose()], 20);
  layer!.reset(); expect(made[0]!.visible).toBe(false);
  layer!.destroy(); expect(made[0]!.dead).toBe(true);
});
