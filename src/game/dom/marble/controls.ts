// MM-R4 / NAV-R10 what the controls show between press and landing: PUSH, the dock, the marble counter, the notice.
import { pushState } from '../../flow/marbleView';
import type { UiBridge } from '../uiBridge';
import type { DialogSlot } from './dialogSlot';
import type { MarbleModel } from './marbleDom';
import type { Mascot } from './mascot';
import type { EggQueue } from './eggQueue';
import type { PushButton } from './pushButton';
import type { RunningBar } from './runningBar';
import type { SeriesTotal } from './seriesTotal';
import type { SeriesModel } from './seriesModel';
import type { ShotPlayer } from './shotPlayer';
import type { StatusLines } from './statusLines';
import type { TopBar } from './topBar';

/** The marble model the screen shows; `read` takes it from the session again. */
export interface ModelView {
  readonly now: MarbleModel;
  read(): MarbleModel;
}

export interface ControlParts {
  bridge: UiBridge;
  model: ModelView;
  player: ShotPlayer;
  series: SeriesModel;
  push: PushButton;
  bar: RunningBar;
  total: SeriesTotal;
  status: StatusLines;
  topBar: TopBar;
  mascot: Mascot;
  /** Made after the controls, so asked for when needed. */
  eggs(): EggQueue;
  dialogs(): DialogSlot;
}

export interface Controls {
  /** NAV-R10 true from a landing without flight until its light ends: the dock stays hidden through it. */
  settling: boolean;
  refresh(pressed?: boolean): void;
  /** MM-R4 no marbles: the notice and a head shake. */
  deny(): void;
}

export function createControls(p: ControlParts): Controls {
  const { bridge, model, player, push, bar, total, status, topBar, mascot } = p;
  const controls: Controls = {
    settling: false,
    // MM-R71 PUSH reads as pressed and disabled only when a press would do nothing: the limit, an egg, a dialog.
    refresh: (pressed = false) => {
      const eggs = p.eggs().waiting, dialog = p.dialogs().isOpen;
      // NAV-R10 the dock hides from PUSH until the last egg is dismissed; an open dialog hides it too
      bridge.setNavBusy?.(player.running || eggs || controls.settling || dialog || total.bannerOpen); // MM-R90
      bridge.refreshNav?.(); // NAV-R3 marbles and coins spent / won show in the dock pills
      const locked = p.series.full || eggs || dialog;
      const state = locked ? 'pressed' : pushState(model.now, pressed);
      push.show(state, locked, player.running);
      bar.show(player.count); // MM-R73 / MM-R88
      topBar.setMarbles(model.now.marbles);
      if (state !== 'disabled') status.clearNotice(); // MM-R4 an enabled PUSH invalidates the earlier no-marbles feedback
    },
    deny: () => {
      status.notify(bridge.t('marble.noMarbles'));
      mascot.react('denied');
    },
  };
  return controls;
}
