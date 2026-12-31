import Phaser from 'phaser';
import { renewRigRendererAfterLoss } from './art/rigBatch';
import './dom/styles/tokens.css';
import './dom/styles/components.css';
import './dom/styles/motion.css';
import './dom/styles/screens.css';
import './dom/styles/marble.css';
import './dom/styles/marbleTotal.css';
import './dom/styles/overlays.css';
import './dom/styles/mystic.css';
import './dom/styles/nav.css';
import './dom/styles/skins.css';
import './dom/styles/gift.css';
import './dom/styles/onboarding.css';
import './dom/styles/guide.css';
import './dom/styles/guidePages.css';
import { installAudioUnlock } from './audio/synth';
import { createMetaBgSwitch } from './dom/metaBgSwitch';
import { startStageSync } from './dom/stageSync';
import type { LoopHooks } from './dom/uiBridge';
import { saveRulesOf, type Session } from '../session';
import { createUiHost } from './dom/uiHost';
import { frameWidth } from './boot/frame';
import { BOARD, HEIGHT, RENDER_SCALE, setRenderScale, WIDTH } from './layout';
import { applyRenderScale, renderScale } from './renderScale';
import { AssetLoaderScene } from './scenes/AssetLoaderScene';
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
import json from '../../config/balance.json';
import { parseGameBalance } from './config/gameBalance';
import { load, save } from '../meta';
import { installCrashLog } from './platform/crashLog';
import { localStore } from './platform/localStore';
import { activeLocale, setLocale } from './i18n';
import { detectLocale, resolveLocale } from './i18n/detect';
import { GAME_BOOTED_EVENT } from './boot/bootEvents';

const localeBalance = parseGameBalance(json);
const localeSaveRules = saveRulesOf(localeBalance); // ECO-R2 this may be the first write of the save

// DBG-R2 the one door into src/debug. In the bundle: the dev server and a test build (`vite build --mode debug`, VITE_DEBUG=1).
// Active: `?debug=1`. The native app of a test build has no address bar, so there the build flag alone turns it on.
const TEST_BUILD = import.meta.env.VITE_DEBUG === '1';
const debugModule = (import.meta.env.DEV || TEST_BUILD)
  && (new URLSearchParams(window.location.search).get('debug') === '1'
    || (TEST_BUILD && (window as { Capacitor?: { isNativePlatform?(): boolean } }).Capacitor?.isNativePlatform?.() === true))
  ? await import('../debug/index') : null;
// Before the save and the locale are first read, so both already see what the test build changes.
const debug = debugModule?.startDebug({ store: localStore(), balance: localeBalance, win: window });

// I18N-R5 I18N-R6 Resolve before Phaser starts loading so the first screen uses the saved/device locale.
const applySavedLocale = (): void => {
  const store = localStore();
  const data = load(store, localeSaveRules);
  // I18N-R5 Persist the detected device locale once; a locale override never enters the save.
  if (data.settings.language === null) {
    data.settings.language = detectLocale(navigator.languages, navigator.language);
    save(store, data);
  }
  setLocale(resolveLocale(data.settings.language, navigator.languages, navigator.language));
  document.documentElement.lang = activeLocale;
};
applySavedLocale();

// MEC-003-R22 crash capture, installed before the game so early errors are kept too (TI-57: then through the session).
let app: Phaser.Game | undefined;
installCrashLog(window, { session: () => app?.registry.get('session') as Session | undefined,
  store: localStore, now: () => Date.now(), maxEntries: json.log.maxEntries });

// GDD-13 portrait game bootstrap with a parallel HUD above the board.
initViewport();
// D3-R7b as many canvas px as the phone shows, up to the cap.
setRenderScale(renderScale(frameWidth(window.innerWidth, window.innerHeight), window.devicePixelRatio,
  debug?.renderScaleCap ?? localeBalance.ui.renderScaleMax));
// AUD-R5 AUD-R7 capture the first gesture for music and track visibility across every screen.
installAudioUnlock();
const { RigbyPlugin } = rigbyPhaser(Phaser);
app = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: Math.round(WIDTH * RENDER_SCALE),
  height: Math.round(HEIGHT * RENDER_SCALE),
  // D4-P1-R6 single AudioContext lives in synth.ts
  audio: { noAudio: true },
  // D4-P3-R3 amended 2026-12-19 (LOAD-R2): the first frame is the dark band, matching the loading screen (no cream flash)
  backgroundColor: TOKENS.surface.marshDeep,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  plugins: { scene: [{ key: 'RigbyPlugin', plugin: RigbyPlugin, mapping: 'rigby' }] },
  scene: [AssetLoaderScene, BootScene, RigLoaderScene, MetaBgScene, HomeScene, LoadoutScene, GameScene, HudScene, ResultsScene, SettingsScene, CharactersScene, MarbleScene],
  input: { activePointers: 2 },
  render: { antialias: true },
  callbacks: {
    preBoot: game => { debug?.preBoot(game); }, // DBG-R3 registry entries the first scene reads
    postBoot: game => {
      renewRigRendererAfterLoss(game.renderer); // rigs come back after a lost WebGL context
      applyRenderScale(game.scene.scenes, [META_BG_KEY]); // MetaBg fits its cameras to the canvas
      // INTRO let the studio intro (src/boot.ts) fade out over the booted canvas.
      window.dispatchEvent(new Event(GAME_BOOTED_EVENT));
      // I18N-R6 Apply deferred run-overlay choices before Home/Results create, including quick retry.
      for (const key of ['Home', 'Results']) {
        game.scene.getScene(key).events.on(Phaser.Scenes.Events.START, applySavedLocale);
      }
      const root = document.getElementById('ui-root');
      if (!root) return;
      const metaBg = createMetaBgSwitch({
        supported: () => game.renderer.type === Phaser.WEBGL,
        ready: () => Boolean(game.registry.get('metaBgReady')),
        start: () => { game.loop.wake(); game.scene.start(META_BG_KEY); },
        wake: () => {
          if (game.scene.isSleeping(META_BG_KEY)) game.scene.wake(META_BG_KEY);
          game.scene.sendToBack(META_BG_KEY);
        },
        sleep: () => { if (game.scene.isActive(META_BG_KEY)) game.scene.sleep(META_BG_KEY); },
      });
      const hooks: LoopHooks = {
        sleep: () => { if (!metaBg.starting) game.loop.sleep(); },
        wake: () => { game.loop.wake(); },
        inputEnabled: on => { game.input.enabled = on; },
        keyboardCapture: on => {
          for (const s of game.scene.getScenes(true)) {
            if (on) s.input.keyboard?.enableGlobalCapture();
            else s.input.keyboard?.disableGlobalCapture();
          }
        },
        canvasVisible: on => { game.canvas.style.visibility = on ? '' : 'hidden'; },
        setMetaBg: active => metaBg.set(active),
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
      const uiHost = createUiHost(root, hooks, { bandLock: on => setBandLock(on, TOKENS.surface.marshDeep) });
      for (const event of [META_BG_READY_EVENT, META_BG_FAILED_EVENT]) game.events.once(event, () => { metaBg.settled(); uiHost.syncScreen(); });
      game.registry.set('uiHost', uiHost);
      debug?.postBoot(game, root);
    },
  },
});
