// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportLater } from '../../../../src/game/platform/reportLater';
import { flush } from '../../../support/fakeAssets';
import { setup } from './harness';

vi.mock('../../../../src/game/platform/reportLater', () => ({ reportLater: vi.fn() }));
vi.mock('../../../../src/game/dom/onboarding/start', () => ({ mountStart: () => { throw new Error('broken folder'); } }));

afterEach(() => { document.body.innerHTML = ''; });

describe('ONB-R26 a new player is never stuck', () => {
  it.each(['intro', 'egg'] as const)('ONB-R26 a start that throws at step %s gives Home at step play', async step => {
    const s = setup(step);
    s.bridge.open('home');
    await vi.dynamicImportSettled();
    await flush();
    expect(s.step()).toBe('play');
    expect(s.root.querySelector('.d4-home')).not.toBeNull();
    expect(s.dockShown()).toBe(true);
    expect(reportLater).toHaveBeenCalled();
  });
});
