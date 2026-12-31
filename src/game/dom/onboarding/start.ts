// ONB-R3 ONB-R5 ONB-R6 the start of a new player: the intro, then the egg. Loaded only for one (ONB-R26). No Phaser.
import { reportLater } from '../../platform/reportLater';
import { bootUncovered } from '../bootCover';
import type { MotionClock } from '../clock';
import type { RevealHandle } from '../reveal/skinReveal';
import type { UiBridge } from '../uiBridge';
import { openFirstEgg } from './firstEgg';
import { createIntroStage, type IntroStage } from './introStage';

export interface StartOpts {
  screen: HTMLElement;
  bridge: UiBridge;
  clock: MotionClock;
  /** Both parts are over, or one of them broke. */
  onDone(): void;
}

/** Returns its dispose. */
export function mountStart({ screen, bridge, clock, onDone }: StartOpts): () => void {
  const { session, synth, t } = bridge;
  const atEgg = session.onboarding().step === 'egg'; // ONB-R3 the app was closed at the egg
  let stage: IntroStage | null = null;
  let egg: RevealHandle | null = null;
  const guard = (part: () => void): void => {
    try {
      part();
    } catch (error) { // ONB-R26 never stuck
      reportLater(error);
      onDone();
    }
  };
  const showEgg = (): void => {
    egg = openFirstEgg({
      screen, bridge, clock,
      onClose: () => guard(() => {
        egg = null;
        session.advanceOnboarding();
        onDone();
      }),
    });
    stage?.leave();
  };
  stage = createIntroStage({
    host: screen, synth, still: atEgg, uncovered: bootUncovered(),
    sound: () => synth.openFreely?.() ?? Promise.resolve('none'), startLabel: t('marble.reveal.continue'),
    onDone: () => guard(() => {
      session.advanceOnboarding(); // ONB-R3 saved before the egg shows
      showEgg();
    }),
  });
  if (atEgg) showEgg();
  return () => {
    egg?.dispose();
    egg = null;
    stage?.dispose();
  };
}
