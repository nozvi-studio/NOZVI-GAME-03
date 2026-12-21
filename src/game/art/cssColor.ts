// META3-R38 tiny CSS colour reader for the canvas pedestal tint (computed `--halo` is `#rgb`, `#rrggbb` or `rgb[a](...)`). Pure: no Phaser, no DOM.
/** Teal used when the computed value cannot be read (e.g. a test DOM without custom-property resolution). */
export const PEDESTAL_TINT_FALLBACK = 0x7fd8d0;

export function cssColorToInt(value: string | null | undefined): number | null {
  const v = (value ?? '').trim().toLowerCase();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v);
  if (hex) {
    const h = hex[1]!;
    const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
    return parseInt(full, 16);
  }
  const rgb = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})/.exec(v);
  if (rgb) {
    const [r, g, b] = [rgb[1], rgb[2], rgb[3]].map(n => Math.min(255, Number(n)));
    return (r! << 16) | (g! << 8) | b!;
  }
  return null;
}
