import Phaser from 'phaser';
import json from '../../../config/balance.json';
import terrainJson from '../../../config/terrain.json';
import { parseBalance, withTerrain, type Balance } from '../../core';
import { createSession } from '../../session';
import { SKIN_IDS, activeSkin, setActiveSkin, type SkinId } from '../art/skins';
import { ensureSkinTextures, preloadSkins } from '../art/capyTextures';
import { SnakeRig } from '../art/snakeRig';
import { RIG_LOADER_KEY, skinRigLoaderOf } from '../art/skinRigLoader';
import { HazardRigLayer } from '../art/hazardRig';
import { BOARD_RIG_REGISTRY, BoardRigLayer, PICKUP_KINDS } from '../art/boardRig';
import { preloadHudIcons } from '../hud/hudIcons';
import { bootView } from '../flow/bootView';
import { isArtPreview } from '../flow/debugFlag';
import { HEIGHT, WIDTH } from '../layout';
import { setBandColor } from '../viewport';
import { bootHoldMs, goTo } from '../motion';
import { localStore } from '../platform/localStore';
import { reduceMotion, setDisplaySettings } from '../render/palette';
import { t } from '../text';
import { UI_FONT_SPECS, waitForFonts } from '../ui/fonts';
import { loadingBar } from '../ui/loadingBar';
import { coverScale, loadingLayout, loadingMangoMode, mangoX, shownProgress, type LoadingCfg } from '../ui/loadingLayout';
import { FONT_UI, TOKENS } from '../uiTokens';
import { x } from '../lab/x';
import { queueHomeAssets } from './MetaBgScene';

type BootRender = (v: ReturnType<typeof bootView>) => void;
type RigbyFactory = { rigby(x: number, y: number, key: string, anim: string, loop: boolean): { x: number; setX(x: number): unknown; setScale(s: number): { x: number; setX(x: number): unknown } } };

/** LOAD-R1 texture keys of the stage-1 loading-screen assets. */
const LOADING_BG = 'loading-bg', LOADING_LOGO = 'loading-logo', LOADING_MANGO = 'loading-mango';

export class BootScene extends Phaser.Scene {
  private view?: BootRender;
  private left = false;
  // LOAD-R10 minimum show time: real loader progress, time on screen, and whether the real load is done.
  private real = 0;
  private shownMs = 0;
  private realDone = false;
  private minShowMs = 0;
  private showing = false;
  private balance?: Balance;
  private preloaded: readonly SkinId[] = [activeSkin()];
  constructor() { super('Boot'); }
  // LOAD-R1 stage 1: only what the loading screen shows (background, logo, the mango rig and its static fallback).
  preload(): void {
    this.load.image(LOADING_BG, 'loading/bg.webp');
    this.load.image(LOADING_LOGO, 'ui/logo/logo.webp');
    this.load.image(LOADING_MANGO, 'items/mango.png');
    BoardRigLayer.preload(this, ['mango']); // LOAD-R5 the in-game mango rig leads the bar
  }
  // LOAD-R1 stage 2: everything Boot loaded before v2. ART-001 capy textures are ready before any scene draws.
  queueGameAssets(): void {
    this.preloaded = isArtPreview(typeof location === 'undefined' ? '' : location.search) ? SKIN_IDS : [activeSkin()];
    preloadSkins(this.load, this.preloaded); SnakeRig.preloadProps(this);
    if (x('lean')) { if (x('home') && BoardRigLayer.isWebGL(this)) queueHomeAssets(this); return; }
    preloadHudIcons(this.load); HazardRigLayer.preload(this); // SKA-R12 boot loads no skin rig; the equipped one loads in MetaBgScene / GameScene preload
    BoardRigLayer.preload(this, PICKUP_KINDS); // RIG-BOARD-R10 (mango already loaded by stage 1 is skipped)
    if (x('home') && BoardRigLayer.isWebGL(this)) queueHomeAssets(this);
  }
  private setProgress = (p: number): void => { this.view?.(bootView(p)); };
  private onLoadProgress = (p: number): void => { this.real = p; };
  // LOAD-R10 the bar runs at the slower of the real load and the minimum show time; Boot leaves when both are done.
  update(_time: number, delta: number): void {
    if (!this.showing || !this.balance) return;
    this.shownMs += delta;
    const shown = shownProgress(this.real, this.shownMs, this.minShowMs);
    this.setProgress(shown);
    if (this.realDone && shown >= 1) this.leave(this.balance);
  }

