import type Phaser from 'phaser';
import type { Cell, SimSnapshot } from '../../core';
import type { GameBalance } from '../config/gameBalance';
import { HAZARD_EDGES, type BoardLook } from './biomePalette';
import { bangGeometry, chevronPoints, FENCE, HEDGE, hedgeRects, PART, ROCK, rockMetrics, TILE, WARN, type RockKind } from './boardParts';
import { dashedRect } from './movers';
import { newPulse, telegraphPulse, hazardKey, type TelegraphCfg, type TelegraphCtx } from './telegraph';

type Graphics = Phaser.GameObjects.Graphics;
const SCRATCH = newPulse();
type PopCell = { x: number; y: number; k: number };

/** A filled rounded box that may shrink to nothing. Phaser does not clamp the radius: above half the side the path
 * self-intersects and earcut stalls for seconds (crumbling fence posts, MEC-019; crumbling hedges, L26). */
function fillBox(g: Graphics, x: number, y: number, w: number, h: number, r: number): void {
  if (w > 0 && h > 0) g.fillRoundedRect(x, y, w, h, Math.min(Math.max(0, r), w / 2, h / 2));
}

// P3b1-R4 two-layer rounded box: edge colour underneath, fill inset by the border width (CSS border-box look).
export function boxed(g: Graphics, x: number, y: number, w: number, h: number, r: number, fill: number, edge: number, bw: number, alpha: number): void {
  fillBox(g.fillStyle(edge, alpha), x, y, w, h, r);
  fillBox(g.fillStyle(fill, alpha), x + bw, y + bw, w - 2 * bw, h - 2 * bw, r - bw);
}

// P3b1-R4 Rock.dc: drop shadow, edge ring, shaded body, top face, rotated highlight; crumble adds crack and two debris chips.
export function drawRock(g: Graphics, c: Cell, size: number, look: BoardLook, alpha = 1, kind: RockKind = 'rock', crumble = false): void {
  const m = rockMetrics(kind, size), a = crumble ? alpha * ROCK.crumbleAlpha : alpha;
  const bw = m.d - 2 * m.edge, bh = m.h - 2 * m.edge;
  g.fillStyle(look.outline.rock, ROCK.dropAlpha * a).fillEllipse(c.x, c.y + m.drop, m.d, m.h);
  g.fillStyle(look.outline.rock, a).fillEllipse(c.x, c.y, m.d, m.h);
  g.fillStyle(PART.rock.shade, a).fillEllipse(c.x, c.y, bw, bh);
  g.fillStyle(PART.rock.fill, a).fillEllipse(c.x, c.y - m.band / 2, bw, bh - m.band);
  g.save().translateCanvas(c.x + m.hl.dx, c.y + m.hl.dy).rotateCanvas(m.hl.rot);
  g.fillStyle(PART.rock.hi, ROCK.hiAlpha * a).fillEllipse(0, 0, m.hl.w, m.hl.h);
  g.restore();
  if (!crumble) return;
  const ox = c.x - m.d / 2, oy = c.y - m.d / 2, s = m.d / 20;
  const crack = ROCK.crack;
  g.lineStyle(Math.max(1, size * ROCK.crackWidth), look.outline.rock, a);
  for (let i = 0; i < crack.length - 1; i++) g.lineBetween(ox + crack[i]![0] * s, oy + crack[i]![1] * s, ox + crack[i + 1]![0] * s, oy + crack[i + 1]![1] * s);
  const x0 = c.x - size / 2, y0 = c.y - size / 2, bd = Math.max(1, size * ROCK.crackWidth * ROCK.debris.borderShare);
  for (const k of ROCK.debris.chips) boxed(g, x0 + size * k.x, y0 + size * k.y, size * k.size, size * k.size, size * k.radius, PART.rock.fill, look.outline.rock, bd, a);
}

