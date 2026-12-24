// D4-P1-R6 DOM overlay host: token-based mount/unmount, modal state, Escape, reduced-motion, Phaser loop/input hooks. Pure: no Phaser.
import { RIGGED_SKINS } from '../art/snakeRigModel';
import { reduceMotion as defaultReduceMotion } from '../render/palette';
import { createNavDock, type NavDock } from './navDock';
import { SCREEN_MOUNTED, SCREEN_UNMOUNTED, type ScreenEventDetail } from './screenEvents';
import type { LoopHooks } from './uiBridge';

const LIVE_HERO_CLASSES = RIGGED_SKINS.map(skin => `d4-live-${skin}-hero`);

export type MountKind = 'screen' | 'modal';

export interface MountSpec {
  id: string;
  kind: MountKind;
  render(el: HTMLElement): void | (() => void);
  onEscape?: () => void;
}

export interface UiHost {
  mount(spec: MountSpec): symbol;
  close(token: symbol): boolean;
  isModalOpen(): boolean;
  activeId(): string | null;
  syncReducedMotion(): void;
  /** Render the active screen again in place (same token), after the data behind it changed; modals are left alone. */
  refresh(): void;
  dispose(): void;
  readonly dock: NavDock;
}

export interface UiHostDeps {
  reduceMotion?: () => boolean;
  doc?: Document;
  bandLock?: (locked: boolean) => void;
}

interface ActiveView {
  token: symbol;
  spec: MountSpec;
  el: HTMLElement;
  cleanup?: () => void;
}

