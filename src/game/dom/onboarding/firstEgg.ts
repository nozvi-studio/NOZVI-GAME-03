// ONB-R6 the green egg with the snake, in the reveal of the marble machine. The snake is owned and worn: nothing is written by it.
// It looks as in the mockup: the egg stays where the intro left it, as large as it was, and the marsh stays behind it (onboarding.css).
import type { EggResult } from '../../../meta';
import type { MotionClock } from '../clock';
import { openEggReveal } from '../reveal/eggReveal';
import { watchResize } from '../reveal/resizeWatch';
import { centreIn } from '../reveal/revealLayout';
import type { Point, RevealHandle } from '../reveal/skinReveal';
import type { UiBridge } from '../uiBridge';
import { coverFit } from './introStage';
import { INTRO_EGG, INTRO_SIZE } from './introTime';

const FIRST_EGG: EggResult = { rolled: 'common', colour: 'common', prize: { kind: 'skin', skinId: 'snake' } };
/** The egg of egg-common-whole.webp: this part of the picture's height, and the picture's width to its height. */
const EGG_OF_PICTURE = 0.769;
const PICTURE_ASPECT = 0.8;

export interface FirstEggOpts {
  screen: HTMLElement;
  bridge: UiBridge;
  clock: MotionClock;
  onClose(): void;
}

/** Where the intro left the egg on this screen: the middle and the width of its picture. */
function introEgg(screen: HTMLElement): Point & { width: number } {
  const { scale, x, y } = coverFit(screen.offsetWidth || INTRO_SIZE.w, screen.offsetHeight || INTRO_SIZE.h);
  return {
    x: x + INTRO_EGG.x * scale, y: y + (INTRO_EGG.y - INTRO_EGG.h / 2) * scale,
    width: (INTRO_EGG.h / EGG_OF_PICTURE) * PICTURE_ASPECT * scale,
  };
}

/** The place of the reveal moves onto the egg of the intro; the snake then comes out of its middle. */
function place(screen: HTMLElement): void {
  const egg = introEgg(screen);
  screen.style.setProperty('--first-egg-w', `${egg.width}px`);
  screen.style.setProperty('--first-egg-dy', '0px');
  const overlay = screen.querySelector<HTMLElement>('.mm-reveal'), spot = overlay?.querySelector<HTMLElement>('.mm-reveal-spot');
  const at = overlay && spot ? centreIn(overlay, spot) : null;
  if (at) screen.style.setProperty('--first-egg-dy', `${egg.y - at.y}px`);
}

export function openFirstEgg({ screen, bridge, clock, onClose }: FirstEggOpts): RevealHandle {
  let gone = false;
  const reveal = openEggReveal({
    bridge, host: screen, egg: FIRST_EGG, clock, caption: bridge.t('onboarding.friend'),
    origin: () => introEgg(screen), originWidthPx: introEgg(screen).width,
    onClose: () => {
      stop();
      onClose();
    },
  });
  place(screen);
  const watch = watchResize(screen, () => gone, () => place(screen)); // after the reveal's own, which places its parts first
  function stop(): void {
    gone = true;
    watch.stop();
  }
  return {
    snapOpen: () => reveal.snapOpen(),
    dispose() {
      stop();
      reveal.dispose();
    },
  };
}
