// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createMenuArt } from '../../../src/game/assets/menuArt';

const flush = (): Promise<void> => new Promise(r => setTimeout(r, 0));
function setup() {
  const log: string[] = [], land = new Map<string, () => void>();
  const step = (id: string) => (): Promise<void> => { log.push(id); return new Promise(done => { land.set(id, done); }); };
  return { menu: createMenuArt({ run: step('run'), reveal: step('reveal'), marble: step('marble') }), log, land: async (id: string) => { land.get(id)!(); await flush(); } };
}

describe('ASSET-R11 art behind the menus', () => {
  it('ASSET-R11 the reveal waits for the run files, and nobody gets the machine unasked', async () => {
    const s = setup();
    void s.menu.background();
    expect(s.log).toEqual(['run']);
    await s.land('run'); await s.land('reveal');
    expect(s.log).toEqual(['run', 'reveal']);
  });
  it('ASSET-R11 the machine comes last', async () => {
    const s = setup();
    void s.menu.warmMarble();
    await s.land('run');
    expect(s.log).toEqual(['run', 'reveal']);
    await s.land('reveal');
    expect(s.log).toEqual(['run', 'reveal', 'marble']);
  });
});
