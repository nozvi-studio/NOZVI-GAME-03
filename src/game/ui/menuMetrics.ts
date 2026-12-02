/** D3-R11 logo, 360x150 mock viewBox at scale 1 (boards.html logo()). capMid = cap-height centre / font size (Lilita caps). */
/** textTop/textBottom = inked box of both lines incl. strokes and drop (viewBox units); layout rects use it so the logo does not collide with the header chips or the hero. */
/** inkW = horizontal ink width of the wider line (MANGO/SNAKE in Lilita 70 plus back stroke), viewBox units. */
export const D3_LOGO = { w: 360, h: 150, font: 70, base: [64, 130], drop: 6, stroke: 5, backStroke: 16, capMid: 0.35, textTop: 8, textBottom: 144, inkW: 250 } as const;

/** D3-R10 Boot board 360x640 (mock px); extra canvas height is split above and below the group. */
export const D3_BOOT = { h: 640, logoTop: 150, logoScale: 1, barX: 60, barY: 420, barH: 26, textY: 456, textH: 20, textFont: 15 } as const;

/** D3-R11 chip icon metrics (mock px) used by `butterChip` in the Phaser Pause / Countdown overlays. */
export const D3_HOME = { chipIconRatio: 1.2, chipIconGap: 6 } as const;
