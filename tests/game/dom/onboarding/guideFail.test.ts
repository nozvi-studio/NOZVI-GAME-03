// @vitest-environment happy-dom
// ONB-R26 a guide that breaks while it starts leaves nothing behind that could hold the player.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flush } from '../../../support/fakeAssets';
import { reportLater } from '../../../../src/game/platform/reportLater';
import { setup } from './harness';

vi.mock('../../../../src/game/platform/reportLater', () => ({ reportLater: vi.fn() }));
vi.mock('../../../../src/game/dom/onboarding/guideLight', () => ({
  createGuideLight: () => ({ start() { throw new Error('no light'); }, stop() {}, target: () => null }),
}));

afterEach(() => { document.body.innerHTML = ''; });

describe('ONB-R26 a guide that cannot start', () => {
  it.each([['play', 'free'], ['skill', 'dot'], ['shop', 'done']] as const)('ONB-R26 at step %s it is skipped and every button works', async (step, then) => {
    const s = setup(step);
    s.bridge.open('home');
    await vi.dynamicImportSettled();
    await flush();
    expect([s.step(), s.q('guide')]).toEqual([then, null]);
    expect(reportLater).toHaveBeenCalled();
    const heard = vi.fn();
    s.q('nav-settings')!.addEventListener('click', heard);
    s.q('nav-settings')!.click();
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
