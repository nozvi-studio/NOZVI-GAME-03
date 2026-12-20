// META3-R2 raster dock icons.
export type NavIconName = 'shop' | 'skins' | 'home' | 'play' | 'skills' | 'settings';

// META3-R2 raster dock icons (public/ui/nav/<name>.webp), base handling as skinAssetUrl.
const NAV_ICON_NAMES: readonly NavIconName[] = ['shop', 'skins', 'home', 'play', 'skills', 'settings'];
export const NAV_ICON_URL = Object.fromEntries(
  NAV_ICON_NAMES.map((n) => [n, `/ui/nav/${n}.webp`]),
) as Record<NavIconName, string>;
