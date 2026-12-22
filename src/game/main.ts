import Phaser from 'phaser';
import './dom/styles/tokens.css';
import './dom/styles/components.css';
import './dom/styles/motion.css';
import './dom/styles/screens.css';
import './dom/styles/marble.css';
import './dom/styles/overlays.css';
import './dom/styles/mystic.css';
import './dom/styles/nav.css';
import { installAudioUnlock } from './audio/synth';
import { startStageSync } from './dom/stageSync';
import type { LoopHooks, UiBridge } from './dom/uiBridge';
import type { Session } from '../session';
import { createUiHost } from './dom/uiHost';
import { BOARD, HEIGHT, WIDTH } from './layout';
import { ArtPreviewScene } from './scenes/ArtPreviewScene';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { HomeScene } from './scenes/HomeScene';
import { HudScene } from './scenes/HudScene';
import { LoadoutScene } from './scenes/LoadoutScene';
import { MarbleScene } from './scenes/MarbleScene';
import { META_BG_FAILED_EVENT, META_BG_KEY, META_BG_READY_EVENT, META_HERO_LIVE_EVENT, META_LOGO_LIVE_EVENT, MetaBgScene } from './scenes/MetaBgScene';
import { ResultsScene } from './scenes/ResultsScene';
import { RigLoaderScene } from './scenes/RigLoaderScene';
import { SettingsScene } from './scenes/SettingsScene';
import { CharactersScene } from './scenes/CharactersScene';
import { rigbyPhaser } from './vendor/rigby2d/rigby2d-phaser-0.5.1.mjs';
import { D3_W } from './ui/layout';
import { TOKENS } from './uiTokens';
import { initViewport, setBandLock } from './viewport';
import { isDebug } from './flow/debugFlag';
import json from '../../config/balance.json';
import { parseBalance } from '../core';
import { load, save, recordError } from '../meta';
import { localStore } from './platform/localStore';
import { activeLocale, setLocale } from './i18n';
import { detectLocale, resolveLocale } from './i18n/detect';
import { GAME_BOOTED_EVENT } from './boot/bootEvents';
import { installLab } from './lab/install';

const localeBalance = parseBalance(json);
const localeSaveRules = { skillIds: localeBalance.loadout.order, maxLevel: localeBalance.level.maxLevel,
  carryMax: localeBalance.checkpoints.carryMax, skins: localeBalance.skins };

// I18N-R5 I18N-R6 Resolve before Phaser starts loading so the first screen uses the saved/device locale.
const applySavedLocale = (): void => {
  const store = localStore();
  const data = load(store, localeSaveRules);
  // I18N-R5 Persist the detected device locale once; debug overrides never enter the save.
  if (data.settings.language === null) {
    data.settings.language = detectLocale(navigator.languages, navigator.language);
    save(store, data);
  }
  setLocale(resolveLocale(data.settings.language, navigator.languages, navigator.language, window.location.search), window.location.search);
  document.documentElement.lang = activeLocale;
};
applySavedLocale();

// MEC-003-R22 crash capture: any uncaught error or rejection lands in the run log (exported from Home in debug).
const logError = (message: string, stack: string): void => { recordError(localStore(), message, stack, Date.now(), json.log.maxEntries); };
window.addEventListener('error', e => { logError(String(e.message), String((e.error as Error | undefined)?.stack ?? `${e.filename}:${e.lineno}:${e.colno}`)); });
window.addEventListener('unhandledrejection', e => { const r = e.reason as Error | undefined; logError(String(r?.message ?? r), String(r?.stack ?? '')); });

