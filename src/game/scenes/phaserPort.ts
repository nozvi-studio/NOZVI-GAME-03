// D4-P3-R3 Phaser-side implementation of PhaserPort + lazy UiBridge registry accessor.
import Phaser from 'phaser';
import type { Balance } from '../../core';
import type { Session } from '../../session';
import { ensureSkinTextures } from '../art/capyTextures';
import { RIG_LOADER_KEY, SKIN_RIG_LOADER_KEY, type SkinRigLoader } from '../art/skinRigLoader';
import { activeSkin, type SkinId } from '../art/skins';
import { runAssetsOf } from '../assets/gameAssets';
import { getAudioEngine } from '../audio/engine';
import { createSynth } from '../audio/synth';
import { createUiBridge } from '../dom/bridge';
import { charactersScreen } from '../dom/screens/charactersScreen';
import { createHomeScreen } from '../dom/screens/homeScreen';
import { loadoutScreen } from '../dom/screens/loadoutScreen';
import { marbleScreen } from '../dom/screens/marbleScreen';
import { resultsScreen } from '../dom/screens/resultsScreen';
import { settingsScreen } from '../dom/screens/settingsScreen';
import type { MetaHeroAnim, MetaHeroPort, MetaHeroSlot, MetaLogoPort, MetaLogoSlot, PhaserPort, UiBridge } from '../dom/uiBridge';
import type { UiHost } from '../dom/uiHost';
import { debugStartLevel, isDebug } from '../flow/debugFlag';
import { installSummarize } from '../flow/installSummarize';
import { goTo } from '../motion';
import { reduceMotion } from '../render/palette';
import { t } from '../text';
import { META_BG_KEY, META_BG_READY_EVENT, type MetaBgScene } from './MetaBgScene';
import { beginRun } from './ui';

/** META-BG-R2 / SKA-R12b the screen the player is on: the parallel MetaBg and RigLoader scenes do not count. */
const foregroundScene = (game: Phaser.Game): Phaser.Scene | undefined =>
  game.scene.getScenes(true).find(s => s.scene?.key !== META_BG_KEY && s.scene?.key !== RIG_LOADER_KEY)
    ?? game.scene.getScene('Home')
    ?? game.scene.getScene('Boot');

/** MEC-011 load the board heads of the skin equipped now, unless they are in. */
export const loadActiveHeads = (game: Phaser.Game): Promise<void> => new Promise(done => {
  const scene = foregroundScene(game);
  if (scene) ensureSkinTextures(scene, [activeSkin()], done);
  else done();
});

