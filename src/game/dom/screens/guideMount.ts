// ONB-R16 ONB-R26 the guide of a new player over Home, Skill and the machine. This small part is always there; the guide itself is
// loaded only while a step of it is open. No Phaser.
import type { OnboardingStep } from '../../../meta';
import { reportLater } from '../../platform/reportLater';
import { systemClock } from '../clock';
import type { ScreenCtx } from '../uiBridge';

export type GuidePlace = 'home' | 'loadout' | 'marble';

export interface GuideHandle {
  /** A step of the guide is open on this screen. */
  readonly on: boolean;
  /** ONB-R17 Slow-mo was equipped. */
  equipped(): void;
  /** ONB-R18 the marble is on its way. */
  shot(): void;
  /** ONB-R18 the marble has landed, and its egg is opened. */
  landed(): void;
  /** Safe to call twice. */
  dispose(): void;
}

const NONE: GuideHandle = { on: false, equipped() {}, shot() {}, landed() {}, dispose() {} };
const STEPS: Record<GuidePlace, readonly OnboardingStep[]> = { home: ['play', 'skill', 'shop'], loadout: ['skill'], marble: ['shop'] };

export function mountGuide(place: GuidePlace, root: HTMLElement, { bridge, clock = systemClock }: ScreenCtx): GuideHandle {
  const { session } = bridge, step = session.onboarding().step, page = root.parentElement;
  if (!page || !STEPS[place].includes(step)) return NONE;
  if (place === 'marble' && session.marbleModel().marbles < (bridge.balance?.marbleMachine.shotCost ?? 0)) {
    session.advanceOnboarding(); // nothing to shoot: the guide must not hold the player
    return NONE;
  }
  const lock = place === 'home' && (step === 'skill' || step === 'shop') ? step : null;
  if (lock) bridge.holdNavLock?.(lock, true); // before the dock is drawn; the guide opens it
  let guide: GuideHandle | null = null;
  let gone = false;
  void import('../onboarding/guide')
    .then(({ startGuide }) => { if (!gone) guide = startGuide({ place, root: page, bridge, clock }); })
    .catch((error: unknown) => { // ONB-R26 the game goes on without a guide
      reportLater(error);
      if (gone) return;
      session.skipOnboarding();
      if (lock) bridge.holdNavLock?.(lock, false);
      bridge.refresh?.();
    });
  return {
    get on() { return !gone; },
    equipped: () => guide?.equipped(),
    shot: () => guide?.shot(),
    landed: () => {
      if (gone) return;
      gone = true;
      if (guide) guide.landed();
      else session.advanceOnboarding();
    },
    dispose() {
      if (!gone && lock) bridge.holdNavLock?.(lock, false);
      gone = true;
      guide?.dispose();
    },
  };
}
