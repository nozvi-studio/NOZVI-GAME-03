// NAV-R15 pure bottom-dock model: which screens show the dock, the active tab, the centre coin, the Shop and Skill locks, the badge and the dots. No DOM, no Phaser.
export type NavScreen = 'home' | 'characters' | 'loadout' | 'results' | 'settings' | 'marble';
export type NavTab = 'shop' | 'skin' | 'skill' | 'settings';
export type LoadoutMode = 'tab' | 'fromResults';

export interface NavInput {
  /** null: no menu screen is mounted (run, Pause, countdown, Game Over card, in-run Settings overlay). */
  screen: NavScreen | null;
  loadoutMode: LoadoutMode;
  /** The Marble machine is shooting or revealing (PUSH until the reveal is dismissed), Characters shows a skin reveal, or Home its gift. */
  marbleBusy: boolean;
  marbleUnlocked: boolean;
  marbles: number;
  coins: number;
  skinAffordable: boolean;
  /** ONB-R4 the first run is still to play. */
  firstRunOpen: boolean;
  /** ONB-R20 Skill was not opened since a skip. */
  skillNew: boolean;
  /** ONB-R17 the guide leads to Skill; Shop comes after it. */
  guideAtSkill: boolean;
}

export interface NavState {
  /** The dock layer and pills are shown. */
  visible: boolean;
  /** NAV-R10 a dock screen is mounted (layout reserves apply), even while the layer is hidden (Marble shot / sheets): no re-layout at PUSH. */
  dockScreen: boolean;
  activeTab: NavTab | null;
  centre: 'play' | 'home';
  shopLocked: boolean;
  shopBadge: string | null;
  skinDot: boolean;
  skillLocked: boolean;
  skillDot: boolean;
  coins: number;
  marbles: number;
}

export const NAV_HIDDEN: NavState = {
  visible: false, dockScreen: false, activeTab: null, centre: 'home', shopLocked: false, shopBadge: null, skinDot: false, skillLocked: false, skillDot: false, coins: 0, marbles: 0,
};

const TAB_OF: Partial<Record<NavScreen, NavTab>> = { marble: 'shop', characters: 'skin', loadout: 'skill', settings: 'settings' };

// NAV-R5 the Shop badge is the marble count: hidden at 0, "99+" above 99 (the rule Home's star button used, MEC-009-R6).
/** NAV-R5 the badge shows this many marbles at most, then "N+". */
export const MARBLE_BADGE_MAX = 99;
export function marbleBadge(n: number): string | null {
  if (n <= 0) return null;
  return n > MARBLE_BADGE_MAX ? `${MARBLE_BADGE_MAX}+` : String(n);
}

// NAV-R10 NAV-R15 the dock state for one screen: the visibility matrix of the spec in one place.
export function navState(i: NavInput): NavState {
  const screen = i.screen;
  if (screen === null || screen === 'results') return NAV_HIDDEN;
  if (screen === 'loadout' && i.loadoutMode === 'fromResults') return NAV_HIDDEN;
  // META3-R41 a skin reveal on Characters hides the dock too, and so do the gift card and its eggs on Home (ECO-R31)
  if ((screen === 'marble' || screen === 'characters' || screen === 'home') && i.marbleBusy) return { ...NAV_HIDDEN, dockScreen: true };
  const shopLocked = !i.marbleUnlocked || i.firstRunOpen || i.guideAtSkill; // NAV-R6, ONB-R8, ONB-R17
  return {
    visible: true,
    dockScreen: true,
    activeTab: TAB_OF[screen] ?? null,
    centre: screen === 'home' ? 'play' : 'home', // NAV-R2
    shopLocked,
    shopBadge: shopLocked ? null : marbleBadge(i.marbles),
    skinDot: i.skinAffordable, // NAV-R7 same rule as the old Home dot (canAffordUnowned), evaluated by the caller
    skillLocked: i.firstRunOpen, // ONB-R8 ONB-R20
    skillDot: i.skillNew && !i.firstRunOpen, // ONB-R20
    coins: i.coins,
    marbles: i.marbles,
  };
}
