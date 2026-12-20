// NAV-R1 the approved dock icons (owner 2026-12-20, mockup docs/design/mockups/d4/nav-tabs/inject.js): cart, crown, bolt (in a cyan chip), gear, centre PLAY and house.
export const NAV_ICONS = {
  cart: '<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="nv-cart" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFE45E"/><stop offset="55%" stop-color="#FFB800"/><stop offset="100%" stop-color="#E68600"/></linearGradient></defs>'
    + '<path d="M3.5 6.5h3.2c.9 0 1.6.6 1.8 1.4l.5 2.1" fill="none" stroke="#093E43" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<path d="M8.6 10h18.6c1.1 0 1.9 1 1.6 2.1l-1.9 7.6a2.4 2.4 0 0 1-2.3 1.8H12.4a2.4 2.4 0 0 1-2.3-1.9Z" fill="url(#nv-cart)" stroke="#093E43" stroke-width="2.4" stroke-linejoin="round"/>'
    + '<path d="M12 13.4h13.6" stroke="#FFF4B0" stroke-width="2" stroke-linecap="round" opacity=".85"/>'
    + '<circle cx="13.2" cy="26" r="2.6" fill="#2DD4CF" stroke="#093E43" stroke-width="2.2"/><circle cx="24" cy="26" r="2.6" fill="#2DD4CF" stroke="#093E43" stroke-width="2.2"/></svg>',
  crown: '<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="nv-cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFE45E"/><stop offset="55%" stop-color="#FFB800"/><stop offset="100%" stop-color="#E68600"/></linearGradient></defs><path d="M5.5 22.5L4.2 11.8c-.2-1.4 1.3-2.3 2.5-1.5l4.8 3.5L14.6 8c.6-1.2 2.2-1.2 2.8 0l3.1 5.8 4.8-3.5c1.2-.8 2.7.1 2.5 1.5l-1.3 10.7a2.5 2.5 0 0 1-2.5 2.2H8a2.5 2.5 0 0 1-2.5-2.2Z" fill="url(#nv-cr)" stroke="#093E43" stroke-width="2.4" stroke-linejoin="round"/><path d="M8.5 21.5h15" stroke="#FFF4B0" stroke-width="2" stroke-linecap="round" opacity=".8"/><circle cx="16" cy="17.2" r="2.1" fill="#2DD4CF" stroke="#093E43" stroke-width="1.6"/><circle cx="10.2" cy="18.2" r="1.4" fill="#FF6B8B"/><circle cx="21.8" cy="18.2" r="1.4" fill="#FF6B8B"/></svg>',
  gear: '<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="nv-gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5CEAE2"/><stop offset="60%" stop-color="#26B8B4"/><stop offset="100%" stop-color="#14858A"/></linearGradient></defs><path d="M13.3 4.6c.4-1.3 1.4-1.8 2.7-1.8s2.3.5 2.7 1.8l.4 1.5c.8.2 1.5.5 2.2.9l1.4-.7c1.2-.6 2.3-.3 3.2.6s1.2 2 .6 3.2l-.7 1.4c.4.7.7 1.4.9 2.2l1.5.4c1.3.4 1.8 1.4 1.8 2.7s-.5 2.3-1.8 2.7l-1.5.4c-.2.8-.5 1.5-.9 2.2l.7 1.4c.6 1.2.3 2.3-.6 3.2s-2 1.2-3.2.6l-1.4-.7c-.7.4-1.4.7-2.2.9l-.4 1.5c-.4 1.3-1.4 1.8-2.7 1.8s-2.3-.5-2.7-1.8l-.4-1.5c-.8-.2-1.5-.5-2.2-.9l-1.4.7c-1.2.6-2.3.3-3.2-.6s-1.2-2-.6-3.2l.7-1.4c-.4-.7-.7-1.4-.9-2.2l-1.5-.4C3.3 18.3 2.8 17.3 2.8 16s.5-2.3 1.8-2.7l1.5-.4c.2-.8.5-1.5.9-2.2l-.7-1.4c-.6-1.2-.3-2.3.6-3.2s2-1.2 3.2-.6l1.4.7c.7-.4 1.4-.7 2.2-.9Z" fill="url(#nv-gr)" stroke="#093E43" stroke-width="2.3" stroke-linejoin="round"/><circle cx="16" cy="16" r="4.6" fill="#E8FAF9" stroke="#093E43" stroke-width="2.3"/></svg>',
  bolt: '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M16 3.5L6.5 15.5h6.5L11.5 24.5 21.5 12.5H15L16 3.5Z" fill="#FFFFFF" stroke="#006B8F" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  play: '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M7 5.2L22.5 14 7 22.8c-1.3.7-2.8-.2-2.8-1.7V6.9C4.2 5.4 5.7 4.5 7 5.2Z" fill="#FFFFFF" stroke="#164400" stroke-width="2.8" stroke-linejoin="round"/></svg>',
  home: '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4.2 13.4L14 5l9.8 8.4V22a2 2 0 0 1-2 2h-4.6v-6h-6.4v6H6.2a2 2 0 0 1-2-2Z" fill="#FFFFFF" stroke="#164400" stroke-width="2.6" stroke-linejoin="round"/></svg>',
} as const;

export type NavIconName = 'shop' | 'skins' | 'home' | 'play' | 'skills' | 'settings';

// META3-R2 raster dock icons (public/ui/nav/<name>.webp), base handling as skinAssetUrl.
const NAV_ICON_NAMES: readonly NavIconName[] = ['shop', 'skins', 'home', 'play', 'skills', 'settings'];
export const NAV_ICON_URL = Object.fromEntries(
  NAV_ICON_NAMES.map((n) => [n, `/ui/nav/${n}.webp`]),
) as Record<NavIconName, string>;
