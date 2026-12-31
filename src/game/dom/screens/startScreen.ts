// ONB-R7 what stands in place of Home for a new player: only the marsh, then the intro and the egg from their own folder. No Phaser.
import { getAudioEngine } from '../../audio/engine';
import { reportLater } from '../../platform/reportLater';
import { systemClock } from '../clock';
import { mountMysticBackdrop } from '../mysticBackdrop';
import { DOCK_PAINT_MARK } from '../navDock';
import type { ScreenRender } from '../uiBridge';
import { el } from './screenParts';

const MARSH_URL = '/bg/aqua-marsh.webp';

/** ONB-R1 the steps this screen stands for. */
export const isStartStep = (step: string): boolean => step === 'intro' || step === 'egg';

export const startScreen: ScreenRender = (root, { bridge, clock = systemClock }) => {
  const { session } = bridge;
  const screen = el('div', 'd4-screen d4-start');
  // Boot waits for this mark to see that the page was painted: the dock that carries it elsewhere is hidden here.
  screen.appendChild(el('img', 'd4-start-bg', { src: MARSH_URL, alt: '', elementtiming: DOCK_PAINT_MARK, draggable: 'false' }));
  const disposeBackdrop = mountMysticBackdrop(screen);
  root.appendChild(screen);
  bridge.metaHero?.setSlot(null); // the snake is not given away
  bridge.metaLogo?.setSlot(null);
  bridge.setNavBusy?.(true);

  let gone = false;
  let disposeStart: (() => void) | null = null;
  /** ONB-R26 on to Home, whatever happened: a new player must never be stuck. */
  const finish = (): void => {
    if (gone) return;
    while (isStartStep(session.onboarding().step)) session.advanceOnboarding();
    getAudioEngine().setScreen('menu'); // no music under intro and egg (owner 2026-12-31)
    bridge.refresh?.();
  };
  void import('../onboarding/start') // ONB-R26 only a new player downloads it
    .then(({ mountStart }) => { if (!gone) disposeStart = mountStart({ screen, bridge, clock, onDone: finish }); })
    .catch((error: unknown) => {
      reportLater(error);
      finish();
    });

  return () => {
    gone = true;
    disposeStart?.();
    disposeBackdrop();
    screen.remove();
  };
};
