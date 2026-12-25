// GDD-13 shared portrait coordinates for the game and HUD scenes.
export const WIDTH = 540;
/** D3-R7b canvas px per logical px, set once at boot; scenes keep the 540-wide coordinates and their cameras zoom by it. */
export let RENDER_SCALE = 1;
export function setRenderScale(k: number): void { RENDER_SCALE = k; }
// D3-R7 logical canvas height bounds; the height is picked once at boot (src/game/viewport.ts).
// FULL-R3 maxH covers phones up to 22:9 without bands.
export const VIEW = { minH: 960, maxH: 1320 } as const;
/** D3-R7 live binding: read it inside functions only (guard: tests/game/heightGuard.test.ts). */
export let HEIGHT: number = VIEW.minH;
export function setHeight(h: number): void { HEIGHT = h; }
/** D3-R9 live binding (canvas px), set by initViewport from boardRect; read inside functions only (guard: tests/game/heightGuard.test.ts). */
export let BOARD: { x: number; y: number; size: number } = { x: 15, y: 201, size: 510 }; // HUD-TOP-R13 = d3(boardRect(640)) until initViewport runs
export function setBoard(b: { x: number; y: number; size: number }): void { BOARD = b; }
/** GRID-R3 the board keeps its px size; one cell of a `cols`-wide grid. */
export const cellPx = (cols: number): number => BOARD.size / cols;