// P3b1-R5 outline ring, dashes and the "!" / chevron never depend on colour or blink alone; MOT-4-R1/R2/R6 the rhythm now comes from the shared
// telegraphPulse(remaining, warnMs): it tightens toward the hit, only alpha/scale move, the symbol is always drawn, and the last
// telegraphUrgentMs steps to the hard colour at full alpha. `ms` is ELAPSED warn ms.
export function drawWarn(g: Graphics, c: Cell, cell: number, ms: number, warnMs: number, look: BoardLook, kind: 'hazard' | 'rise', jitter: boolean, reduced: boolean, cfg: TelegraphCfg): void {
  const p = telegraphPulse(warnMs - ms, warnMs, cfg, reduced, SCRATCH);
  const off = jitter && !reduced ? Math.sin(ms / 28) * cell * 0.04 : 0;
  const x = c.x * cell + off, y = c.y * cell, ring = cell * WARN.ring, inset = cell * WARN.inset, size = cell - 2 * inset;
  const hazard = kind === 'hazard', a = p.urgent ? 1 : p.alpha, hard = hazard ? look.outline.warn : PART.stone.warnDash, ringColor = hazard ? look.outline.warn : look.edge;
  g.lineStyle(ring, ringColor, 1).strokeRoundedRect(x - ring / 2, y - ring / 2, cell + ring, cell + ring, cell * WARN.radius + ring / 2);
  g.fillStyle(p.urgent ? hard : hazard ? PART.warn.fill : PART.stone.warnFill, (WARN.fillBase + WARN.fillGain * p.progress) * a + (hazard ? 0 : WARN.riseFillFloor))
    .fillRoundedRect(x + inset, y + inset, size, size, cell * WARN.tileRadius);
  g.lineStyle(Math.max(1, cell * WARN.dashWidth), hard, a);
  dashedRect(g, x + inset, y + inset, size, size, cell * WARN.dash);
  const s = p.scale, sc = (v: number): number => cell / 2 + (v - cell / 2) * s;   // scale the symbol about the cell centre
  if (hazard) {
    const k = bangGeometry(cell);
    g.fillStyle(PART.warn.bang, a).fillRoundedRect(x + sc(k.bar.x), y + sc(k.bar.y), k.bar.w * s, k.bar.h * s, k.bar.r * s).fillCircle(x + sc(k.dot.x), y + sc(k.dot.y), k.dot.r * s);
  } else {
    const [pa, apex, e] = chevronPoints(cell);
    g.lineStyle(cell * WARN.chevronWidth, PART.stone.chevron, a);
    g.lineBetween(x + sc(pa[0]), y + sc(pa[1]), x + sc(apex[0]), y + sc(apex[1])).lineBetween(x + sc(apex[0]), y + sc(apex[1]), x + sc(e[0]), y + sc(e[1]));
  }
}

// P3b1-R6 FencePiece.dc: rails run from a post to the right/lower neighbour, posts are drawn after every rail.
export function drawFence(g: Graphics, cells: readonly PopCell[], cell: number, look: BoardLook, alpha: number): void {
  const has = new Set(cells.map(c => `${c.x},${c.y}`)), edge = HAZARD_EDGES.fence(look), bw = Math.max(1, cell * FENCE.edge), t = cell * FENCE.rail, r = cell * FENCE.railRadius;
  for (const c of cells) {
    const cx = (c.x + 0.5) * cell, cy = (c.y + 0.5) * cell;
    if (has.has(`${c.x + 1},${c.y}`)) for (const dy of [FENCE.railHigh, FENCE.railLow]) boxed(g, cx, cy + dy * cell, cell, t, r, PART.wood.rail, edge, bw, alpha);
    if (has.has(`${c.x},${c.y + 1}`)) for (const dx of [FENCE.railHigh, FENCE.railLow]) boxed(g, cx + dx * cell, cy, t, cell, r, PART.wood.rail, edge, bw, alpha);
  }
  for (const c of cells) {
    const w = cell * FENCE.postW * c.k, h = cell * FENCE.postH * c.k;
    boxed(g, (c.x + 0.5) * cell - w / 2, (c.y + 0.5) * cell - h / 2, w, h, cell * FENCE.postRadius, PART.wood.post, edge, bw, alpha);
  }
}

// P3b1-R6 BiomeBoardsD2 hedge maze: glowing bars with a white edge (edge pass, then fill pass so joins have no seam).
function drawHedge(g: Graphics, cells: readonly PopCell[], cell: number, look: BoardLook, alpha: number): void {
  const bars = hedgeRects(cells, cell), glow = cell * HEDGE.glow, edge = cell * HEDGE.edgeHalf, r = cell * HEDGE.radius;
  g.fillStyle(PART.hedge.glow, HEDGE.glowAlpha * alpha);
  for (const q of bars) fillBox(g, q.x - glow, q.y - glow, q.w + 2 * glow, q.h + 2 * glow, r + glow);
  g.fillStyle(HAZARD_EDGES.hedge(look), alpha);
  for (const q of bars) fillBox(g, q.x, q.y, q.w, q.h, r);
  g.fillStyle(PART.hedge.fill, alpha);
  for (const q of bars) fillBox(g, q.x + edge, q.y + edge, q.w - 2 * edge, q.h - 2 * edge, r - edge);
}

