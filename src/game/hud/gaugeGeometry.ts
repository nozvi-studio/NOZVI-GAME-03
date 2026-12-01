export interface Pt { x: number; y: number }
/** UIFIX-R12: polygon (relative to the circle centre, y down) of the part of a disc below a horizontal fill line at `charge` (0..1 of the height). Empty at 0, the full disc at 1. */
export function chargeSegment(radius: number, charge: number, steps: number): Pt[] {
  const c = Math.min(1, Math.max(0, charge));
  if (c <= 0) return [];
  const yLine = radius - 2 * radius * c; // fill line y: +r (bottom) at 0, -r (top) at 1
  const a0 = Math.asin(Math.min(1, Math.max(-1, yLine / radius))); // angle of the line's right end
  const n = Math.max(2, steps), pts: Pt[] = [];
  // arc from the right end of the line, down around the bottom, to the left end
  for (let i = 0; i <= n; i++) { const a = a0 + (Math.PI - 2 * a0) * (i / n); pts.push({ x: radius * Math.cos(a), y: radius * Math.sin(a) }); }
  return pts;
}

// HUD-TOP-R11 points along a rounded rect perimeter (centre origin), clockwise from top-centre, covering `frac` of it.
export function perimeterPath(w: number, h: number, r: number, frac: number, steps = 64): { x: number; y: number }[] {
  const hw = w / 2, hh = h / 2, straightH = w - 2 * r, straightV = h - 2 * r, arc = Math.PI * r / 2;
  const total = 2 * straightH + 2 * straightV + 4 * arc, want = Math.max(0, Math.min(1, frac)) * total;
  const at = (d: number): { x: number; y: number } => {
    const segs: [number, (u: number) => { x: number; y: number }][] = [
      [straightH / 2, u => ({ x: u, y: -hh })],
      [arc, u => { const a = -Math.PI / 2 + u / r; return { x: hw - r + r * Math.cos(a), y: -hh + r + r * Math.sin(a) }; }],
      [straightV, u => ({ x: hw, y: -hh + r + u })],
      [arc, u => { const a = u / r; return { x: hw - r + r * Math.cos(a), y: hh - r + r * Math.sin(a) }; }],
      [straightH, u => ({ x: hw - r - u, y: hh })],
      [arc, u => { const a = Math.PI / 2 + u / r; return { x: -hw + r + r * Math.cos(a), y: hh - r + r * Math.sin(a) }; }],
      [straightV, u => ({ x: -hw, y: hh - r - u })],
      [arc, u => { const a = Math.PI + u / r; return { x: -hw + r + r * Math.cos(a), y: -hh + r + r * Math.sin(a) }; }],
      [straightH / 2, u => ({ x: -hw + r + u, y: -hh })],
    ];
    for (const [len, f] of segs) { if (d <= len) return f(d); d -= len; }
    return { x: 0, y: -hh };
  };
  const out = [at(0)];
  if (want <= 0) return out;
  const n = Math.max(1, Math.ceil(steps * want / total));
  for (let i = 1; i <= n; i++) out.push(at(want * i / n));
  return out;
}
