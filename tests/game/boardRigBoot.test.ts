import Phaser from 'phaser';
import { expect, it, vi } from 'vitest';
import { BootScene } from '../../src/game/scenes/BootScene';
import { GameScene } from '../../src/game/scenes/GameScene';
import { sceneHarness } from '../support/scene';

vi.mock('phaser', () => ({ default: { WEBGL: 2, Scene: class {} } }));
vi.mock('../../src/game/ui/background', () => ({ screenBackground: vi.fn() }));

it.each([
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

const BOOT_SKIP = ['rig/snake', 'rig/ginger', 'rig/tuxedo', 'rig/pup', 'rig/capy', 'rig/rock', 'rig/fence'];
function bootWith(cached: (key: string) => unknown) {
  const scene = new BootScene();
  const { scene: harness } = sceneHarness();
  const rigby = vi.fn<(key: string, skeleton: string, atlas: string) => void>();
  const image = vi.fn<(key: string, url: string) => void>();
  Object.assign(scene, harness, {
    load: { on: vi.fn(), off: vi.fn(), image, svg: vi.fn(), rigby },
    cache: { custom: { rigby2d: { get: cached } } },
    textures: { exists: () => false, createCanvas: harness.textures.createCanvas },
    cameras: { main: { setBackgroundColor: vi.fn() } },
    game: { renderer: { type: Phaser.WEBGL } },
  });
  return { scene, rigby, image };
}

it('LOAD-R1 Boot stage 1 queues only the mango rig and the loading images', () => {
  const { scene, rigby, image } = bootWith(() => undefined);
  scene.preload();
  expect(rigby.mock.calls.filter(([key]) => !BOOT_SKIP.includes(key))).toEqual([
    ['rig/mango', 'rigs/mango/mango.json', 'rigs/mango/mango.atlas'],
  ]);
  expect(image.mock.calls.map(([key]) => key)).toEqual(expect.arrayContaining(['loading-bg', 'loading-logo', 'loading-mango']));
});

it('RIG-BOARD-R10 Boot stage 2 queues golden and orb once mango came with stage 1', () => {
  const { scene, rigby } = bootWith(key => (key === 'rig/mango' ? {} : undefined));
  scene.queueGameAssets();
  expect(rigby.mock.calls.filter(([key]) => !BOOT_SKIP.includes(key))).toEqual([
    ['rig/golden', 'rigs/golden/golden.json', 'rigs/golden/golden.atlas'],
    ['rig/orb', 'rigs/orb/orb.json', 'rigs/orb/orb.atlas'],
  ]);
});
