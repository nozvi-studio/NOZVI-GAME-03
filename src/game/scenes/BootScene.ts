import Phaser from 'phaser';
import json from '../../../config/balance.json';
import terrainJson from '../../../config/terrain.json';
import { withTerrain } from '../../core';
import { parseGameBalance, type GameBalance } from '../config/gameBalance';
import { createSession, type ShotSource } from '../../session';
import { activeSkin, setActiveSkin } from '../art/skins';
import { RIG_LOADER_KEY, skinRigLoaderOf } from '../art/skinRigLoader';
import { BoardRigLayer } from '../art/boardRig';
import { BOARD_RIG_REGISTRY } from '../art/boardRigModel';
import { SNAKE_MANGO_KEY } from '../art/snakeRigModel';
import type { AssetStore } from '../assets/assetStore';
import { LOADING_BG, LOADING_LOGO, type BundleId } from '../assets/bundles';
import { ASSET_LOADER_KEY, installGameAssets } from '../assets/gameAssets';
import type { AssetScene } from '../assets/phaserAssets';
import { bootView } from '../flow/bootView';
import { HEIGHT, WIDTH } from '../layout';
import { setBandColor } from '../viewport';
import { bootHoldMs, goTo } from '../motion';
import { localStore } from '../platform/localStore';
import { dayNumber } from '../platform/today';
import { reportLater } from '../platform/reportLater';
import { t } from '../text';
import { UI_FONT_SPECS, waitForFonts } from '../ui/fonts';
import { DOCK_PAINT_MARK } from '../dom/navDock';
import { isStartStep } from '../dom/screens/startScreen';
import { getAudioEngine } from '../audio/engine';
import { createBootCover, firstPaintOf } from '../dom/bootCover';
import { systemClock } from '../dom/clock';
import { loadingBar } from '../ui/loadingBar';
import { coverScale, loadingLayout, loadingMangoMode, mangoX, shownProgress, type LoadingCfg } from '../ui/loadingLayout';
import { FONT_UI, TOKENS } from '../uiTokens';
import { META_BG_KEY } from './MetaBgScene';

type BootRender = (v: ReturnType<typeof bootView>) => void;
type RigbyFactory = { rigby(x: number, y: number, key: string, anim: string, loop: boolean): { x: number; setX(x: number): unknown; setScale(s: number): { x: number; setX(x: number): unknown } } };

/** What the loading bar covers; the `run` bundle starts after them and goes on behind Home (ASSET-R9). */
const COVERED: readonly BundleId[] = ['loading', 'home'];

export class BootScene extends Phaser.Scene {
  private view?: BootRender;
  private assets?: AssetStore<BundleId>;
  private left = false;
  // LOAD-R10 minimum show time: when the loading screen appeared, and whether the real load is done.
  private shownAt?: number;
  private realDone = false;
  private minShowMs = 0;
  private balance?: GameBalance;
  private covered = COVERED;
  private newPlayer = false; // ONB-R26
  constructor() { super({ key: 'Boot', active: true }); }
  private setProgress = (p: number): void => { this.view?.(bootView(p)); };
  // LOAD-R10 the bar runs at the slower of the real load and the minimum show time; Boot leaves when both are done.
  // Real time, not Phaser's delta: that is smoothed, so on a slow phone the 2.5 s took more than 4 s.
  update(time: number): void {
    if (!this.view || !this.balance || !this.assets) return;
    this.shownAt ??= time;
    const shown = shownProgress(this.assets.progress(this.covered), time - this.shownAt, this.minShowMs);
    this.setProgress(shown);
    if (this.realDone && shown >= 1) this.leave(this.balance);
  }