// D4-P1-R6 creates the DOM overlay host bound to #ui-root and injected Phaser loop/input hooks.
export function createUiHost(root: HTMLElement, hooks: LoopHooks, deps: UiHostDeps = {}): UiHost {
  const getReduced = deps.reduceMotion ?? defaultReduceMotion;
  const doc = deps.doc ?? (typeof document !== 'undefined' ? document : undefined);
  const bandLock = deps.bandLock;
  let active: ActiveView | null = null;
  let disposed = false;
  const dock = createNavDock(root); // NAV-R14 one persistent dock, mounted here and never re-mounted

  // ANIM-CAT-R6 / SKA-R13 hide only the DOM portraits a live rig replaces right now (a static head shows until its rig is ready).
  const applyLiveHeroClasses = (liveRig: boolean): void => {
    const live = new Set<string>(liveRig ? hooks.liveHeroSkins?.() ?? RIGGED_SKINS : []);
    for (const skin of RIGGED_SKINS) root.classList.toggle(`d4-live-${skin}-hero`, live.has(skin));
    // SKA-W1-R13 data-driven hooks for CSS: any live rig, and each hero whose skin has a live rig (no per-skin CSS).
    root.classList.toggle('d4-live-any-hero', live.size > 0);
    for (const hero of Array.from(root.querySelectorAll<HTMLElement>('.d4-hero[data-qa^="hero-"]'))) {
      hero.classList.toggle('is-rig-live', live.has((hero.dataset.qa ?? '').slice('hero-'.length)));
    }
  };
  // LOGO-R5 the static Home logo hides only while the live logo rig is shown (and the live background is on).
  const applyLiveLogo = (liveBg: boolean): void => {
    root.classList.toggle('d4-live-logo', liveBg && (hooks.isLogoLive?.() ?? false));
  };
  const offLiveLogo = hooks.onLogoLiveChange?.(() => {
    if (disposed || active?.spec.kind !== 'screen' || !root.classList.contains('d4-live-bg')) return;
    applyLiveLogo(true);
  });
  const offLiveHero = hooks.onLiveHeroChange?.(() => {
    if (disposed || active?.spec.kind !== 'screen' || !root.classList.contains('d4-live-bg')) return;
    applyLiveHeroClasses(hooks.isSnakeRigReady?.() ?? false);
  });

  // ANIM-CAT-R6 toggle live background and per-skin Rigby2D hero portrait hiding classes (Phaser-free).
  const applyScreenState = (enter: boolean): void => {
    if (enter) {
      const reduced = getReduced();
      const live = !reduced && (hooks.setMetaBg?.(true) ?? false);
      const liveRig = live && (hooks.isSnakeRigReady?.() ?? false);
      root.classList.toggle('d4-live-bg', live);
      applyLiveHeroClasses(liveRig);
      applyLiveLogo(live);
      if (live) {
        hooks.canvasVisible(true);
        hooks.wake();
      } else {
        if (reduced) hooks.setMetaBg?.(false);
        hooks.sleep();
        hooks.canvasVisible(false);
      }
      bandLock?.(true);
    } else {
      hooks.setMetaBg?.(false);
      root.classList.remove('d4-live-bg', 'd4-live-logo', 'd4-live-any-hero', ...LIVE_HERO_CLASSES);
      bandLock?.(false);
      hooks.canvasVisible(true);
      hooks.wake();
    }
  };

  const syncReducedMotion = (): void => {
    root.classList.toggle('reduced-motion', getReduced());
    if (active?.spec.kind === 'screen') applyScreenState(true);
  };

  const applyKind = (kind: MountKind, enter: boolean): void => {
    if (kind === 'screen') {
      applyScreenState(enter);
    } else {
      hooks.inputEnabled(!enter);
      hooks.keyboardCapture(!enter);
    }
  };

  // DBG-R3 tell whoever lays something over a screen that it appeared or is going away.
  const announce = (type: string, view: ActiveView): void => {
    if (view.spec.kind !== 'screen') return;
    const detail: ScreenEventDetail = { id: view.spec.id, el: view.el };
    root.dispatchEvent(new CustomEvent(type, { detail }));
  };

  const unmountCurrent = (): void => {
    if (!active) return;
    const prev = active;
    active = null;
    announce(SCREEN_UNMOUNTED, prev);
    prev.cleanup?.();
    prev.el.remove();
    applyKind(prev.spec.kind, false);
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (!active || e.key !== 'Escape') return;
    // NAV-R12 a screen-level dialog (Marble odds sheet, reveal) handles its own Escape: the screen's Escape rule stays out of its way.
    if (active.spec.kind === 'screen' && (e.target as Element | null)?.closest?.('[aria-modal="true"]')) return;
    // META3-R22 an open language list owns Escape (it closes itself); the screen must not also close.
    if ((e.target as Element | null)?.closest?.('.d4-lang')?.querySelector('[aria-haspopup="listbox"][aria-expanded="true"]')) return;
    if (active.spec.onEscape) {
      e.preventDefault();
      active.spec.onEscape();
    }
  };

  const mq = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  const onMediaChange = (): void => { syncReducedMotion(); };

  doc?.addEventListener('keydown', onKeyDown, true);
  mq?.addEventListener?.('change', onMediaChange);
  syncReducedMotion();

  // SKA-R13 render() binds the hero slot and the live-hero change fires before the view is ready: apply the live classes again.
  const reapplyLive = (spec: MountSpec): void => {
    if (spec.kind !== 'screen' || !root.classList.contains('d4-live-bg')) return;
    applyLiveHeroClasses(hooks.isSnakeRigReady?.() ?? false);
    applyLiveLogo(true);
  };

  return {
    mount(spec: MountSpec): symbol {
      if (disposed) return Symbol('disposed');
      unmountCurrent();
      syncReducedMotion();
      const token = Symbol(spec.id);
      const el = (doc ?? root.ownerDocument).createElement('div');
      el.setAttribute('data-ui-active', '');
      el.dataset.qa = `ui-${spec.id}`;
      root.appendChild(el);
      applyKind(spec.kind, true);
      const cleanup = spec.render(el) || undefined;
      active = { token, spec, el, cleanup };
      reapplyLive(spec);
      announce(SCREEN_MOUNTED, active);
      return token;
    },
    refresh(): void {
      if (!active || active.spec.kind !== 'screen') return;
      const view = active;
      announce(SCREEN_UNMOUNTED, view);
      view.cleanup?.();
      view.el.replaceChildren();
      view.cleanup = view.spec.render(view.el) || undefined;
      reapplyLive(view.spec);
      announce(SCREEN_MOUNTED, view);
    },
    close(token: symbol): boolean {
      if (!active || active.token !== token) return false;
      unmountCurrent();
      return true;
    },
    isModalOpen(): boolean {
      return active !== null;
    },
    activeId(): string | null {
      return active ? active.spec.id : null;
    },
    syncReducedMotion,
    dock,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      offLiveHero?.();
      offLiveLogo?.();
      unmountCurrent();
      dock.dispose();
      doc?.removeEventListener('keydown', onKeyDown, true);
      mq?.removeEventListener?.('change', onMediaChange);
    },
  };
}
