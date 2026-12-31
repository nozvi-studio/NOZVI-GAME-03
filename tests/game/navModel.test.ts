import { describe, expect, it } from 'vitest';
import { marbleBadge, NAV_HIDDEN, navState, type NavInput } from '../../src/game/flow/navModel';

const base: NavInput = {
  screen: 'home', loadoutMode: 'tab', marbleBusy: false, marbleUnlocked: true,
  marbles: 0, coins: 0, skinAffordable: false, firstRunOpen: false, skillNew: false, guideAtSkill: false,
};
const at = (o: Partial<NavInput>): NavInput => ({ ...base, ...o });

describe('NAV-R2 NAV-R10 NAV-R11 visibility matrix', () => {
  it.each([
    ['home', {}, true, null, 'play'],
    ['home with the gift card or its egg (ECO-R31)', { marbleBusy: true }, false, null, 'home'],
    ['marble idle', { screen: 'marble' }, true, 'shop', 'home'],
    ['marble shooting or revealing', { screen: 'marble', marbleBusy: true }, false, null, 'home'],
    ['characters', { screen: 'characters' }, true, 'skin', 'home'],
    ['characters skin reveal (META3-R41)', { screen: 'characters', marbleBusy: true }, false, null, 'home'],
    ['loadout tab mode', { screen: 'loadout', loadoutMode: 'tab' }, true, 'skill', 'home'],
    ['loadout from Results', { screen: 'loadout', loadoutMode: 'fromResults' }, false, null, 'home'],
    ['settings full screen', { screen: 'settings' }, true, 'settings', 'home'],
    ['results', { screen: 'results' }, false, null, 'home'],
    ['no screen (run, Pause, countdown, Game Over, in-run Settings)', { screen: null }, false, null, 'home'],
  ] as const)('NAV-R10 %s', (_name, over, visible, tab, centre) => {
    const s = navState(at(over as Partial<NavInput>));
    expect([s.visible, s.activeTab, s.centre]).toEqual([visible, tab, centre]);
  });

  it('NAV-R10 a Marble shot hides the dock layer but keeps the dock-screen layout (no re-layout at PUSH)', () => {
    expect(navState(at({ screen: 'marble', marbleBusy: true }))).toMatchObject({ visible: false, dockScreen: true });
    expect(navState(at({ screen: 'marble' }))).toMatchObject({ visible: true, dockScreen: true });
    expect(navState(at({ screen: 'results' })).dockScreen).toBe(false);
    expect(navState(at({ screen: null })).dockScreen).toBe(false);
  });

  it('NAV-R10 a hidden dock is exactly NAV_HIDDEN (no stale badge, dot or lock)', () => {
    expect(navState(at({ screen: 'results', marbles: 9, skinAffordable: true }))).toBe(NAV_HIDDEN);
    expect(NAV_HIDDEN.visible).toBe(false);
  });
});

describe('NAV-R5 NAV-R6 Shop badge and lock', () => {
  it.each([[0, null], [1, '1'], [46, '46'], [99, '99'], [100, '99+'], [4000, '99+']] as const)(
    'NAV-R5 marbleBadge(%i) is %s', (n, text) => { expect(marbleBadge(n)).toBe(text); });

  it('NAV-R5 the badge follows the marble count on an unlocked Shop', () => {
    expect(navState(at({ marbles: 46 })).shopBadge).toBe('46');
    expect(navState(at({ marbles: 0 })).shopBadge).toBeNull();
  });

  it('NAV-R6 Shop is locked before the first run ends and has no badge', () => {
    const s = navState(at({ marbleUnlocked: false, marbles: 3 }));
    expect([s.shopLocked, s.shopBadge]).toEqual([true, null]);
  });


  it('NAV-R6 an unlocked save is never locked', () => {
    expect(navState(at({ marbleUnlocked: true })).shopLocked).toBe(false);
  });
});

describe('ONB-R8 ONB-R20 before the first run is over', () => {
  it('ONB-R8 Shop and Skill are locked, whatever the save says about the machine', () => {
    for (const marbleUnlocked of [false, true]) {
      expect(navState(at({ firstRunOpen: true, marbleUnlocked, marbles: 3 }))).toMatchObject({ shopLocked: true, shopBadge: null, skillLocked: true });
    }
    expect(navState(at({}))).toMatchObject({ shopLocked: false, skillLocked: false });
  });
  it('ONB-R17 while the guide leads to Skill, Shop is still locked and Skill is open', () => {
    expect(navState(at({ guideAtSkill: true, marbles: 10 }))).toMatchObject({ shopLocked: true, shopBadge: null, skillLocked: false });
  });
  it('ONB-R20 the dot on Skill shows while Skill is new, never beside its lock', () => {
    expect(navState(at({ skillNew: true })).skillDot).toBe(true);
    expect(navState(at({ skillNew: false })).skillDot).toBe(false);
    expect(navState(at({ skillNew: true, firstRunOpen: true })).skillDot).toBe(false);
  });
});

describe('NAV-R7 NAV-R3 skin dot and pills', () => {
  it('NAV-R7 the Skin dot follows the affordable-skin flag on every visible screen', () => {
    for (const screen of ['home', 'marble', 'characters', 'loadout', 'settings'] as const) {
      expect(navState(at({ screen, skinAffordable: true })).skinDot).toBe(true);
      expect(navState(at({ screen, skinAffordable: false })).skinDot).toBe(false);
    }
  });

  it('NAV-R3 the pill row carries the coin and marble counts', () => {
    const s = navState(at({ coins: 1250, marbles: 46 }));
    expect([s.coins, s.marbles]).toEqual([1250, 46]);
  });
});
