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
  /** Lights this pocket alone; `onOut` runs when the light goes out by itself. */
  light(slot: number, onOut: () => void): void;
  clearLight(): void;
  burst(slot: number): void;
  clearBurst(): void;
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
): Pick<LandingEffects, 'light' | 'clearLight'> {
  let timer: number | null = null;
  const unlight = (): void => { for (const pocket of pockets) pocket.classList.remove('is-lit'); };
  const clearLight = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    unlight();
  };
  return {
    light: (slot, onOut) => {
      clearLight();
      pockets[slot]?.classList.add('is-lit');
      timer = clock.setTimeout(() => {
        timer = null;
        unlight();
        onOut();
      }, cfg.landingLightMs);
    },
    clearLight,
  };
}

// MM-R8 coin burst above the winning pocket: frames 1..3 (frame 3 only under Reduced Motion), then fade and remove.
function coinBurst({ machine, clock, cfg, reduced }: LandingEffectsOpts): Pick<LandingEffects, 'burst' | 'clearBurst'> {
  let timer: number | null = null;
  let shown: HTMLImageElement | null = null;
  const clearBurst = (): void => {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    shown?.remove();
    shown = null;
  };
  const burst = (slot: number): void => {
    clearBurst();
    const pocket = POCKET_RECTS[slot];
    if (!pocket) return;
    const frames = reduced() ? (['coinBurst3'] as const) : (['coinBurst1', 'coinBurst2', 'coinBurst3'] as const);
    const img = image(frames[0], 'mm-layer mm-coin-burst');
    img.dataset.qa = 'marble-coin-burst';
    const { width, height } = CANVAS_SIZE;
    Object.assign(img.style, {
      left: toPct(pocket.x + pocket.w / 2, width), top: toPct(pocket.y, height), width: toPct(COIN_BURST.scale * pocket.w, width),
    });
    img.style.setProperty('--mm-burst-fade-ms', `${cfg.coinBurstFadeMs}ms`);
    machine.appendChild(img);
    shown = img;
    let i = 0;
    const step = (): void => {
      if (i + 1 < frames.length) {
        setSrc(img, frames[++i]!);
        timer = clock.setTimeout(step, cfg.coinBurstFrameMs);
      } else {
        img.classList.add('is-fading');
        timer = clock.setTimeout(clearBurst, cfg.coinBurstFadeMs);
      }
    };
    timer = clock.setTimeout(step, cfg.coinBurstFrameMs);
  };
  return { burst, clearBurst };
}

export function createLandingEffects(o: LandingEffectsOpts): LandingEffects {
  const sparks = sparkPool(o.machine, o.cfg);
  const pocket = pocketLight(o.pockets, o.clock, o.cfg);
  const burst = coinBurst(o);
  return {
    ...sparks,
    ...pocket,
    ...burst,
    dispose: () => {
      pocket.clearLight();
      burst.clearBurst();
    },
  };
}
