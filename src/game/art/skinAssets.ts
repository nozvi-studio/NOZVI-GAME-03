// SKA-W1-R3 the one place that knows where a skin's files live: public/skins/<id>/<file>.
export type SkinFile = 'rigJson' | 'rigAtlas' | 'portrait' | 'thumb' | 'thumbLocked' | 'silhouette' | 'stillIdle' | 'stillEat' | 'stillDead';

/** SKA-W1-R3 path relative to the site root, no leading slash: 'skins/ginger/ginger.json'. The atlas references <id>.webp itself. */
export function skinAssetPath(id: string, file: SkinFile): string {
  const names: Record<SkinFile, string> = {
    rigJson: `${id}.json`,
    rigAtlas: `${id}.atlas`,
    portrait: 'portrait.webp',
    thumb: 'thumb.webp', // HEAD-R3 made by tools/skins/heads.py
    thumbLocked: 'thumb-locked.webp',
    silhouette: 'silhouette.webp',
    stillIdle: 'still-idle.webp',
    stillEat: 'still-eat.webp',
    stillDead: 'still-dead.webp',
  };
  return `skins/${id}/${names[file]}`;
}

/** SKA-W1-R3 root-absolute URL for DOM <img src> / CSS url(). */
export const skinAssetUrl = (id: string, file: SkinFile): string => '/' + skinAssetPath(id, file);
