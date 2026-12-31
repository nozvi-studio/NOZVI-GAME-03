// ONB-R16..R20 the steps of the guide on Home, Skill and the machine: which light stands where, and what leads on. No Phaser.
import type { MotionClock } from '../clock';
import type { GuideHandle, GuidePlace } from '../screens/guideMount';
import type { UiBridge } from '../uiBridge';
import { createDoubleTapPages } from './doubleTapPages';
import { createGuideLayer } from './guideLayer';
import type { LightSpec } from './guideTypes';

export interface GuideOpts {
  place: GuidePlace;
  root: HTMLElement;
  bridge: UiBridge;
  clock: MotionClock;
}

/** The mockup's times in ms and sizes in px (docs/design/mockups/d4/onboarding). */
const TAB = { shape: 'round', size: 74 } as const;
const PLAY = { shape: 'round', size: 82, delayMs: 600, narrowMs: 800 } as const;
const EQUIP = { shape: 'pill', size: 7, delayMs: 350, narrowMs: 500 } as const;
const PUSH = { shape: 'pill', size: 13, delayMs: 350, narrowMs: 500 } as const;
/** The lock springs open first, then the light goes to its tab. */
const LOCK = { opensMs: 350, delayMs: 550, narrowMs: 500 } as const;
const PAGES_DELAY_MS = 350;
const MARBLE_URL = '/ui/currency/marble.webp';
/** All that reacts while the marble runs: the egg it may win. */
const EGG = '.mm-reveal';

export function startGuide({ place, root, bridge, clock }: GuideOpts): GuideHandle {
  const { session, synth, t, balance } = bridge;
  const step = (): string => session.onboarding().step;
  const gift = { n: balance?.economy.welcomeMarbles ?? 0 };
  const timers = new Set<number>();
  const later = (run: () => void, ms: number): void => {
    const id = clock.setTimeout(() => {
      timers.delete(id);
      run();
    }, ms);
    timers.add(id);
  };
  const find = (qa: string) => (): HTMLElement | null => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const layer = createGuideLayer({
    root, clock, t, synth,
    skipNote: step() === 'play' ? t('guide.skipPlay') : t('guide.skipGifts', gift),
    onSkip: () => {
      session.skipOnboarding();
      if (place === 'loadout' && step() === 'dot') session.advanceOnboarding(); // ONB-R20 Skill has been opened
      dispose();
      bridge.refresh?.(); // locks, dots and the daily gift as they are now
    },
  });
  function dispose(): void {
    for (const id of timers) clock.clearTimeout(id);
    timers.clear();
    layer.dispose();
  }

  /** ONB-R17 R18 the lock of a tab opens before the eyes of the player. */
  const openTab = (slot: 'shop' | 'skill', words: Pick<LightSpec, 'text' | 'picture'>): void => {
    later(() => {
      synth.play('unlock');
      bridge.holdNavLock?.(slot, false);
    }, LOCK.opensMs);
    layer.light({ ...TAB, ...words, target: find(`nav-${slot}`), delayMs: LOCK.delayMs, narrowMs: LOCK.narrowMs });
  };
  /** ONB-R17 how it is used; then the light goes to the house. */
  const explain = (): void => later(() => {
    const pages = createDoubleTapPages({
      t, synth,
      onDone: () => {
        session.advanceOnboarding();
        layer.light({ ...TAB, target: find('nav-centre'), text: t('guide.home'), delayMs: 0, narrowMs: LOCK.narrowMs });
      },
    });
    layer.show(pages.el);
    pages.focus();
  }, PAGES_DELAY_MS);

  const start: Record<GuidePlace, () => void> = {
    home: () => {
      if (step() === 'play') layer.light({ ...PLAY, target: find('nav-centre'), text: t('guide.play') });
      else if (step() === 'skill') openTab('skill', { text: t('guide.skill') });
      else openTab('shop', { text: t('guide.shop', gift), picture: MARBLE_URL });
    },
    loadout: () => {
      layer.wait(EGG); // nothing reacts until the first light
      if (session.loadoutModel().selection.includes('slowmo')) explain(); // ONB-R3 the app was closed after EQUIP
      else layer.light({ ...EQUIP, target: find('loadout-equip-slowmo'), text: t('guide.equip') });
    },
    marble: () => layer.light({ ...PUSH, target: find('marble-push'), text: t('guide.push') }),
  };
  try {
    start[place]();
  } catch (error) { // ONB-R26 the layer would go on refusing every tap
    dispose();
    throw error;
  }

  return {
    on: true,
    equipped: () => {
      layer.wait(EGG);
      explain();
    },
    shot: () => layer.wait(EGG),
    landed: () => {
      dispose();
      session.advanceOnboarding();
      bridge.refreshNav?.();
    },
    dispose,
  };
}
