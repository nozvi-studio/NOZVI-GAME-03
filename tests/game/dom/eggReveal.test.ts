// @vitest-environment happy-dom
// ECO-R17 the egg of day 7 opens on Home: the reveal needs nothing of the Marble screen.
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { eggCard, openEggReveal } from '../../../src/game/dom/reveal/eggReveal';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import type { EggResult } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { loadBalance } from '../../support/balance';
import { playerStore } from '../../support/playerStore';
import { shardEgg, skinEgg, wildEgg, type ShotGives } from '../../support/shots';
import { FakeClock } from './fakeClock';

afterEach(() => { vi.restoreAllMocks(); document.body.replaceChildren(); });
const eggIn = (gives: ShotGives): EggResult => { if (gives.pocket !== 'egg') throw new Error('no egg'); return gives.egg; };

function onHome(egg: EggResult, ownedSkins = ['snake']) {
  const balance = loadBalance(), m = balance.ui.marble, tune = balance.ui.skinReveal;
  const session = createSession({ balance, store: playerStore({ ownedSkins }), newSeed: () => 1, today: () => 20_000, now: () => 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn(), stop: vi.fn() };
  const host = document.body.appendChild(document.createElement('div'));
  host.className = 'd4-screen d4-home';
  const clock = new FakeClock(), onClose = vi.fn(), onEquipped = vi.fn();
  openEggReveal({ bridge: { session, balance, synth, t } as unknown as UiBridge, host, egg, clock, reduced: false, onEquipped, onClose });
  const q = (qa: string) => host.querySelector<HTMLElement>(`[data-qa="marble-reveal${qa}"]`);
  const openIt = (): void => {
    clock.advance(m.landEggDelayMs + m.landEggMs);
    for (let i = 0; i < m.eggTaps; i++) { q('-egg-btn')!.click(); clock.advance(m.eggTapShakeMs); }
    clock.advance(m.rarePreBoomMs + m.hitStopMs + tune.boomPauseMs);
  };
  return { host, session, synth, clock, m, tune, q, openIt, onClose, onEquipped };
}

describe('ECO-R17 the reveal on a screen that is not the machine', () => {
  it('ECO-R17 no file of the reveal imports from the Marble screen', () => {
    for (const f of readdirSync('src/game/dom/reveal')) {
      expect(readFileSync(`src/game/dom/reveal/${f}`, 'utf8'), f).not.toMatch(/from '\.\.\/(marble|screens\/marbleScreen)/);
    }
  });
  it('ECO-R17 its styles place it on any screen', () => {
    const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
    expect(css).toMatch(/^\.d4-screen > \.mm-reveal\.d4-scrim \{ position: absolute; inset: 0;/m);
    expect(css).not.toMatch(/\.(mm-screen|d4-chars) > \.mm-reveal/);
  });
  it('ECO-R23 shards count to the end with the sounds of the Results marbles, the last one at full level', () => {
    const r = onHome(eggIn(shardEgg('otter')));
    r.openIt();
    r.clock.advance(r.m.prizeHoldMs + r.m.shardFlyMs + r.m.shardStaggerMs * r.m.shardMaxPieces);
    expect(r.q('-counter-value')!.textContent).toBe('50 / 80');
    const stars = r.synth.play.mock.calls.filter(c => c[0] === 'marbleStar').map(c => c[3] as number);
    expect(r.synth.play.mock.calls.filter(c => c[0] === 'marbleFly')).toHaveLength(1);
    expect(stars).toHaveLength(10);
    expect(stars[9]).toBeCloseTo(0);
    expect(stars[0]!).toBeLessThan(stars[8]!);
    r.q('')!.click();
    r.clock.advance(r.m.closeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
    expect([r.host.children.length, r.host.className, r.clock.pending()]).toEqual([0, 'd4-screen d4-home', 0]);
  });
  it('ECO-R17 a new skin can be put on from there: saved, told to the screen, once', () => {
    const r = onHome(eggIn(skinEgg('frog')), ['snake', 'frog']);
    r.openIt();
    expect(r.synth.play).toHaveBeenCalledWith('skinGet', 'common');
    r.clock.advance(r.tune.namePauseMs + r.tune.buttonPauseMs);
    r.q('-equip')!.click(); r.q('-equip')!.click();
    expect(r.session.skinsModel().equipped).toBe('frog');
    expect(r.onEquipped.mock.calls).toEqual([['frog']]);
  });
  it('ECO-R6 the card of "?" knows how many can be kept', () => {
    expect(eggCard(eggIn(wildEgg(10, 30)), 500)).toEqual({ kind: 'wild', amount: 10, total: 30, max: 500, colour: 'rare' });
  });
});
