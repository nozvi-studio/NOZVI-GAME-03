// DBG-R2 entry of the debug build, imported by main.ts alone and only when debug is on. It reaches the game through its seams.
import type Phaser from 'phaser';
import type { Balance } from '../core';
import type { UiBridge } from '../game/dom/uiBridge';
import type { KeyValueStore } from '../meta';
import type { Session } from '../session';
import { ArtPreviewScene } from './art/ArtPreviewScene';
import { installAudioHandle } from './audioHandle';
import { installBubble } from './bubble';
import { isArtPreview, isMotionOff, isPseudoLocale, renderScaleCap } from './flags';
import { logSection } from './logSection';
import { oddsSection } from './oddsSection';
import { installPseudoLocale } from './pseudoLocale';
import { runPlanner } from './runPlan';
import { runSection, viewSection, withQuery, type RunDeps } from './runSection';
import { attachFpsReadout, createRunTools, type BoardScene } from './runTools';
import { skipOnboarding, unlockShop } from './save';
import { createSaveTools } from './saveSection';
import { createSettings } from './settings';
import { createShotDial } from './shots';
import { installSummarize } from './summarize';
import './debug.css';

export interface DebugHost {
  store: KeyValueStore;
  balance: Balance;
  win: Window;
}

export interface DebugBuild {
  /** D3-R7b another cap of the render scale; null = the balance value. */
  readonly renderScaleCap: number | null;
  /** Before the first scene is created: what Boot reads from the registry. */
  preBoot(game: Phaser.Game): void;
  /** After the scenes exist and the DOM host is made: overlays and handles. */
  postBoot(game: Phaser.Game, root: HTMLElement): void;
}

export function startDebug({ store, balance, win }: DebugHost): DebugBuild {
  const search = win.location.search;
  const dial = createShotDial();
  const settings = createSettings(store, search, balance.level.maxLevel);
  if (settings.startLevel !== null) skipOnboarding(store, balance);
  unlockShop(store, balance);
  if (isPseudoLocale(search)) installPseudoLocale();
  installAudioHandle(win);
  installSummarize(balance, win as Window & { __summarize?: (json: string) => unknown });
  return {
    renderScaleCap: renderScaleCap(search),
    preBoot(game) {
      game.registry.set('shotSource', dial.source);
      game.registry.set('planRun', runPlanner(settings));
      if (isMotionOff(search)) game.registry.set('motionOff', true);
      if (!isArtPreview(search)) return;
      game.scene.add('ArtPreview', ArtPreviewScene);
      game.registry.set('firstScene', 'ArtPreview');
    },
    postBoot(game, root) {
      (win as Window & { __game?: Phaser.Game }).__game = game; // DBG-R8 tools/qa drive the game through this handle
      const session = (): Session | undefined => game.registry.get('session') as Session | undefined;
      const bridge = (): UiBridge | undefined => game.registry.get('uiBridge') as UiBridge | undefined;
      const access = { store, balance, session };
      const run = createRunTools(game, balance, session);
      const mark = (): void => bubble.mark(dial.changed || dial.force !== null);
      const reload = (query: string): void => { win.location.search = query; };
      const save = createSaveTools({
        ...access, root, bridge,
        onMarbleLeft: () => { dial.force = null; mark(); },
        restart: () => reload(withQuery(search, 'level', null)),
      });
      // DBG-R10 every tool is in here; nothing else of the debug build stands on a screen but the FPS line
      const bubble = installBubble({
        root,
        sections: close => {
          mark();
          const runDeps: RunDeps = {
            settings, run, close, search, maxLevel: balance.level.maxLevel, reload,
          };
          return [
            save.money(), oddsSection({ ...access, dial, edit: save.edit, onChange: mark, newSeed: () => (Math.random() * 2 ** 31) >>> 0 }),
            save.skins(), save.economy(), save.player(), runSection(runDeps), viewSection(runDeps), logSection(() => session()?.exportLog()),
          ];
        },
        onOpen: run.freeze,
        onClose: () => { run.thaw(); mark(); },
      });
      attachFpsReadout(game.scene.getScene('Game') as BoardScene, () => settings.fps);
    },
  };
}
