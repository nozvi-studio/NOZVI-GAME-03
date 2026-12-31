// D4-P4-R4 overlay port: modal tokens over the live GameScene canvas; countdown stays passive. Pure: no Phaser.
import type { Synth } from '../../audio/synth';
import type { MotionClock } from '../clock';
import type { RunVeil } from '../runVeil';
import type { OverlayPort, PauseHandlers } from '../uiBridge';
import type { UiHost } from '../uiHost';
import { renderCountdown } from './countdownOverlay';
import { renderDeathCard } from './deathCardOverlay';
import { renderPause } from './pauseOverlay';
import { renderResume } from './resumeOverlay';

export interface OverlayPortDeps {
  host: UiHost;
  root?: HTMLElement;
  synth: Synth;
  clock?: MotionClock;
  veil: RunVeil | null;
  /** hideAll also closes what the caller mounted itself. */
  onHideAll(): void;
}

export function createOverlayPort(deps: OverlayPortDeps): OverlayPort {
  const { veil } = deps;
  let pauseToken: symbol | null = null; // the pause menu or "Tap to continue"
  let deathToken: symbol | null = null;
  let countdownLayer: HTMLElement | null = null;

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

  return {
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
    showResume(onResume): void { // ONB-R11 no onEscape: only the tap goes on
      if (pauseToken && deps.host.activeId() === 'resume') return;
      pauseToken = deps.host.mount({
        id: 'resume',
        kind: 'modal',
        render: el => renderResume(el, () => {
          deps.synth.play('uiTap');
          onResume();
        }),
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
      deps.onHideAll();
      if (countdownLayer) {
        countdownLayer.remove();
        countdownLayer = null;
      }
    },
  };
}
