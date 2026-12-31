// The UI bridge as HudScene sees it: records what the DOM overlays would show and lets a test press their buttons.
import type { DeathCardOptions } from '../../src/game/dom/overlays/deathCardOverlay';
import type { PauseHandlers, UiBridge } from '../../src/game/dom/uiBridge';
import type { PauseView } from '../../src/game/hud/overlayModel';
import { SETTINGS_CLOSED } from '../../src/game/flow/settingsView';

type Card = { title: string; subtitle: string } | null;
export function fakeBridge(emit: (event: string) => void) {
  const ui = {
    pause: null as { view: PauseView; press: PauseHandlers } | null,
    /** ONB-R11 what a tap on "Tap to continue" does; null while it is not shown. */
    resume: null as (() => void) | null,
    count: null as number | 'go' | null,
    card: null as Card,
    death: null as DeathCardOptions | null,
    hero: null as Parameters<UiBridge['overlays']['deathCard']>[1] | null,
    settings: null as { close(): void } | null,
  };
  const bridge: Pick<UiBridge, 'overlays' | 'openSettingsOverlay'> = {
    overlays: {
      isModalOpen: () => ui.pause !== null || ui.resume !== null || ui.settings !== null || ui.death !== null,
      showPause(view, press) { ui.pause = { view, press }; },
      showResume(onResume) { ui.resume = onResume; },
      hidePause() { ui.pause = null; ui.resume = null; },
      countdown(n, card) { ui.count = n; ui.card = card; },
      deathCard(opts, hero) { ui.death = opts; ui.hero = hero; },
      hideAll() { ui.pause = null; ui.resume = null; ui.count = null; ui.card = null; ui.death = null; ui.hero = null; ui.settings = null; },
    },
    openSettingsOverlay(onClosed) { // same order as bridge.ts: Pause goes, Settings opens; closing emits, then calls back
      ui.pause = null;
      ui.settings = { close() { ui.settings = null; emit(SETTINGS_CLOSED); onClosed(); } };
    },
  };
  return { ui, bridge };
}
