import Phaser from 'phaser';
import type { UiBridge } from '../dom/uiBridge';
import { enter } from '../motion';
import { bridgeOf } from './phaserPort';

/** D4-P3-R3 a menu scene owns no drawing: it shows its DOM screen and closes it on shutdown. close(token) is order-safe. */
export function showDomScreen(scene: Phaser.Scene, ...screen: Parameters<UiBridge['open']>): void {
  if (scene.cameras?.main) enter(scene, [], {});
  const bridge = bridgeOf(scene);
  if (!bridge) return;
  const token = bridge.open(...screen);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { bridge.close(token); });
}
