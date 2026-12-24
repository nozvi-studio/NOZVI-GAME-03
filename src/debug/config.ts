// DBG-R4 debug-only numbers; never part of config/balance.json.
export const DEBUG_COINS = 500;
/** MEC-010-R13 marbles one tap of the marble screen's grant pill adds. */
export const DEBUG_MARBLES = 50;
/** MM-R54 rolls per "Roll" press. */
export const DEBUG_ROLLS = 1000;
/** A pointer that moved further than this (px) drags the bubble instead of tapping it. */
export const DRAG_SLOP_PX = 6;
/** MEC-003-R21 the in-run "+1" and "Key" buttons, board px. */
export const HUD_BUTTONS = { nextW: 52, keyW: 64, h: 24, side: 10, bottom: 4 } as const;
export const FPS_REFRESH_MS = 500;
