import { describe, expect, it } from 'vitest';
import { createSession, type Session } from '../../src/session';
import { processEvents } from '../../src/session/session';
import { defaultSave, loadLog, memoryStore, save, SAVE_KEY, type KeyValueStore, type SaveDataV2 } from '../../src/meta';
import { loadBalance } from '../support/balance';

const TODAY = 20817;
function setup(patch: Partial<SaveDataV2> = {}) {
  const store = memoryStore(), clock = { day: TODAY }, writes: string[] = [];
  save(store, { ...defaultSave(), ...patch });
  const counting: KeyValueStore = { get: key => store.get(key), set: (key, value) => {
    if (key === SAVE_KEY) writes.push(value);
    store.set(key, value);
  } };
  const open = (): Session =>
    createSession({ balance: loadBalance(), store: counting, newSeed: () => 7, now: () => 1000, today: () => clock.day });
  const s = open();
  const die = (): void => {
    s.startRun(1);
    writes.length = 0;
    processEvents(s, [{ type: 'died', cause: 'wall', x: 0, y: 0 }]);
  };
  return { s, open, store, clock, writes, die };
}
const COMMONS = loadBalance().skins.list.filter(k => k.tier === 'common').map(k => k.id);

describe('ECO-R14 the daily gift in a session', () => {
  it('ECO-R14 the first paying run of the day brings it in the one write of the run, the second does not', () => {
    const { s, store, writes, die } = setup({ giftStep: 1, giftDay: TODAY - 1 });
    die();
    expect(writes).toHaveLength(1);
    const gift = { day: 2, of: 7, kind: 'coins', marbles: 10, coins: 0 };
    expect(s.summary()).toMatchObject({ gift, giftEggs: 0, marblesEarned: 0, marblesTotal: 10 });
    expect(JSON.parse(writes[0]!).data).toMatchObject({ marbles: 10, giftStep: 2, giftDay: TODAY });
    expect(loadLog(store).entries.at(-1)).toMatchObject({ type: 'run_end', marbles: 0, gift });
    die();
    expect(s.summary()).toMatchObject({ gift: null, marblesTotal: 10 });
    expect(loadLog(store).entries.at(-1)).not.toHaveProperty('gift');
  });
  it('ECO-R14 a run that was quit brings no gift and leaves it for the next one', () => {
    const { s, die } = setup();
    s.startRun(1);
    s.quit();
    expect(s.summary()).toMatchObject({ gift: null, giftEggs: 0 });
    expect(s.giftModel()).toMatchObject({ step: 0, today: 'open' });
    die();
    expect(s.save()).toMatchObject({ coins: 50, giftStep: 1 });
  });
  it('ECO-R17 the egg of day 7 waits, also after a restart', () => {
    const { s, open, die } = setup({ giftStep: 6, giftDay: TODAY - 3 });
    die();
    expect(s.summary()).toMatchObject({ gift: { day: 7, of: 7, kind: 'egg' }, giftEggs: 1 });
    expect(open().giftModel()).toMatchObject({ step: 0, today: 'done', eggs: 1, eggColour: 'common' });
  });
  it('ECO-R16 a waiting egg shows purple once every Common is owned', () => {
    expect(setup({ giftEggs: 1, ownedSkins: COMMONS }).s.giftModel().eggColour).toBe('rare');
  });
  it('ECO-R18 with the switch off the marbles are paid and the progress stays', () => {
    const { s, die } = setup({ giftStep: 3 });
    s.updateSettings({ dailyGift: false });
    die();
    expect(s.summary()!.gift).toBeNull();
    expect(s.giftModel()).toMatchObject({ on: false, step: 3, today: 'open' });
  });
  it('ECO-R14 ECO-R15 the model tells what the card shows, and follows the date', () => {
    const { s, clock, die } = setup();
    die();
    expect(s.giftModel()).toEqual({ on: true, step: 1, of: 7, today: 'done', eggs: 0, eggColour: 'common', steps: [
      { coins: 50, marbles: 0 }, { coins: 0, marbles: 10 }, { coins: 100, marbles: 0 },
      { coins: 0, marbles: 15 }, { coins: 150, marbles: 0 }, { coins: 0, marbles: 20 }] });
    clock.day += 5;
    expect(s.giftModel()).toMatchObject({ step: 1, today: 'open' });
  });
  it('ECO-R20 the model does not wait a year for a clock that had been set forward', () => {
    const { s, clock } = setup({ giftDay: TODAY + 365 });
    expect(s.giftModel().today).toBe('done');
    s.refreshDays();
    clock.day++;
    expect(s.giftModel().today).toBe('open');
  });
});