export function createPhaserPort(game: Phaser.Game): PhaserPort {
  const activeScene = (): Phaser.Scene | undefined => foregroundScene(game);

  // uiHost may sleep the Phaser loop while a DOM screen is up; loader and scene
  // transitions need ticks, so wake it before any Phaser work (else deadlock).
  const wake = (): void => { (game as { loop?: { wake?: () => void } }).loop?.wake?.(); };

  // ANIM-SNAKE-R10 forward DOM hero slot rects and reactions to MetaBgScene's Rigby2D snake rig.
  let pendingSlot: MetaHeroSlot | null = null;
  const metaBgOf = (): MetaBgScene | null => {
    const sc = game.scene.getScene(META_BG_KEY) as MetaBgScene | null | undefined;
    return sc && typeof sc.setHeroSlot === 'function' ? sc : null;
  };
  game.events?.on?.(META_BG_READY_EVENT, () => {
    if (pendingSlot) metaBgOf()?.setHeroSlot(pendingSlot);
  });

  // LOGO-R4 / LOGO-R7 the Home logo slot is independent of the hero slot; replay it when the scene becomes ready.
  let pendingLogoSlot: MetaLogoSlot | null = null;
  game.events?.on?.(META_BG_READY_EVENT, () => {
    if (pendingLogoSlot) metaBgOf()?.setLogoSlot(pendingLogoSlot);
  });
  const metaLogo: MetaLogoPort = {
    setSlot(slot: MetaLogoSlot | null): void {
      pendingLogoSlot = slot;
      metaBgOf()?.setLogoSlot(slot);
    },
    tap(): void {
      metaBgOf()?.tapLogo();
    },
  };

  const metaHero: MetaHeroPort = {
    setSlot(slot: MetaHeroSlot | null): boolean {
      pendingSlot = slot;
      return metaBgOf()?.setHeroSlot(slot) ?? false;
    },
    play(anim: MetaHeroAnim, opts?: { loop?: boolean }): void {
      metaBgOf()?.playHeroAnim(anim, opts);
    },
    isLive(): boolean {
      return metaBgOf()?.isSnakeRigReady() ?? false;
    },
    fidgets() {
      return metaBgOf()?.heroFidgets() ?? [];
    },
    load(skin: SkinId): void {
      if (reduceMotion()) return; // SKA-R9 static heads only: no rig load, the slept loop stays asleep
      const loader = game.registry.get(SKIN_RIG_LOADER_KEY) as SkinRigLoader | undefined;
      if (loader?.request(skin)) wake(); // SKA-R13 / SKA-R14 the loader needs ticks (uiHost may sleep the loop)
    },
    setContext(context: 'menu' | 'reveal'): void {
      metaBgOf()?.setHeroContext(context); // SKA-R2 / SKA-R14
    },
  };

  return {
    prepareRun(done: () => void): void {
      wake(); // the loader needs ticks (uiHost may sleep the loop)
      const run = runAssetsOf(game.registry);
      if (run) void run.prepare().then(done);
      else done();
    },
    startScene(key, data): void {
      wake();
      const sc = activeScene();
      if (!sc) return;
      // AUD-R5 Results selects menu at mount (AUD-R8); all other scene entries select their track here.
      if (key !== 'Results') getAudioEngine().setScreen(key === 'Game' ? 'game' : 'menu');
      if (key === 'Game') {
        const d = (data ?? {}) as { level?: number; source?: 'home' | 'results'; debug?: boolean };
        beginRun(sc, d.level ?? 1, d.source ?? 'home', d.debug === true);
        return;
      }
      goTo(sc, key, data, key === 'Home' ? 'back' : 'forward');
    },
    emit(event: string): void {
      game.events.emit(event);
    },
    metaHero,
    metaLogo,
  };
}

export function bridgeOf(scene: { registry: { get(k: string): unknown; set?(k: string, v: unknown): void }; game?: Phaser.Game }): UiBridge | null {
  const existing = scene.registry.get('uiBridge') as UiBridge | undefined;
  if (existing) return existing;
  const host = scene.registry.get('uiHost') as UiHost | undefined;
  const session = scene.registry.get('session') as Session | undefined;
  const balance = scene.registry.get('balance') as Balance | undefined;
  if (!host || !session || !scene.game) return null;
  const synth = createSynth();
  synth.setOn(true);
  // AUD-R12 apply saved bus volumes when the shared bridge is first created.
  const s = session.save().settings;
  getAudioEngine().setVolumes(s.musicVolume, s.sfxVolume);
  const debug = typeof location !== 'undefined' && isDebug(location.search);
  const home = createHomeScreen({
    debugLevel: () => (balance && typeof location !== 'undefined' ? debugStartLevel(location.search, balance.level.maxLevel) : null),
    onInstallSummarize: () => {
      if (balance && typeof window !== 'undefined') {
        installSummarize(balance, window as unknown as { __summarize?: (json: string) => unknown });
      }
    },
  });
  const root = typeof document !== 'undefined' ? document.getElementById('ui-root') ?? undefined : undefined;
  const bridge = createUiBridge({
    host,
    root,
    session,
    balance,
    synth,
    t,
    port: createPhaserPort(scene.game),
    screens: {
      home,
      characters: charactersScreen,
      results: resultsScreen,
      settings: settingsScreen,
      loadout: loadoutScreen,
      marble: marbleScreen,
    },
    debug,
  });
  scene.registry.set?.('uiBridge', bridge);
  return bridge;
}
