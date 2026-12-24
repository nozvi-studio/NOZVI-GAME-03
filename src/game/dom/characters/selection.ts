// META3-R28 one selection path for tile taps, swipes, arrows and keys.
import type { SkinId } from '../../art/skins';
import { isReducedMotion } from '../animate';
import type { UiBridge } from '../uiBridge';
import type { Preview } from './preview';
import type { Stage } from './stage';
import type { Tray } from './tray';

export interface Selection {
  select(id: SkinId): void;
  step(dir: -1 | 1): void;
}

export interface SelectionOpts {
  synth: UiBridge['synth'];
  preview: Preview;
  screen: HTMLElement;
  stage: Stage;
  tray(): Tray;
  render(): void;
}

export function createSelection({ synth, preview, screen, stage, tray, render }: SelectionOpts): Selection {
  const select = (id: SkinId): void => {
    if (preview.skin === id) return;
    preview.set(id);
    synth.play('uiTap');
    stage.focus(preview.view().locked);
    const calm = isReducedMotion(screen);
    if (!calm) stage.swap();
    tray().reveal(id, calm);
    render();
  };
  return {
    select,
    step: dir => {
      const next = tray().neighbour(preview.skin, dir);
      if (next) select(next); // no wrap-around
    },
  };
}