// P3b1-R6 Tile.dc rise-warn / rise-up: grey-blue stone tiles; the warn tile reuses drawWarn('rise') (ring + dashes + chevron).
export function drawTerrains(g: Graphics, terrains: SimSnapshot['terrains'], cell: number, look: BoardLook, b: GameBalance, reduced: boolean, tel: TelegraphCtx): void {
  for (const terrain of terrains) {
    const a = Math.min(1, terrain.t / b.ui.terrainFadeInMs) * (terrain.t > terrain.lifeMs
      ? Math.max(0, 1 - (terrain.t - terrain.lifeMs) / b.terrain.fadeOutMs) : 1);
    for (const c of terrain.cells) {
      const x = c.x * cell, y = c.y * cell;
      g.fillStyle(PART.stone.front, TILE.zoneAlpha * a).fillRoundedRect(x + cell * TILE.zoneInset, y + cell * TILE.zoneInset, cell * (1 - 2 * TILE.zoneInset), cell * (1 - 2 * TILE.zoneInset), cell * TILE.zoneRadius);
      if (c.vis === 'warn') {
        const downMs = b.terrain.periodMs - b.terrain.upMs - b.terrain.warnMs;
        const ct = Math.max(0, terrain.t - b.terrain.startDelayMs - c.delay) % b.terrain.periodMs - downMs;
        drawWarn(g, c, cell, Math.min(b.terrain.warnMs, Math.max(0, ct)), b.terrain.warnMs, look, 'rise', true, reduced, tel.cfg);
      } else if (c.vis === 'up') {
        const i = cell * TILE.inset, s = cell - 2 * i, bw = cell * TILE.border, r = cell * TILE.stoneRadius;
        boxed(g, x + i, y + i + s * TILE.frontFrom, s, s * (1 - TILE.frontFrom), r, PART.stone.front, HAZARD_EDGES.stone(look), bw, a);
        boxed(g, x + i, y + i, s, s * TILE.topShare, r, PART.stone.top, HAZARD_EDGES.stone(look), bw, a);
      }
    }
  }
}

// P3b1-R4 MEC-004 warnings, landing pop, expiry flicker and crumble stay cosmetic; art follows BiomeBoardsD2.
// ANIM-HAZ-RIG-R1 `rigged`: rock/fence (warn included) come entirely from the Rigby2D HazardRigLayer (owner 2026-11-30).
export function drawHazards(g: Graphics, hazards: SimSnapshot['hazards'], cell: number, look: BoardLook, b: GameBalance, reduced: boolean, tel: TelegraphCtx, rigged = false): void {
  for (const h of hazards) {
    if (rigged && (h.type === 'rock' || h.type === 'fence')) continue;
    const crumble = h.state === 'crumble';
    let alpha = 1, crumbleK = 1;
    if (crumble) { alpha = Math.max(0, 1 - h.t / b.hazard.crumbleMs); crumbleK = Math.max(0.15, alpha); }
    else if (h.lifeMs - h.t < b.ui.hazardFlickerMs && !reduced) alpha = 0.55 + 0.45 * Math.abs(Math.sin(h.t / 90));
    const solid: PopCell[] = [], key = hazardKey(h);
    for (const c of h.cells) {
      if (h.state === 'warn' || (h.state === 'solid' && !c.on)) {
        const ms = h.state === 'warn' ? h.t : h.warnMs;
        if (h.type === 'rock') drawRock(g, { x: (c.x + 0.5) * cell, y: (c.y + 0.5) * cell }, cell, look, ROCK.previewAlpha);
        drawWarn(g, c, cell, ms, h.warnMs, look, 'hazard', false, reduced, tel.cfg);
        continue;
      }
      solid.push({ x: c.x, y: c.y, k: (crumble ? crumbleK : reduced ? 1 : Math.min(1, 0.6 + c.ageMs / 250)) * (crumble ? 1 : tel.beat(key)) });
    }
    if (h.type === 'rock') for (const c of solid) drawRock(g, { x: (c.x + 0.5) * cell, y: (c.y + 0.5) * cell }, cell * c.k, look, alpha, 'rock', crumble);
    else if (h.type === 'fence') drawFence(g, solid, cell, look, alpha);
    else drawHedge(g, solid, cell, look, alpha);
  }
}
