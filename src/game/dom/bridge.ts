// D4-P3-R3 / D4-P4-R4 typed bridge over UiHost: token mounts, overlay port, Escape routing, and skin preload before Game. Pure: no Phaser.
import type { GameBalance } from '../config/gameBalance';
import type { Session } from '../../session';
import type { Synth } from '../audio/synth';
import { canAffordUnowned, homeView } from '../flow/homeModel';
import { NAV_HIDDEN, navState, type NavInput, type NavScreen, type NavState } from '../flow/navModel';
import { SETTINGS_CLOSED } from '../flow/settingsView';
import { systemClock, type MotionClock } from './clock';
import { createDayWatch } from './dayWatch';
import type { NavSlot } from './navDock';
import { renderCountdown } from './overlays/countdownOverlay';
import { renderDeathCard } from './overlays/deathCardOverlay';
import { renderPause } from './overlays/pauseOverlay';
import { createRunVeil, type RunVeil } from './runVeil';
import type { HomeCard, OverlayPort, PauseHandlers, PhaserPort, RunPlanner, ScreenCtx, ScreenId, ScreenRender, UiBridge } from './uiBridge';
import type { UiHost } from './uiHost';

export interface UiBridgeDeps {
  host: UiHost;
  root?: HTMLElement;
  session: Session;
  balance?: GameBalance;
  synth: Synth;
  t: UiBridge['t'];
  port: PhaserPort;
  screens: Partial<Record<ScreenId, ScreenRender>>;
  /** DBG-R3 optional; production passes none and every run starts as asked and counts. */
  planRun?: RunPlanner;
  clock?: MotionClock;
}

