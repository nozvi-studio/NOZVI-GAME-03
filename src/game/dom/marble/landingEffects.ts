// MM-R4 / MM-R8 / MM-R42 what flashes around a shot: sparks at the hits, the light of the winning pocket and its coin burst.
import { toPct } from '../../flow/marbleView';
import { CANVAS_SIZE, COIN_BURST, POCKET_RECTS, SPARK } from '../../marble/marbleLayout';
import type { MotionClock } from '../clock';
import { image, place, setSrc, type MarbleCfg } from './marbleDom';

const SPARK_FRAMES = ['spark1', 'spark2', 'spark3', 'spark4'] as const;

export interface LandingEffects {
  spawnSpark(p: { x: number; y: number }, atMs: number): void;
  drawSparks(nowMs: number): void;
  hideSparks(): void;
  /** MM-R74 lights this pocket; a further landing in it keeps it lit. `onAllOut` runs when the last light goes out by itself. */
  light(slot: number, onAllOut: () => void): void;
  clearLights(): void;
  burst(slot: number): void;
  clearBursts(): void;
  dispose(): void;
}

export interface LandingEffectsOpts {
  machine: HTMLElement;
  pockets: readonly HTMLElement[];
  clock: MotionClock;
  cfg: MarbleCfg;
  reduced(): boolean;
}

// MM-R42 spark pool: pre-created images moved by transform only; the oldest is recycled.
function sparkPool(machine: HTMLElement, cfg: MarbleCfg): Pick<LandingEffects, 'spawnSpark' | 'drawSparks' | 'hideSparks'> {
  const size = SPARK.size;
  const sparks = Array.from({ length: cfg.sparkPool }, () => {
    const img = image('spark1', 'mm-layer mm-spark');
    img.dataset.qa = 'marble-spark';
    place(img, 0, 0, size, size);
    img.hidden = true;
    machine.appendChild(img);
    return { img, startMs: -Infinity };
  });
  let next = 0;
  return {
    spawnSpark: (p, atMs) => {
      const s = sparks[next];
      next = (next + 1) % sparks.length;
      if (!s) return;
      s.startMs = atMs;
      s.img.style.transform = `translate(${((p.x - size / 2) / size) * 100}%, ${((p.y - size / 2) / size) * 100}%)`;
    },
    drawSparks: nowMs => {
      for (const s of sparks) {
        const i = Math.floor((nowMs - s.startMs) / cfg.sparkFrameMs);
        const on = i >= 0 && i < SPARK.frames;
        s.img.hidden = !on;
        if (on) setSrc(s.img, SPARK_FRAMES[i]!);
      }
    },
    hideSparks: () => {
      for (const s of sparks) {
        s.startMs = -Infinity;
        s.img.hidden = true;
      }
    },
  };
}

function pocketLight(
  pockets: readonly HTMLElement[], clock: MotionClock, cfg: MarbleCfg,
): Pick<LandingEffects, 'light' | 'clearLights'> {
  const timers = new Map<number, number>();
  const clearLights = (): void => {
    for (const id of timers.values()) clock.clearTimeout(id);
    timers.clear();
    for (const pocket of pockets) pocket.classList.remove('is-lit');
  };
  return {
    light: (slot, onAllOut) => {
      const lit = timers.get(slot);
      if (lit !== undefined) clock.clearTimeout(lit);
      pockets[slot]?.classList.add('is-lit');
      timers.set(slot, clock.setTimeout(() => {
        timers.delete(slot);
        pockets[slot]?.classList.remove('is-lit');
        if (timers.size === 0) onAllOut();
      }, cfg.landingLightMs));
    },
    clearLights,
  };
}

// MM-R8 coin burst above one pocket: frames 1..3 (frame 3 only under Reduced Motion), then fade and remove.
function pocketBurst({ machine, clock, cfg, reduced }: LandingEffectsOpts, slot: number): (() => void) | null {
  const pocket = POCKET_RECTS[slot];
  if (!pocket) return null;
  let timer: number | null = null;
  const frames = reduced() ? (['coinBurst3'] as const) : (['coinBurst1', 'coinBurst2', 'coinBurst3'] as const);
  const img = image(frames[0], 'mm-layer mm-coin-burst');
  img.dataset.qa = 'marble-coin-burst';
  const { width, height } = CANVAS_SIZE;
  Object.assign(img.style, {
    left: toPct(pocket.x + pocket.w / 2, width), top: toPct(pocket.y, height), width: toPct(COIN_BURST.scale * pocket.w, width),
  });
  img.style.setProperty('--mm-burst-fade-ms', `${cfg.coinBurstFadeMs}ms`);
  machine.appendChild(img);
  const clear = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    img.remove();
  };
  let i = 0;
  const step = (): void => {
    if (i + 1 < frames.length) {
      setSrc(img, frames[++i]!);
      timer = clock.setTimeout(step, cfg.coinBurstFrameMs);
    } else {
      img.classList.add('is-fading');
      timer = clock.setTimeout(clear, cfg.coinBurstFadeMs);
    }
  };
  timer = clock.setTimeout(step, cfg.coinBurstFrameMs);
  return clear;
}

// MM-R74 one burst per pocket: a further landing in a pocket starts its burst again, the other pockets keep theirs.
function coinBursts(o: LandingEffectsOpts): Pick<LandingEffects, 'burst' | 'clearBursts'> {
  const shown = new Map<number, () => void>();
  return {
    burst: slot => {
      shown.get(slot)?.();
      const clear = pocketBurst(o, slot);
      if (clear) shown.set(slot, clear);
    },
    clearBursts: () => {
      for (const clear of shown.values()) clear();
      shown.clear();
    },
  };
}

export function createLandingEffects(o: LandingEffectsOpts): LandingEffects {
  const sparks = sparkPool(o.machine, o.cfg);
  const pocket = pocketLight(o.pockets, o.clock, o.cfg);
  const bursts = coinBursts(o);
  return {
    ...sparks,
    ...pocket,
    ...bursts,
    dispose: () => {
      pocket.clearLights();
      bursts.clearBursts();
    },
  };
}
