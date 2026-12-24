// MEC-011-R14 the one thing the parts of the Skins screen share: which skin is previewed, and the view of it.
import { isSkinId, type SkinId } from '../../art/skins';
import { charactersView, type CharactersView } from '../../flow/charactersView';
import type { UiBridge } from '../uiBridge';

export interface Preview {
  readonly skin: SkinId;
  set(id: SkinId): void;
  /** The screen's view of the previewed skin, or of `id`, read from the session now. */
  view(id?: SkinId): CharactersView;
}

/** It starts on the equipped skin. */
export function createPreview(session: UiBridge['session']): Preview {
  const equipped = session.skinsModel().equipped;
  let skin: SkinId = isSkinId(equipped) ? equipped : 'snake';
  return {
    get skin() { return skin; },
    set: id => { skin = id; },
    view: (id = skin) => charactersView(session.skinsModel(), id),
  };
}
