// MEC-011-R14 the showcase stage: halo, hero on its pedestal, the silhouette of a locked skin and the live rig's slot behind them.
import { cssColorToInt, PEDESTAL_TINT_FALLBACK } from '../../art/cssColor';
import { silhouetteTransform } from '../../art/headFit';
import { skinAssetUrl } from '../../art/skinAssets';
import { skinHalo, type SkinId } from '../../art/skins';
import type { CharactersView } from '../../flow/charactersView';
import { systemClock, type MotionClock } from '../clock';
import { createHeroStage, type HeroReaction, type HeroStage } from '../heroStage';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import type { Preview } from './preview';
import { createRigLoad } from './rigLoad';
import { bindStageGestures } from './stageGestures';

type RigTuning = NonNullable<UiBridge['balance']>['ui']['snakeRig'];

export interface Stage {
  readonly el: HTMLElement;
  show(v: CharactersView): void;
  /** Another skin is previewed: the hero and the live slot follow. */
  focus(locked: boolean): void;
  /** The hero's swap animation. */
  swap(): void;
  /** Gives the live rig the stage slot (nothing for a locked skin). */
  restoreSlot(): void;
  syncMetaHero(): void;
  /** The previewed skin was just bought: its rig is wanted and both heroes celebrate. */
  celebrate(): void;
  deny(): void;
  dispose(): void;
}

export interface StageOpts {
  bridge: UiBridge;
  clock: MotionClock | undefined;
  preview: Preview;
  onSwipe(dir: -1 | 1): void;
}

/** ECO-R27 a Common stands on green, as its tile on the tray; the other tiers keep the halo of the skin. */
const COMMON_HALO = 'var(--d4-green-tint)';
const haloOf = ({ rarity }: CharactersView, id: SkinId): string => rarity === 'rare' || rarity === 'epic' ? skinHalo(id) : COMMON_HALO;

interface Parts { stage: HTMLElement; heroWrap: HTMLElement; silhouette: HTMLImageElement }

function buildStage(tuning: RigTuning | undefined): Parts {
  const stage = el('section', 'd4-chars-stage', { 'data-qa': 'chars-stage' });
  const halo = el('div', 'd4-chars-halo');
  const heroWrap = el('div', 'd4-chars-hero-wrap');
  // META3-R11 locked preview: the shadow only
  const silhouette = el('img', 'd4-chars-silhouette', { 'data-qa': 'chars-silhouette', alt: '', draggable: 'false' });
  silhouette.hidden = true;
  const feetFrac = tuning?.metaFeetFrac;
  // META3-R27 the DOM pedestal top edge sits on the rig feet line at every slot height
  if (feetFrac !== undefined) heroWrap.style.setProperty('--ped-feet-gap', `${(1 - feetFrac) * 100}%`);
  const overlapFrac = tuning?.metaPedestalOverlapFrac;
  // META3-R38 the head covers the pedestal's top corner
  if (overlapFrac !== undefined) heroWrap.style.setProperty('--ped-overlap', `${overlapFrac * 100}%`);
  stage.append(halo, heroWrap, silhouette);
  return { stage, heroWrap, silhouette };
}

function showSkin({ stage, silhouette }: Parts, v: CharactersView, preview: Preview, tuning: RigTuning | undefined): void {
  stage.style.setProperty('--halo', haloOf(v, preview.skin));
  stage.classList.toggle('is-locked', v.locked);
  silhouette.hidden = !v.locked;
  if (!v.locked) return;
  silhouette.src = skinAssetUrl(preview.skin, 'silhouette'); // HEAD-R3 ready-made shape and glow, same size rule as the live head
  if (tuning) silhouette.style.transform = silhouetteTransform(preview.skin, tuning.heads.skins);
}

// SKV-R2 the hero's answer to a tap; SKV-R3 a locked skin keeps its voice secret.
function poke(bridge: UiBridge, preview: Preview): void {
  if (preview.view().locked) bridge.synth.play('uiTap');
  else bridge.synth.play('skinVoice', preview.skin, 'uiTap');
  bridge.metaHero?.play('poke');
}

// ANIM-SNAKE-R11 the hero slot the live rig of MetaBgScene is drawn in (idle / poke / celebrate / denied).
function bindSlot(bridge: UiBridge, preview: Preview, stage: HTMLElement, hero: HeroStage): void {
  bridge.metaHero?.setSlot({
    skin: preview.skin,
    readRect: () => hero.el.getBoundingClientRect(),
    fit: bridge.balance?.ui.snakeRig.heads.skins, // HEAD-R1
    // META3-R38 the canvas pedestal wears the skin halo
    readPedestalTint: () => cssColorToInt(getComputedStyle(stage).getPropertyValue('--halo')) ?? PEDESTAL_TINT_FALLBACK,
  });
}

export function createStage({ bridge, clock, preview, onSwipe }: StageOpts): Stage {
  const tuning = bridge.balance?.ui.snakeRig;
  const parts = buildStage(tuning);
  const { stage, heroWrap } = parts;
  const hero = createHeroStage(heroWrap, { skin: preview.skin, clock, head: tuning?.heads.skins });
  const delayMs = bridge.balance?.skinAnim.load.previewDebounceMs ?? 0;
  const rig = createRigLoad(clock ?? systemClock, delayMs, id => bridge.metaHero?.load?.(id));
  let disposed = false;
  const syncMetaHero = (): void => bindSlot(bridge, preview, stage, hero);
  const react = (kind: HeroReaction): void => {
    hero.react(kind);
    bridge.metaHero?.play(kind);
  };
  bindStageGestures({ stage, hero: hero.el, swipeMinPx: bridge.balance?.ui.chars.swipeMinPx, onSwipe, onTap: () => poke(bridge, preview) });
  // META3-R11 a locked skin is a silhouette: no rig on the stage
  const restoreSlot = (): void => {
    if (preview.view().locked) bridge.metaHero?.setSlot(null);
    else syncMetaHero();
  };
  return {
    el: stage,
    show: v => showSkin(parts, v, preview, tuning),
    focus: locked => {
      hero.setSkin(preview.skin); // stays in sync (hidden by CSS while locked) so the denied reaction still has a target
      if (locked) {
        rig.cancel();
        bridge.metaHero?.setSlot(null);
        return;
      }
      syncMetaHero();
      rig.schedule(preview.skin);
    },
    swap: () => {
      heroWrap.classList.remove('is-swap');
      void heroWrap.offsetWidth; // restart the CSS animation
      heroWrap.classList.add('is-swap');
    },
    restoreSlot,
    syncMetaHero,
    celebrate: () => {
      syncMetaHero();
      rig.schedule(preview.skin);
      react('celebrate');
    },
    deny: () => react('denied'),
    dispose: () => {
      if (disposed) return;
      disposed = true;
      rig.cancel();
      bridge.metaHero?.setSlot(null);
      hero.destroy();
    },
  };
}