  // LOAD-R2..R7 loading screen v2: owner background, "Mango & Snake" logo image, gold bar led by the mango, "Loading… N%".
  private buildView(cfg: LoadingCfg): void {
    const band = TOKENS.surface.marshDeep;
    this.cameras?.main?.setBackgroundColor?.(band);
    setBandColor(band);
    const L = loadingLayout(WIDTH, HEIGHT, cfg);
    const has = (key: string): boolean => this.textures.exists(key); // LOAD-R2 a failed stage-1 file draws nothing, never Phaser's missing-texture box
    if (has(LOADING_BG)) {
      const bg = this.add.image(WIDTH / 2, HEIGHT / 2, LOADING_BG);
      bg.setScale(coverScale(bg.width || 1, bg.height || 1, WIDTH, HEIGHT));
    }
    if (has(LOADING_LOGO)) {
      const logo = this.add.image(L.logo.cx, L.logo.top, LOADING_LOGO).setOrigin(0.5, 0);
      logo.setScale(L.logo.w / (logo.width || L.logo.w));
    }
    const bar = loadingBar(this, L.bar);
    const y = L.bar.y + L.bar.h / 2 - L.mango.lift;
    const mode = loadingMangoMode(BoardRigLayer.isWebGL(this), reduceMotion(), BoardRigLayer.loadedKinds(this, ['mango']).has('mango'));
    let mango: { setX(x: number): unknown } = { setX: () => undefined };
    if (mode === 'rig') {
      mango = (this.add as unknown as RigbyFactory).rigby(L.bar.x, y, BOARD_RIG_REGISTRY.mango.key, 'idle', true).setScale(L.mango.rigScale);
    } else if (has(LOADING_MANGO)) {
      const img = this.add.image(L.bar.x, y, LOADING_MANGO);
      img.setDisplaySize(L.mango.size, L.mango.size * (img.height || 1) / (img.width || 1));
      mango = img;
    }
    const text = this.add.text(WIDTH / 2, L.label.cy, '', { fontFamily: FONT_UI, fontStyle: '900', fontSize: `${L.label.font}px`, color: TOKENS.loading.label }).setOrigin(0.5);
    text.setShadow(0, L.label.shadow, TOKENS.loading.labelShadow, 0, false, true);
    this.view = v => { bar.set(v.fill); mango.setX(mangoX(L.bar, v.fill)); text.setText(t(v.textKey, { n: v.n })); };
    this.setProgress(0);
  }
  // GDD-13 validate config, then create the run session (P1-D1); LOAD-R1 draw the loading screen and run stage 2; then open Home.
  create(): void {
    const balance = withTerrain(parseBalance(structuredClone(json)), structuredClone(terrainJson));
    this.registry.set('balance', balance);
    const store = localStore();
    this.registry.set('store', store);
    // MEC-008-R12 the session loads the save with balance rules; the seed only picks a run (core RNG does the rest).
    const session = createSession({ balance, store,
      newSeed: () => (Math.random() * 2 ** 31) >>> 0, now: () => Date.now() });
    this.registry.set('session', session);
    setActiveSkin(session.skinsModel().equipped); // MEC-011-R9
    skinRigLoaderOf(this); // SKA-R12 one rig loader per game, the equipped skin pinned
    this.scene.launch(RIG_LOADER_KEY); // SKA-R12b the persistent scene that runs every runtime rig download
    const save = session.save();
    this.registry.set('save', save);
    setDisplaySettings(save.settings); // P3-0-R5 (LOAD-R6 reduceMotion() is known from here on)
    this.balance = balance;
    this.minShowMs = balance.ui.loading.minShowMs;
    if (this.add) { this.buildView(balance.ui.loading); this.showing = true; }
    const load = this.load as Phaser.Loader.LoaderPlugin | undefined;
    if (typeof load?.start !== 'function') { this.leave(balance); return; }
    this.queueGameAssets();
    load.on('progress', this.onLoadProgress);
    load.once('complete', () => {
      load.off('progress', this.onLoadProgress);
      this.real = 1;
      this.realDone = true;
      if (!this.showing) this.leave(balance); // no view (tests / headless): nothing to show, leave as before
    });
    load.start();
  }
  // LOAD-R8 unchanged exit (fonts, MOT-2-R7 hold, equipped-skin textures, fade to Home / ArtPreview), run once.
  private leave(balance: Balance): void {
    if (this.left) return;
    this.left = true;
    const search = typeof location === 'undefined' ? '' : location.search;
    const next = isArtPreview(search) ? 'ArtPreview' : 'Home';
    const fontSet = typeof document === 'undefined' ? undefined : document.fonts;
    const waitStart = performance.now(); // MOT-2-R7
    void waitForFonts(fontSet, UI_FONT_SPECS, balance.ui.fontLoadTimeoutMs).then(() => {
      const hold = bootHoldMs(performance.now() - waitStart, balance.motion.fadeMs);
      const start = (): void => { goTo(this, next, undefined, 'start'); }; // fade only: Boot has no spatial relation to Home (ruling 1); ArtPreview gets the same fade
      const go = (): void => { if (this.preloaded.includes(activeSkin())) start(); else ensureSkinTextures(this, [activeSkin()], start); }; // MEC-011-R9 the equipped skin's textures exist before Home
      if (hold > 0 && this.time) this.time.delayedCall(hold, go); else go();
    }); // P3-0-R6
  }
}