// GDD-13 portrait game bootstrap with a parallel HUD above the board.
initViewport();
// AUD-R5 AUD-R7 capture the first gesture for music and track visibility across every screen.
installAudioUnlock();
installLab();
const { RigbyPlugin } = rigbyPhaser(Phaser);
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: WIDTH,
  height: HEIGHT,
  // D4-P1-R6 single AudioContext lives in synth.ts
  audio: { noAudio: true },
  // D4-P3-R3 amended 2026-12-19 (LOAD-R2): the first frame is the dark band, matching the loading screen (no cream flash)
  backgroundColor: TOKENS.surface.marshDeep,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  plugins: { scene: [{ key: 'RigbyPlugin', plugin: RigbyPlugin, mapping: 'rigby' }] },
  scene: [BootScene, RigLoaderScene, MetaBgScene, HomeScene, LoadoutScene, GameScene, HudScene, ResultsScene, SettingsScene, CharactersScene, MarbleScene, ArtPreviewScene],
  input: { activePointers: 2 },
  render: { antialias: true },
  // MEC-003-R21 ?debug=1 only: QA handle for headless drivers (tools/qa/shot.mjs `eval:`), e.g. __game.registry.get('session').debugSkipTo(8).
  callbacks: {
    postBoot: game => {
      // INTRO let the studio intro (src/boot.ts) fade out over the booted canvas.
      window.dispatchEvent(new Event(GAME_BOOTED_EVENT));
      // I18N-R6 Apply deferred run-overlay choices before Home/Results create, including quick retry.
      for (const key of ['Home', 'Results']) {
        game.scene.getScene(key).events.on(Phaser.Scenes.Events.START, applySavedLocale);
      }
      if (isDebug(window.location.search)) (window as unknown as { __game?: Phaser.Game }).__game = game;
      const root = document.getElementById('ui-root');
      if (!root) return;
      let metaBgLaunched = false;
      let metaBgLoading = false;
      const canLiveMetaBg = (): boolean => game.renderer.type === Phaser.WEBGL;
      const hooks: LoopHooks = {
        sleep: () => { if (!metaBgLoading) game.loop.sleep(); },
        wake: () => { game.loop.wake(); },
        inputEnabled: on => { game.input.enabled = on; },
        keyboardCapture: on => {
          for (const s of game.scene.getScenes(true)) {
            if (on) s.input.keyboard?.enableGlobalCapture();
            else s.input.keyboard?.disableGlobalCapture();
          }
        },
        canvasVisible: on => { game.canvas.style.visibility = on ? '' : 'hidden'; },
        setMetaBg: active => {
          if (!canLiveMetaBg()) return false;
          if (active) {
            if (!metaBgLaunched) {
              metaBgLaunched = true;
              metaBgLoading = true;
              game.loop.wake();
              game.scene.start(META_BG_KEY);
              // SPIKE with every asset already loaded the scene is ready inside start(): its ready event fires before the screen is active.
              if (!game.registry.get('metaBgReady')) return false;
            }
            if (!game.registry.get('metaBgReady')) return false;
            if (game.scene.isSleeping(META_BG_KEY)) game.scene.wake(META_BG_KEY);
            game.scene.sendToBack(META_BG_KEY);
            return true;
          }
          if (metaBgLaunched && game.scene.isActive(META_BG_KEY)) {
            game.scene.sleep(META_BG_KEY);
          }
          return false;
        },
        isSnakeRigReady: () => Boolean(game.registry.get('metaSnakeRigReady')),
        // SKA-R13 per-skin live portraits from MetaBgScene, re-applied on every change.
        liveHeroSkins: () => (game.scene.getScene(META_BG_KEY) as MetaBgScene | null)?.liveHeroSkins?.() ?? [],
        onLiveHeroChange: fn => {
          game.events.on(META_HERO_LIVE_EVENT, fn);
          return () => { game.events.off(META_HERO_LIVE_EVENT, fn); };
        },
        // LOGO-R5 the Home logo rig is independent of the hero: its own live flag and event.
        isLogoLive: () => (game.scene.getScene(META_BG_KEY) as MetaBgScene | null)?.isLogoLive?.() ?? false,
        onLogoLiveChange: fn => {
          game.events.on(META_LOGO_LIVE_EVENT, fn);
          return () => { game.events.off(META_LOGO_LIVE_EVENT, fn); };
        },
      };
      startStageSync({
        root,
        readRect: () => game.canvas.getBoundingClientRect(),
        board: () => ({ top: BOARD.y, size: BOARD.size, height: HEIGHT }),
        baseWidth: D3_W,
        subscribe: onChange => {
          window.addEventListener('resize', onChange);
          const vv = window.visualViewport;
          vv?.addEventListener('resize', onChange);
          game.scale.on('resize', onChange);
          return () => {
            window.removeEventListener('resize', onChange);
            vv?.removeEventListener('resize', onChange);
            game.scale.off('resize', onChange);
          };
        },
      });
      const uiHost = createUiHost(root, hooks, { bandLock: on => setBandLock(on, TOKENS.d4.bg) });
      game.events.once(META_BG_READY_EVENT, () => {
        window.dispatchEvent(new Event('lab:home-live'));
        metaBgLoading = false;
        uiHost.syncReducedMotion();
      });
      game.events.once(META_BG_FAILED_EVENT, () => {
        metaBgLoading = false;
        uiHost.syncReducedMotion();
      });
      game.registry.set('uiHost', uiHost);
      // DBG-R2 the only door into src/debug: dev server with ?debug=1; a production build drops the whole branch.
      if (import.meta.env.DEV && isDebug(window.location.search)) {
        void import('../debug/index').then(m => m.installDebug({ root, store: localStore(), balance: localeBalance,
          session: () => game.registry.get('session') as Session | undefined,
          refresh: () => { (game.registry.get('uiBridge') as UiBridge | undefined)?.refresh?.(); } }));
      }
    },
  },
});