export function createUiBridge(deps: UiBridgeDeps): UiBridge {
  let starting = false;
  let pauseToken: symbol | null = null;
  let deathToken: symbol | null = null;
  let settingsOverlayToken: symbol | null = null;
  let countdownLayer: HTMLElement | null = null;
  let navScreen: NavScreen | null = null;
  let navFromResults = false;
  let navBusy = false;
  let navPlay: (() => void) | null = null;
  let homeCard: HomeCard | null = null;
  let navCurrent: NavState = NAV_HIDDEN;
  const days = createDayWatch(deps.session);

  // NAV-R15 recompute the dock from the active screen and the save, then update the one persistent dock in place.
  const applyNav = (): void => {
    const home = deps.session.homeModel();
    const skins = deps.session.skinsModel();
    const input: NavInput = {
      screen: navScreen, loadoutMode: navFromResults ? 'fromResults' : 'tab', marbleBusy: navBusy,
      marbleUnlocked: home.marbleUnlocked, marbles: home.marbles, coins: skins.coins,
      skinAffordable: canAffordUnowned(skins),
    };
    navCurrent = navState(input);
    deps.host.dock.update(navCurrent, deps.t);
    if (navCurrent.visible && !navCurrent.shopLocked) deps.port.warmMarble?.(); // MM-R3 ASSET-R11
  };

  // META3-R4 TI-54 the start veil hides the run-build freeze; absent without a DOM root or the config (starts at once then).
  const veilRoot = deps.root ?? (typeof document !== 'undefined' ? document.getElementById('ui-root') : null);
  const veilCfg = deps.balance?.ui.runVeil;
  const veil: RunVeil | null = veilRoot && veilCfg
    ? createRunVeil(veilRoot, deps.clock ?? systemClock, veilCfg, () => veilRoot.classList.contains('reduced-motion'))
    : null;

  const ensureCountdownLayer = (): HTMLElement | null => {
    if (countdownLayer && countdownLayer.isConnected) return countdownLayer;
    const hostRoot = deps.root ?? (typeof document !== 'undefined' ? document.getElementById('ui-root') : null);
    if (!hostRoot) return null;
    const layer = hostRoot.ownerDocument.createElement('div');
    layer.className = 'd4-countdown-layer';
    layer.setAttribute('aria-hidden', 'true');
    hostRoot.appendChild(layer);
    countdownLayer = layer;
    return layer;
  };

  // D4-P4-R4 overlay port: modal tokens over the live GameScene canvas; countdown stays passive.
  const overlays: OverlayPort = {
    isModalOpen(): boolean {
      return deps.host.isModalOpen();
    },
    showPause(v, h: PauseHandlers): void {
      if (pauseToken && deps.host.activeId() === 'pause') return;
      pauseToken = deps.host.mount({
        id: 'pause',
        kind: 'modal',
        render: el => renderPause(el, v, h, () => deps.synth.play('uiTap')),
        onEscape: () => h.onResume(),
      });
    },
    hidePause(): void {
      if (!pauseToken) return;
      deps.host.close(pauseToken);
      pauseToken = null;
    },
    countdown(n, card): void {
      if (n !== null) veil?.release(); // META3-R4 the run is on screen: the countdown starts as the veil fades under it
      if (n === null && !countdownLayer) return;
      const layer = ensureCountdownLayer();
      if (!layer) return;
      renderCountdown(layer, n, card);
    },
    deathCard(opts, hero): void {
      deathToken = deps.host.mount({
        id: 'death',
        kind: 'modal',
        render: el => renderDeathCard(el, { ...opts, onChoice: c => {
          if (deathToken) {
            deps.host.close(deathToken);
            deathToken = null;
          }
          deps.synth.play(c === 'again' ? 'uiGo' : 'uiTap'); // AUD-R18 AUD-R19
          opts.onChoice(c);
        } }, deps.clock, hero),
      });
    },
    hideAll(): void { // META3-R4 teardown never touches the start veil (an old Hud shutting down must not cancel a pending start)
      if (pauseToken) { deps.host.close(pauseToken); pauseToken = null; }
      if (deathToken) { deps.host.close(deathToken); deathToken = null; }
      if (settingsOverlayToken) { deps.host.close(settingsOverlayToken); settingsOverlayToken = null; }
      if (countdownLayer) {
        countdownLayer.remove();
        countdownLayer = null;
      }
    },
  };

  const bridge: UiBridge = {
    session: deps.session,
    balance: deps.balance,
    synth: deps.synth,
    t: deps.t,
    overlays,
    metaHero: deps.port.metaHero,
    metaLogo: deps.port.metaLogo,
    open(id: ScreenId, params?: Record<string, unknown>): symbol {
      const render = deps.screens[id];
      if (!render) throw new Error(`no screen: ${id}`);
      const ctx: ScreenCtx = { bridge, clock: deps.clock, params };
      // NAV-R12 Esc on a non-Home dock tab goes Home; the Marble machine ignores it while it shoots; Home has none.
      const onEscape = id === 'characters' || id === 'results' || id === 'loadout'
        ? () => bridge.goHome()
        : id === 'marble'
          ? () => { if (!navBusy) bridge.goHome(); }
          : id === 'settings'
            ? () => deps.port.startScene((typeof params?.returnTo === 'string' ? params.returnTo : 'Home') as 'Home')
            : undefined;
      navScreen = id;
      navFromResults = id === 'loadout' && params?.fromResults === true;
      navBusy = false;
      days.opened();
      const token = deps.host.mount({
        id,
        kind: 'screen',
        render: el => render(el, ctx),
        onEscape,
      });
      applyNav();
      return token;
    },
    close(token: symbol): boolean {
      const closed = deps.host.close(token);
      if (closed) { // NAV-R10 the active screen went away (a run starts): hide the dock; a stale token changes nothing
        navScreen = null;
        navFromResults = false;
        navBusy = false;
        applyNav();
      }
      return closed;
    },
    startRun(level?: number, source: 'home' | 'results' = 'home'): void {
      // META3-R4 TI-54 ignore taps while starting / veiled; the veil is opaque BEFORE the synchronous run build starts.
      if (starting || veil?.isUp()) return;
      starting = true;
      deps.synth.unlock();
      const asked = level ?? homeView(deps.session.homeModel()).playLevel;
      const run = deps.planRun?.({ level: asked, from: navScreen }) ?? { level: asked, unranked: false };
      const go = (): void => {
        try {
          deps.port.prepareRun(() => {
          starting = false;
          veil?.started();
          try {
            deps.port.startScene('Game', { level: run.level, source, unranked: run.unranked });
          } catch (e) {
            veil?.drop();
            throw e;
          }
          });
        } catch (e) {
          starting = false; // an error re-enables taps and removes the veil
          veil?.drop();
          throw e;
        }
      };
      if (veil) veil.cover(go);
      else go();
    },
    playAgain(): void {
      const lvl = deps.session.lastStartLevel() ?? homeView(deps.session.homeModel()).playLevel;
      bridge.startRun(lvl, 'results');
    },
    goCharacters(): void {
      deps.port.startScene('Characters');
    },
    goSettings(): void {
      deps.port.startScene('Settings', { returnTo: 'Home' });
    },
    goLoadout(level?: number, fromResults = false): void {
      const lvl = level ?? deps.session.lastStartLevel() ?? homeView(deps.session.homeModel()).playLevel;
      deps.port.startScene('Loadout', { level: lvl, ...(fromResults ? { fromResults: true } : {}) });
    },
    goHome(card?: HomeCard): void {
      if (starting) return; // Escape under the veil: the run is on its way
      homeCard = card ?? null;
      deps.port.startScene('Home');
    },
    goMarble(): void {
      deps.port.startScene('Marble');
    },
    openSettingsOverlay(onClosed: () => void): void {
      const render = deps.screens.settings;
      if (!render) return;
      overlays.hidePause();
      let closed = false;
      const finish = (): void => {
        if (closed) return;
        closed = true;
        if (settingsOverlayToken) {
          deps.host.close(settingsOverlayToken);
          settingsOverlayToken = null;
        }
        deps.port.emit?.(SETTINGS_CLOSED);
        onClosed();
      };
      const ctx: ScreenCtx = { bridge, clock: deps.clock, params: { overlay: true, onClosed: finish } };
      settingsOverlayToken = deps.host.mount({
        id: 'settings',
        kind: 'modal',
        render: el => render(el, ctx),
        onEscape: finish,
      });
    },
    syncReducedMotion(): void {
      deps.host.syncReducedMotion();
    },
    pause(): void {},
    resume(): void {},
    quitToHome(): void {
      overlays.hideAll();
      veil?.drop(); // explicit cancel
      deps.port.startScene('Home');
    },
  };
  bridge.refreshNav = applyNav;
  bridge.refresh = (): void => { // the save changed outside the screens: re-render the active one, then the dock
    navBusy = false; // a re-rendered screen starts idle
    deps.host.refresh();
    applyNav();
  };
  bridge.refreshDays = (): void => {
    if (!days.changed() || navScreen === null || navBusy) return; // the next screen shows it
    days.opened();
    bridge.refresh?.();
  };
  bridge.setNavBusy = (busy: boolean): void => {
    if (navBusy === busy) return;
    navBusy = busy;
    applyNav();
  };
  bridge.takeHomeCard = (): HomeCard | null => { // once: a Home that is drawn again must not open it again
    const card = homeCard;
    homeCard = null;
    return card;
  };
  bridge.setNavPlay = (fn: (() => void) | null): void => { navPlay = fn; };

  // NAV-R2 NAV-R6 NAV-R15 dock taps: lock toast, no-op on the active tab, otherwise the existing go* / startRun.
  deps.host.dock.onTap((slot: NavSlot): void => {
    if (slot === 'shop' && navCurrent.shopLocked) {
      deps.synth.play('nope');
      deps.host.dock.toast(deps.t('nav.shopLocked'), deps.balance?.ui.nav.toastMs, deps.clock);
      return;
    }
    if (slot !== 'centre' && navCurrent.activeTab === slot) return;
    deps.synth.play(slot === 'centre' && navCurrent.centre === 'play' ? 'uiGo' : 'uiTap'); // AUD-R19
    if (slot === 'shop') bridge.goMarble();
    else if (slot === 'skin') bridge.goCharacters();
    else if (slot === 'skill') bridge.goLoadout();
    else if (slot === 'settings') bridge.goSettings();
    else if (navCurrent.centre === 'play') (navPlay ?? (() => bridge.startRun()))();
    else bridge.goHome();
  });
  return bridge;
}
