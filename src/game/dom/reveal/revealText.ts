// MM-R63 / META3-R49..R51 what arrives under the skin: the name, the Equip button and "Tap anywhere to continue".
import type { RevealTimers } from './revealTimers';
import type { RevealRun, RevealState } from './revealTypes';
import type { RevealView } from './revealView';

export interface RevealText {
  showName(): void;
  /** Also moves the focus: Equip takes it when it arrives. */
  showEquip(): void;
  showContinue(): void;
  /** After the skin pops: a pause, the name, a pause, the button + hint; `onButtons` once those are in. */
  sequence(onButtons: () => void): void;
}

export interface RevealTextDeps {
  o: RevealRun;
  view: RevealView;
  state: RevealState;
  timers: RevealTimers;
  leave(ms: number): void;
}

/** MM-R63 Equip equips without closing. */
function bindEquip({ o, view, leave }: RevealTextDeps): void {
  const { equipBtn } = view;
  equipBtn?.addEventListener('click', e => {
    e.stopPropagation();
    if (o.equipped) { leave(o.fx.closeFadeMs); return; } // META3-R41 the equipped button closes
    if (equipBtn.dataset.done === '1') return;
    equipBtn.dataset.done = '1';
    equipBtn.classList.add('is-done');
    const label = equipBtn.querySelector('span');
    if (label) label.textContent = o.t('marble.reveal.equipped');
    o.onEquip();
  });
}

export function createRevealText(deps: RevealTextDeps): RevealText {
  const { o, view, state, timers } = deps;
  const { overlay, rich, name, caption, equipBtn, cont } = view;
  const showName = (): void => {
    name.classList.remove('is-pending');
    name.style.setProperty('--mm-slam-ms', `${o.fx.nameSlamMs}ms`);
    name.classList.add(rich ? 'is-fade' : 'is-slam'); // MM-R65 the name of a Rare or Epic fades in by opacity (no scale slam)
    caption?.classList.remove('is-pending'); // ONB-R6
  };
  const showEquip = (): void => {
    equipBtn?.classList.remove('is-pending');
    (equipBtn ?? overlay).focus();
  };
  const showContinue = (): void => { // META3-R51
    cont.classList.add('is-in');
    cont.classList.add('is-blink');
    state.ready = true;
  };
  bindEquip(deps);
  return {
    showName,
    showEquip,
    showContinue,
    sequence(onButtons) {
      const { card } = o;
      timers.later(() => {
        showName();
        if (card.kind === 'skin') timers.later(() => {
          showEquip();
          showContinue();
          onButtons();
        }, o.tune.buttonPauseMs);
      }, o.tune.namePauseMs);
    },
  };
}
