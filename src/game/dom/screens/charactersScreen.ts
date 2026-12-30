// D4-P3-R1 Characters DOM screen over charactersView (MEC-011-R14..R21). Pure: no Phaser.
// Its parts are in ../characters/; here are the previewed skin, the order of a render and of leaving.
import { skinHalo } from '../../art/skins';
import { staggerEnter } from '../animate';
import { createActionFooter } from '../characters/actionFooter';
import { bindArrowKeys } from '../characters/arrowKeys';
import { createCollectTag } from '../characters/collectTag';
import { createIdentity } from '../characters/identity';
import { createPreview } from '../characters/preview';
import { createRevealSlot } from '../characters/revealSlot';
import { createSelection } from '../characters/selection';
import { createShardFill } from '../characters/shardFill';
import { createSkinActions } from '../characters/skinActions';
import { createStage } from '../characters/stage';
import { createTopBar } from '../characters/topBar';
import { createTray } from '../characters/tray';
import { systemClock } from '../clock';
import { mountMysticBackdrop } from '../mysticBackdrop';
import type { ScreenRender } from '../uiBridge';
import { el } from './screenParts';

/** SKA-W1-R2 the Characters stage halo now lives in the skins.list entry (src/game/art/skins.ts); re-exported for current importers. */
export { skinHalo };

// D4-P3-R1 Characters DOM screen over charactersView (MEC-011-R14..R21).
export const charactersScreen: ScreenRender = (root, { bridge, clock }) => {
  const { session, synth, t } = bridge;
  const timers = clock ?? systemClock;
  const preview = createPreview(session);
  const screen = el('div', 'd4-screen d4-chars d4-backdrop-pattern');

  const top = createTopBar(t, session.skinsModel().coins, clock);
  const stage = createStage({ bridge, clock, preview, onSwipe: dir => selection.step(dir) });
  const identity = createIdentity(t);
  const reveal = createRevealSlot({ bridge, timers, screen, stage, covered: () => sections, onClosed: () => afterReveal() });
  const actions = createSkinActions({
    bridge, timers, preview, stage, reveal, shown: () => footer.shown(), render: () => render(), shake: which => footer.shake(which, clock),
  });
  const fill = createShardFill(bridge.balance, clock);
  const collect = createCollectTag(t, () => actions.collect());
  stage.el.append(...fill.els, collect.el);
  const tray = createTray({ bridge, screen, preview, timers, select: id => selection.select(id), equip: id => actions.equipOwned(id) });
  const footer = createActionFooter(t, { onAction: () => actions.act(), onExchange: () => actions.exchange() });
  const selection = createSelection({ synth, preview, screen, stage, tray: () => tray, render: () => render() });

  // META3-R7 the action sits under the preview, the strip last
  const sections = [top.el, stage.el, identity.el, footer.el, tray.el];
  screen.append(...sections);
  const disposeBackdrop = mountMysticBackdrop(screen);
  root.appendChild(screen);

  const render = (): void => {
    const v = preview.view();
    top.showCoins(v.coins);
    top.showWild(v.wild);
    stage.show(v);
    fill.show(v);
    collect.show(v);
    identity.show(v);
    tray.show(v);
    footer.show(v);
    bridge.refreshNav?.(); // NAV-R3 / NAV-R7 the shared pills and the Skin dot follow buys
  };
  const afterReveal = (): void => {
    render(); // ECO-R19 the date may have changed under the reveal
    footer.focus();
  };
  const unbindKeys = bindArrowKeys(() => reveal.isOpen || bridge.overlays.isModalOpen(), selection.step);

  render();
  stage.syncMetaHero();
  tray.syncAfterLayout();
  const cancelStagger = staggerEnter(screen, { clock });

  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    unbindKeys();
    tray.dispose();
    cancelStagger();
    top.dispose();
    fill.dispose();
    stage.dispose();
    reveal.dispose();
    disposeBackdrop();
    screen.remove();
  };
};
