// META3-R48 the live rig behind the DOM: the stage slot is taken over, the rig performs where the portrait is, and the slot is handed back.
import { revealLayers } from './revealBackdrop';
import { PORTRAIT_INSET, PORTRAIT_SIZE, portraitBounds, type Frac } from './revealFit';
import type { RevealRun } from './revealTypes';
import type { RevealView } from './revealView';

interface Box { left: number; top: number; width: number; height: number }

export interface StagePerformance {
  /** The rig, its dim, halo and rays are on the canvas. */
  readonly live: boolean;
  /** META3-R46 the stage rig and the screen's colour portrait never show behind the silhouette, and the screen behind is hidden. */
  cover(): void;
  /** The BOOM went off: the ray fans' phase is carried over to the canvas from here. */
  markBoom(): void;
  /** Binds the meta rig to the portrait's opaque rect; a rig that is not ready, or a portrait that cannot be measured, keeps the DOM. */
  perform(): void;
  /** Brings the DOM dim and halo back and hands the slot to the screen (`restore` false: the screen itself is being torn down). */
  release(restore: boolean): void;
}

/** The rig is fitted to the animal as the portrait shows it (same size, same centre). */
function portraitRect(head: HTMLElement, art: Frac): Box {
  const r = head.getBoundingClientRect();
  return {
    left: r.left + r.width * (PORTRAIT_INSET + PORTRAIT_SIZE * art.x), top: r.top + r.height * (PORTRAIT_INSET + PORTRAIT_SIZE * art.y),
    width: r.width * PORTRAIT_SIZE * art.width, height: r.height * PORTRAIT_SIZE * art.height,
  };
}

/** The dim, halo and rays go on the canvas centred on the animal, in the size of the head box. */
function lightRect(head: HTMLElement, art: Frac): Box {
  const r = head.getBoundingClientRect(), a = portraitRect(head, art);
  return { left: a.left + (a.width - r.width) / 2, top: a.top + (a.height - r.height) / 2, width: r.width, height: r.height };
}

export function createStagePerformance(o: RevealRun, view: RevealView): StagePerformance {
  const { overlay, hero } = view;
  const skin = o.card.kind === 'skin' ? o.card.skinId : null;
  let slotTaken = false; // the meta hero slot is not the screen's own
  let live = false;
  let boomAt = 0;
  let art: Frac | null = null;
  const measure = (head: HTMLElement): Frac | null => {
    const img = head.querySelector<HTMLImageElement>('.mm-reveal-portrait');
    art ??= img ? portraitBounds(img, o.tune.portraitAlphaThreshold) : null; // measured once per reveal
    return art;
  };
  const perform = (): void => {
    const rig = o.live, head = hero;
    if (!rig || !skin || o.reduced || live) return;
    const b = measure(head);
    if (!b) return;
    rig.port.setContext?.('menu'); // SKA-R7 fidgets play in the menu context only (the Marble reveal sets 'reveal')
    slotTaken = true;
    const readRect = (): Box => portraitRect(head, b);
    const layers = revealLayers(o.card.colour, o.fx.raysMs, o.haloSpinMs, o.clock.now() - boomAt);
    const backdrop = { dimColor: o.tune.backdropColor, dimAlpha: o.tune.backdropAlpha, readRect: (): Box => lightRect(head, b), layers };
    if (!rig.port.setSlot({ skin, readRect, fit: 'box', backdrop })) { rig.port.setSlot(null); return; }
    live = true;
    overlay.classList.add('is-live');
    rig.port.play(rig.port.fidgets?.()[0] ?? 'idle');
  };
  const release = (restore: boolean): void => {
    if (live) overlay.classList.add('is-released'); // no entrance animation replays during the fade-out
    live = false;
    overlay.classList.remove('is-live');
    o.host.classList.remove('is-reveal-dimming');
    if (!o.more || !restore) o.host.classList.remove('is-reveal-cover'); // MM-R76 the screen never shows between two eggs
    if (!o.live) return;
    if (restore) o.live.restore();
    else if (slotTaken) o.live.port.setSlot(null);
    slotTaken = false;
  };
  return {
    get live() { return live; },
    cover() {
      if (o.noEgg && o.live) {
        slotTaken = true;
        o.live.port.setSlot(null);
      }
      // MM-R62 the first egg flies up while the screen dims; a further egg finds it dark already
      if (!o.noEgg && !o.reduced && !o.host.classList.contains('is-reveal-cover')) {
        o.host.style.setProperty('--mm-dim-ms', `${o.fx.landDimMs}ms`);
        o.host.classList.add('is-reveal-dimming');
      }
      o.host.classList.add('is-reveal-cover'); // the screen behind is hidden for every phase of every reveal
    },
    markBoom() { boomAt = o.clock.now(); },
    perform,
    release,
  };
}
