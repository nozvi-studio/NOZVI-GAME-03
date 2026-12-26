import type Phaser from 'phaser';
import type { Session } from '../../session';
import { goTo } from '../motion';

/** P1 scene flow: start a session run, then open Game + Hud. The assets are in: the bridge waited for them (ASSET-R8). */
export function beginRun(scene: Phaser.Scene, level: number, entry: 'home' | 'results' = 'home', unranked = false): void {
  (scene.registry.get('session') as Session).startRun(level, entry, unranked);
  goTo(scene, 'Game', undefined, 'start', { after: () => scene.scene.launch('Hud') }); // MOT-2-R11 order: startRun, start Game, launch Hud
}
