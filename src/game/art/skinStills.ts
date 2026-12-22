// SKA-W1-R13 pure still-image heads for skins whose head.kind is "stills". No Phaser, no DOM.
import type { CapyExpression } from './capyRig';
import { skinAssetUrl, type SkinFile } from './skinAssets';

/** SKA-W1-R13 the three still files of a stills skin (a subset of SkinFile). */
export type StillFile = Extract<SkinFile, 'stillIdle' | 'stillEat' | 'stillDead'>;

const EAT: ReadonlySet<CapyExpression> = new Set<CapyExpression>(['eat_open', 'eat_chew', 'win', 'happy']);
const DEAD: ReadonlySet<CapyExpression> = new Set<CapyExpression>(['dead', 'hurt']);

/** SKA-W1-R13 the still that stands in for an expression of a stills-head skin. */
export function stillFor(e: CapyExpression): StillFile {
  return EAT.has(e) ? 'stillEat' : DEAD.has(e) ? 'stillDead' : 'stillIdle';
}

const STILL_FILES: readonly StillFile[] = ['stillIdle', 'stillEat', 'stillDead'];
/** SKA-W1-R13 the still files of a skin with their root-absolute URLs. */
export const stillUrls = (id: string): readonly { file: StillFile; url: string }[] =>
  STILL_FILES.map(file => ({ file, url: skinAssetUrl(id, file) }));

/** SKA-W1-R13 one shared texture key per still file of a skin (independent of expression and size). */
export const stillKey = (id: string, file: StillFile): string => `stillhead:${id}:${file}`;

/** SKA-W1-R14 URLs to try for one still file, in order: the file, still-idle, portrait.webp (no duplicates). */
export function stillFallbackUrls(id: string, file: StillFile): readonly string[] {
  const urls = [skinAssetUrl(id, file), skinAssetUrl(id, 'stillIdle'), skinAssetUrl(id, 'portrait')];
  return urls.filter((u, i) => urls.indexOf(u) === i);
}
