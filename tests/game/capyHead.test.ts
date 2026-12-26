// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import { CapyHead } from '../../src/game/art/capyHead';
import { createSim } from '../../src/core';
import { loadBalance } from '../support/balance';
import { DrawObject } from '../support/scene';

function setup(loaded: Set<string>) {
  const image = new DrawObject();
  const textures: string[] = [];
  Object.assign(image, { setTexture(k: string) { textures.push(k); return image; }, setAngle() { return image; } });
  const scene = { add: { image: () => image }, textures: { exists: (k: string) => loaded.has(k) } };
  const board = { addAt: () => undefined, getIndex: () => 0 };
  const balance = loadBalance();
  const head = new CapyHead(scene as never, board as never, {} as never, balance.ui.capy, 40, true, 0);
  return { head, image, textures, snapshot: createSim(balance, 1).snapshot() };
}

describe('ASSET-R8 the static head of a run that started before its pictures', () => {
  it('ASSET-R8 shows nothing instead of the missing-texture box, then the head once it has arrived', () => {
    const loaded = new Set<string>();
    const { head, image, textures, snapshot } = setup(loaded);
    expect(image.visible).toBe(false);
    head.update(snapshot, 16, 40);
    expect(textures).toEqual([]);
    loaded.add('snake/head/idle/board');
    head.update(snapshot, 32, 40);
    expect(textures).toEqual(['snake/head/idle/board']);
    expect(image.visible).toBe(true);
  });
  it('ANIM-SNAKE-R7 stays hidden while the live rig is shown', () => {
    const { head, image, snapshot } = setup(new Set(['snake/head/idle/board']));
    head.setVisible(false);
    head.update(snapshot, 16, 40);
    expect(image.visible).toBe(false);
  });
});