  // LOAD-R2..R7 loading screen v2: owner background, "Mango & Snake" logo image, gold bar led by the mango, "Loading… N%".
  private buildView(cfg: LoadingCfg): void {
    const band = TOKENS.surface.marshDeep;
    this.cameras?.main?.setBackgroundColor?.(band);
    setBandColor(band);
    const L = loadingLayout(WIDTH, HEIGHT, cfg);
    const has = (key: string): boolean => this.textures.exists(key); // LOAD-R2 a missing file draws nothing, never Phaser's missing-texture box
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
    const mode = loadingMangoMode(BoardRigLayer.isWebGL(this), BoardRigLayer.loadedKinds(this, ['mango']).has('mango'));
    let mango: { setX(x: number): unknown } = { setX: () => undefined };
    if (mode === 'rig') {
      mango = (this.add as unknown as RigbyFactory).rigby(L.bar.x, y, BOARD_RIG_REGISTRY.mango.key, 'idle', true).setScale(L.mango.rigScale);
    } else if (has(SNAKE_MANGO_KEY)) {
      const img = this.add.image(L.bar.x, y, SNAKE_MANGO_KEY);
      img.setDisplaySize(L.mango.size, L.mango.size * (img.height || 1) / (img.width || 1));
      mango = img;
    }
    const text = this.add.text(WIDTH / 2, L.label.cy, '', { fontFamily: FONT_UI, fontStyle: '900', fontSize: `${L.label.font}px`, color: TOKENS.loading.label }).setOrigin(0.5);
    text.setShadow(0, L.label.shadow, TOKENS.loading.labelShadow, 0, false, true);
    this.view = v => { bar.set(v.fill); mango.setX(mangoX(L.bar, v.fill)); text.setText(t(v.textKey, { n: v.n })); };
    this.setProgress(0);
  }
  // GDD-13 validate config, then create the run session (P1-D1); then load (LOAD-R1).
  create(): void {
    const balance = withTerrain(parseGameBalance(structuredClone(json)), structuredClone(terrainJson));
    this.registry.set('balance', balance);
    const store = localStore();
    this.registry.set('store', store);
    // MEC-008-R12 the session loads the save with balance rules; the seed only picks a run (core RNG does the rest).
    const session = createSession({ balance, store,
      newSeed: () => (Math.random() * 2 ** 31) >>> 0, now: () => Date.now(), today: () => dayNumber(new Date()),
      shots: this.registry.get('shotSource') as ShotSource | undefined }); // DBG-R3
    this.registry.set('session', session);
    this.newPlayer = isStartStep(session.onboarding().step);
    if (this.newPlayer) void getAudioEngine().openFreely(); // ONB-R5 the intro has sound: its files load behind the loading picture
    this.covered = this.newPlayer ? [...COVERED, 'onboarding'] : COVERED;
    setActiveSkin(session.skinsModel().equipped); // MEC-011-R9
    const save = session.save();
    this.registry.set('save', save);
    this.balance = balance;
    this.minShowMs = balance.ui.loading.minShowMs;
    this.loadBundles(balance).catch((error: unknown) => { reportLater(error); this.leave(balance); }); // files never reject; anything else must not strand the player here
  }
  // LOAD-R1 ASSET-R4 first the loading screen's own files, then everything it stands for.
  private async loadBundles(balance: GameBalance): Promise<void> {
    const { store: assets, run, menu } = installGameAssets(this.registry, this.scene.get(ASSET_LOADER_KEY) as unknown as AssetScene, {
      equippedSkin: activeSkin(), webgl: BoardRigLayer.isWebGL(this), 
      parallelVisible: balance.ui.assets.parallelVisible, runWaitMs: balance.ui.runVeil.maxMs, // the veil hides the wait
    });
    this.assets = assets;
    const loading = assets.hold('loading');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { loading.drop(); }); // TI-24 the big background leaves the GPU with this screen
    await loading.ready;
    this.buildView(balance.ui.loading);
    await assets.ensure('home');
    if (this.newPlayer) await assets.ensure('onboarding'); // ONB-R26 inside the loading time
    run.background(); // ASSET-R9 what is left of the minimum show time; Boot does not wait for it
    void menu.background(); // ASSET-R11 the reveal's art comes after it
    skinRigLoaderOf(this); // SKA-R12 one rig loader per game: it adopts the equipped rig that came with `home`
    this.scene.launch(RIG_LOADER_KEY); // SKA-R12b the persistent scene that runs every runtime rig download
    this.realDone = true;
  }
  // LOAD-R8 exit (fonts, MOT-2-R7 hold, fade to Home), run once.
  private leave(balance: GameBalance): void {
    if (this.left) return;
    this.left = true;
    const next = (this.registry.get('firstScene') as string | undefined) ?? 'Home'; // DBG-R3
    const fontSet = typeof document === 'undefined' ? undefined : document.fonts;
    const waitStart = performance.now(); // MOT-2-R7
    void waitForFonts(fontSet, UI_FONT_SPECS, balance.ui.fontLoadTimeoutMs).then(() => {
      const hold = bootHoldMs(performance.now() - waitStart, balance.motion.fadeMs);
      const start = (): void => {
        if (next === 'Home') this.openHome(balance);
        else { getAudioEngine().setScreen(next === 'Marble' ? 'marble' : 'menu'); goTo(this, next, undefined, 'start'); }
      };
      if (hold > 0) this.time.delayedCall(hold, start); else start();
    }); // P3-0-R6
  }
  // ASSET-R7 the last loading frame covers the page while Home is built and drawn, then dissolves into it.
  private openHome(balance: GameBalance): void {
    const { game, scene } = this;
    const cover = createBootCover(systemClock, { fadeMs: balance.motion.fadeMs, maxMs: balance.ui.bootCoverMaxMs });
    game.events.once(Phaser.Core.Events.POST_RENDER, () => { // the canvas can only be copied right after it was drawn
      cover.show(game.canvas);
      goTo(this, 'Home', undefined, 'start', { covered: true, after: () => {
        scene.pause(META_BG_KEY); // the logo's entrance waits for its audience
        cover.release(firstPaintOf(DOCK_PAINT_MARK), () => {
          scene.resume(META_BG_KEY);
          if (!this.newPlayer) getAudioEngine().setScreen('menu'); // AUD-R20 silent until Home shows; the start screen says when that is
        });
      } });
    });
  }
}
