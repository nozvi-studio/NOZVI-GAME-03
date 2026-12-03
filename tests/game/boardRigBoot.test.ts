import Phaser from 'phaser';
import { expect, it, vi } from 'vitest';
import { BootScene } from '../../src/game/scenes/BootScene';
import { GameScene } from '../../src/game/scenes/GameScene';
import { sceneHarness } from '../support/scene';

vi.mock('phaser', () => ({ default: { WEBGL: 2, Scene: class {} } }));
vi.mock('../../src/game/ui/background', () => ({ screenBackground: vi.fn() }));

it.each([
  { name: 'Boot', scene: BootScene },
  { name: 'Game', scene: GameScene },
])('RIG-BOARD-R10 $name preload queues mango, golden and orb rigs on WebGL', ({ scene: Scene }) => {
  const scene = new Scene();
  const { scene: harness } = sceneHarness();
  const rigby = vi.fn<(key: string, skeleton: string, atlas: string) => void>();
  Object.assign(scene, harness, {
    load: { on: vi.fn(), off: vi.fn(), image: vi.fn(), svg: vi.fn(), rigby },
    cache: { custom: { rigby2d: { get: () => undefined } } },
    textures: { exists: () => false, createCanvas: harness.textures.createCanvas },
    cameras: { main: { setBackgroundColor: vi.fn() } },
    game: { renderer: { type: Phaser.WEBGL } },
  });

  scene.preload();

  expect(rigby.mock.calls.filter(([key]) => ![
    'rig/snake', 'rig/ginger', 'rig/tuxedo', 'rig/pup', 'rig/capy', 'rig/rock', 'rig/fence',
  ].includes(key))).toEqual([
    ['rig/mango', 'rigs/mango/mango.json', 'rigs/mango/mango.atlas'],
    ['rig/golden', 'rigs/golden/golden.json', 'rigs/golden/golden.atlas'],
    ['rig/orb', 'rigs/orb/orb.json', 'rigs/orb/orb.atlas'],
  ]);
});
