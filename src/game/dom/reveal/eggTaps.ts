// MM-R62 / MM-R55 / MM-R58 / MM-R59 the egg until the BOOM: the landing beat, the idle egg, the taps and their shakes, the white-hot
// pre-BOOM.
import { eggArt, marbleAsset } from '../../marble/marbleAssets';
import type { EggFx } from './eggFx';
import type { LightFollow } from './lightFollow';
import { centreIn } from './revealLayout';
import type { RevealTimers } from './revealTimers';
import type { Point, RevealCue, RevealRun, RevealState } from './revealTypes';
import type { RevealView } from './revealView';

// MM-R55 one frame per tap (the last one repeats if eggTaps is larger)
const CRACK_FRAMES = ['crack1', 'crack2', 'crack3'] as const;
const CUES = ['eggTap1', 'eggTap2', 'eggTap3'] as const satisfies readonly RevealCue[]; // SKV-R13 one cue per tap, louder each time
const EGG_FROM_PX = 32; // MM-R62 a waiting egg, unless the screen says how wide it is
const FALLBACK_ORIGIN = { dx: '0px', dy: '42vh' }; // MM-R62 no measured geometry (a test DOM): the egg arcs up from the lower middle

export interface EggTaps {
  readonly shaking: boolean;
  /** MM-R62 the egg arcs from the pocket into its spot, then idles. */
  land(): void;
  /** The end of the landing beat (on time, or at once for a hidden tab): the egg idles; a tap made during the beat counts now. */
  finishLanding(): void;
  /** MM-R41 a resize in the middle of the arc re-measures it. */
  relayout(origin: Point | null): void;
  /** The final state is shown: no shake is running any more. */
  stop(): void;
}

export interface EggTapsDeps {
  o: RevealRun;
  view: RevealView;
  state: RevealState;
  timers: RevealTimers;
  fx: EggFx | null;
  follow: LightFollow;
  onBoom(): void;
}

function aimArc(stage: HTMLElement, from: Point, to: Point, fromWidthPx = EGG_FROM_PX): void {
  stage.style.setProperty('--mm-arc-dx', `${from.x - to.x}px`);
  stage.style.setProperty('--mm-arc-dy', `${from.y - to.y}px`);
  if (stage.offsetWidth > 0) stage.style.setProperty('--mm-arc-scale', (fromWidthPx / stage.offsetWidth).toFixed(3));
}

/** MM-R62 the waiting egg flies from above its pocket (`from`) to its spot. */
function startArc(o: RevealRun, { overlay, spot, stage }: RevealView, from: Point | null): void {
  const spotAt = centreIn(overlay, spot);
  stage.classList.add('is-arc');
  if (spotAt && from) aimArc(stage, from, spotAt, o.originWidthPx);
  else {
    stage.style.setProperty('--mm-arc-dx', FALLBACK_ORIGIN.dx);
    stage.style.setProperty('--mm-arc-dy', FALLBACK_ORIGIN.dy);
  }
  stage.style.setProperty('--mm-arc-delay', `${o.fx.landEggDelayMs}ms`);
  stage.style.setProperty('--mm-arc-ms', `${o.fx.landEggMs}ms`);
}

export function createEggTaps({ o, view, state, timers, fx, follow, onBoom }: EggTapsDeps): EggTaps {
  const { egg, eggBtn, hint, rich } = view;
  let earlyTap = false; // a tap made during the landing beat counts when the egg idles
  let taps = o.tapsDone ?? 0; // MM-R55 taps started so far (each plays one shake); MM-R76 a further egg starts near the last
  let queued = 0; // taps made during a shake, played one after another
  let shaking = false;
  // MM-R59 after the third shake the egg glows white-hot and shakes hard, then BOOM (MM-R65 Rare and Epic: longer, and a hit-stop first).
  const preBoom = (): void => {
    state.phase = 'hot';
    eggBtn.classList.add('is-hot');
    fx?.preBoom();
    timers.later(onBoom, (rich ? o.fx.rarePreBoomMs : o.fx.preBoomMs) + (rich ? o.fx.hitStopMs : 0));
  };
  // MM-R55 one tap = one shake + the next crack frame; MM-R58 plus chips, ray leak, dim step and a rising cue.
  const startShake = (): void => {
    shaking = true;
    taps += 1;
    hint.remove(); // the hint has done its job at the first tap
    eggBtn.classList.remove('is-idle');
    egg.src = marbleAsset(eggArt(o.card.colour, CRACK_FRAMES[Math.min(taps, CRACK_FRAMES.length) - 1] ?? 'crack1'));
    egg.style.setProperty('--mm-shake-ms', `${o.eggTapShakeMs}ms`);
    egg.style.setProperty('--mm-tap-i', String(Math.min(taps, o.eggTaps)));
    egg.classList.remove('is-shake');
    void egg.offsetWidth; // restart the animation for back-to-back taps
    egg.classList.add('is-shake');
    fx?.tap(taps);
    o.onCue(CUES[Math.min(taps, CUES.length) - 1] ?? 'eggTap1');
    timers.later(() => {
      shaking = false;
      if (taps >= o.eggTaps) preBoom();
      else if (queued > 0) { queued -= 1; startShake(); }
    }, o.eggTapShakeMs);
  };
  const onTap = (): void => {
    if (state.closed || state.leaving) return;
    if (state.phase === 'landing') { earlyTap = true; return; }
    if (state.phase !== 'unopened') return;
    if (!shaking) startShake();
    else if (taps + queued < o.eggTaps) queued += 1; // taps during a shake queue up to eggTaps in total
  };
  eggBtn.addEventListener('click', onTap);
  const finishLanding = (): void => {
    state.phase = 'unopened';
    eggBtn.classList.add('is-idle');
    eggBtn.style.setProperty('--mm-bob-ms', `${o.eggIdleBobMs}ms`);
    hint.classList.add('is-in');
    if (earlyTap) { earlyTap = false; onTap(); }
  };
  const land = (): void => {
    state.phase = 'landing';
    const at = o.origin?.() ?? null;
    startArc(o, view, at);
    fx?.landing(at);
    follow.start();
    timers.later(finishLanding, o.fx.landEggDelayMs + o.fx.landEggMs);
    eggBtn.focus();
  };
  return {
    get shaking() { return shaking; },
    land,
    finishLanding,
    relayout(origin) {
      const spotAt = centreIn(view.overlay, view.spot);
      if (spotAt && origin) aimArc(view.stage, origin, spotAt, o.originWidthPx);
    },
    stop() { shaking = false; },
  };
}
