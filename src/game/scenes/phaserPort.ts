// D4-P3-R3 Phaser-side implementation of PhaserPort + lazy UiBridge registry accessor.
import Phaser from 'phaser';
import type { GameBalance } from '../config/gameBalance';
import type { Session } from '../../session';
import { RIG_LOADER_KEY, SKIN_RIG_LOADER_KEY, type SkinRigLoader } from '../art/skinRigLoader';
import type { SkinId } from '../art/skins';
import { ASSET_LOADER_KEY, menuArtOf, runAssetsOf } from '../assets/gameAssets';
import { getAudioEngine } from '../audio/engine';
import { createSynth } from '../audio/synth';
import { DAY_CHECK_MS } from '../dom/dayWatch';
import { createUiBridge } from '../dom/bridge';
import { charactersScreen } from '../dom/screens/charactersScreen';
import { homeScreen } from '../dom/screens/homeScreen';
import { loadoutScreen } from '../dom/screens/loadoutScreen';
import { marbleScreen } from '../dom/screens/marbleScreen';
import { resultsScreen } from '../dom/screens/resultsScreen';
import { settingsScreen } from '../dom/screens/settingsScreen';
import type { MetaHeroAnim, MetaHeroPort, MetaHeroSlot, MetaLogoPort, MetaLogoSlot, PhaserPort, RunPlanner, UiBridge } from '../dom/uiBridge';
import type { UiHost } from '../dom/uiHost';
import { goTo } from '../motion';
import { reportLater } from '../platform/reportLater';
import { reduceMotion } from '../render/palette';
import { t } from '../text';
import { META_BG_KEY, META_BG_READY_EVENT, type MetaBgScene } from './MetaBgScene';
import { beginRun } from './ui';

export function createPhaserPort(game: Phaser.Game): PhaserPort {
  // META-BG-R2 / SKA-R12b ignore the parallel MetaBg and loader scenes when resolving the foreground scene.
  const parallel: readonly string[] = [META_BG_KEY, RIG_LOADER_KEY, ASSET_LOADER_KEY];
  const activeScene = (): Phaser.Scene | undefined =>
    game.scene.getScenes(true).find(s => !parallel.includes(s.scene?.key))
      ?? game.scene.getScene('Home')
      ?? game.scene.getScene('Boot');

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
      getAudioEngine().setScreen('loading'); // AUD-R20 no music behind the veil
      const run = runAssetsOf(game.registry);
      if (run) void run.prepare().catch(reportLater).then(done); // an error must not leave the player behind the veil
      else done();
    },
    warmMarble(): void {
      const menu = menuArtOf(game.registry);
      if (menu) void menu.warmMarble().catch(reportLater);
    },
    startScene(key, data): void {
      wake();
      const sc = activeScene();
      if (!sc) return;
      // AUD-R5 Results selects menu at mount (AUD-R8), a run starts its music with the countdown (AUD-R20, RunOverlays); the others here.
      if (key !== 'Results') getAudioEngine().setScreen(key === 'Game' ? 'loading' : key === 'Marble' ? 'marble' : 'menu');
      if (key === 'Game') {
        const d = (data ?? {}) as { level?: number; source?: 'home' | 'results'; unranked?: boolean };
        beginRun(sc, d.level ?? 1, d.source ?? 'home', d.unranked === true);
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
  const balance = scene.registry.get('balance') as GameBalance | undefined;
  if (!host || !session || !scene.game) return null;
  const synth = createSynth();
  synth.setOn(true);
  // AUD-R12 apply saved bus volumes when the shared bridge is first created.
  const s = session.save().settings;
  getAudioEngine().setVolumes(s.musicVolume, s.sfxVolume);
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
      home: homeScreen,
      characters: charactersScreen,
      results: resultsScreen,
      settings: settingsScreen,
      loadout: loadoutScreen,
      marble: marbleScreen,
    },
    planRun: scene.registry.get('planRun') as RunPlanner | undefined,
  });
  scene.registry.set?.('uiBridge', bridge);
  // ECO-R20 for as long as the game: there is one bridge
  if (typeof document !== 'undefined') {
    const checkDay = (): void => {
      if (!document.hidden) bridge.refreshDays?.();
    };
    const timer = window.setInterval(checkDay, DAY_CHECK_MS);
    document.addEventListener('visibilitychange', checkDay);
    scene.game?.events?.once?.('destroy', () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkDay);
    });
  }
  return bridge;
}
