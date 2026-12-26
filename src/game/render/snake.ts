import type Phaser from 'phaser';
import balanceJson from '../../../config/balance.json';
import type { SimSnapshot } from '../../core';
import type { JellyBodyBalance } from '../config/gameBalance';
import { skinBody } from '../art/skins';
import type { BoardLook } from './biomePalette';
import { SNAKE } from './boardParts';
import { computeJellyBeads, createJellyBodyState, type JellyBodyState } from './jellyBodyModel';

// ART-001 interpolated head centre in board pixels (the capy face anchors here).
export function snakeHeadPoint(s: SimSnapshot, cell: number): { x: number; y: number } {
  const head = s.snake[0]!;
  const lerp = (a: number, b: number): number => a + (b - a) * s.tickAlpha;
  return { x: (lerp(s.headFrom.x, head.x) + 0.5) * cell, y: (lerp(s.headFrom.y, head.y) + 0.5) * cell };
}

export interface SnakeWidths { body: number; outline: number; stripe: number; head: number; headOutline: number; belly: number }
// D3-R12 widths in px (pure, testable); cached per cell size so the per-frame draw allocates nothing new.
let widths: { cell: number; face: number; w: SnakeWidths } | null = null;
// D3-R12 one head size for every character: the disc radius derives from the face size (cells), so the face always covers it.
export function snakeWidths(cell: number, faceCells: number): SnakeWidths {
  if (widths?.cell === cell && widths.face === faceCells) return widths.w;
  const headOutline = cell * SNAKE.headOutline;
  const head = Math.max(0, (cell * faceCells * SNAKE.headFit / 2 - headOutline) / (1 + SNAKE.gulp));
  widths = { cell, face: faceCells, w: { body: cell * SNAKE.body, outline: cell * SNAKE.outline, stripe: cell * SNAKE.stripe, head,
    headOutline, belly: cell * SNAKE.belly } };
  return widths.w;
}

export interface JellyDrawOptions {
  state: JellyBodyState;
  cfg: JellyBodyBalance;
  timeMs: number;
  reduced: boolean;
  manaReady: boolean;
}

const MANA_COLOR = 0x00e5ff;
const GOLDEN_COLOR = 0xffe66d;
const RARE_POP_COLOR = 0x58cc02;
const FALLBACK_STATE = createJellyBodyState();
const FALLBACK_CFG: JellyBodyBalance = balanceJson.ui.jellyBody;

function writeSpine(state: JellyBodyState, s: SimSnapshot, cell: number): number {
  const spine = state.spine;
  const len = s.snake.length;
  const head = s.snake[0]!;
  const last = s.snake[len - 1]!;
  const a = s.tickAlpha;
  const p0 = spine[0] ?? (spine[0] = { x: 0, y: 0 });
  p0.x = (s.headFrom.x + (head.x - s.headFrom.x) * a + 0.5) * cell;
  p0.y = (s.headFrom.y + (head.y - s.headFrom.y) * a + 0.5) * cell;
  for (let i = 1; i < len; i++) {
    const c = s.snake[i]!;
    const p = spine[i] ?? (spine[i] = { x: 0, y: 0 });
    p.x = (c.x + 0.5) * cell;
    p.y = (c.y + 0.5) * cell;
  }
  const tail = spine[len] ?? (spine[len] = { x: 0, y: 0 });
  tail.x = (s.tailFrom.x + (last.x - s.tailFrom.x) * a + 0.5) * cell;
  tail.y = (s.tailFrom.y + (last.y - s.tailFrom.y) * a + 0.5) * cell;
  return len + 1;
}

// BODY-JELLY-R9 / BODY-JELLY-R8 unified two-pass D3 bouncy gummy capsule renderer for all 5 skins.
export function drawSnake(
  g: Phaser.GameObjects.Graphics,
  s: SimSnapshot,
  cell: number,
  look: BoardLook,
  gulp: number,
  faceCells: number,
  drawFace = true,
  bulge = 0,
  jelly?: JellyDrawOptions,
): void {
  const state = jelly ? jelly.state : FALLBACK_STATE;
  const cfg = jelly ? jelly.cfg : FALLBACK_CFG;
  const timeMs = jelly ? jelly.timeMs : 0;
  const reduced = jelly ? jelly.reduced : true;
  const manaReady = jelly ? jelly.manaReady : false;

  const spineCount = writeSpine(state, s, cell);
  const headPt = state.spine[0]!;
  const skinId = look.snake.skin;
  const skinSpec = skinBody(skinId);
  const count = computeJellyBeads(state, state.spine, spineCount, cell, timeMs, skinId, cfg, reduced, manaReady);

  const w = snakeWidths(cell, faceCells);
  const headR = w.head * (1 + SNAKE.gulp * gulp);
  const beads = state.beads;
  const tip = count > 0 ? beads[count - 1]! : null;
  const timeSec = timeMs / 1000;

  // Capybara rare soft tip glow (behind outline, disabled in Reduce Motion)
  if (skinSpec.rare && !reduced && tip) {
    const glowR = (cfg.capyGlowBaseFrac + Math.sin(timeSec * cfg.capyGlowFreq) * cfg.capyGlowPulseFrac + tip.tipPop * cfg.capyGlowPopFrac) * cell;
    g.fillStyle(look.snake.pattern, 0.16).fillCircle(tip.x, tip.y, glowR);
    g.fillStyle(look.snake.pattern, 0.28).fillCircle(tip.x, tip.y, glowR * 0.62);
    g.fillStyle(look.snake.pattern, 0.45).fillCircle(tip.x, tip.y, glowR * 0.32);
  }

  // 1. Unified outer outline pass (tail -> head)
  const outlinePad = cfg.outlinePadFrac * cell;
  g.fillStyle(look.outline.snake, 1);
  for (let i = count - 1; i >= 0; i--) {
    const bd = beads[i]!;
    g.save();
    g.translateCanvas(bd.x, bd.y);
    g.rotateCanvas(bd.ang);
    g.fillEllipse(0, 0, 2 * (bd.r + outlinePad) * bd.stretchX, 2 * (bd.r + outlinePad) * bd.stretchY);
    g.restore();
  }
  g.fillStyle(look.outline.snake, 1).fillCircle(headPt.x, headPt.y, headR + w.headOutline);

  // 2. Per-skin capsule fills + inner belly + surface markings + sheen/glow + gloss (tail -> head)
  const markingMinR = cfg.markingMinRadiusFrac * cell;
  const glossMinR = cfg.glossMinRadiusFrac * cell;
  const stripeW = cfg.stripeWidthFrac * cell;
  const spotW = 2 * cfg.spotRxFrac * cell;
  const spotH = 2 * cfg.spotRyFrac * cell;
  const patchW = 2 * cfg.patchRxFrac * cell;
  const patchH = 2 * cfg.patchRyFrac * cell;
  const spineDotMinR = cfg.spineDotMinFrac * cell;

  for (let i = count - 1; i >= 0; i--) {
    const bd = beads[i]!;
    g.save();
    g.translateCanvas(bd.x, bd.y);
    g.rotateCanvas(bd.ang);

    const fill = bd.isTip ? look.snake.tip : (bd.b % 2 === 0 ? look.snake.body : look.snake.bodyB);
    g.fillStyle(fill, 1).fillEllipse(0, 0, 2 * bd.r * bd.stretchX, 2 * bd.r * bd.stretchY);

    // Inner soft belly (omitted on Tuxedo pure-white tip)
    if (!bd.isTip || skinSpec.tipBelly) {
      g.fillStyle(look.snake.belly, cfg.bellyAlpha)
        .fillEllipse(0, 0, 2 * bd.r * cfg.bellyScaleX * bd.stretchX, 2 * bd.r * cfg.bellyScaleY * bd.stretchY);
    }

    // Per-skin surface markings
    if (!bd.isTip && bd.b > 0 && bd.r > markingMinR) {
      if (skinSpec.marking === 'tabby' && bd.b % 2 === 1) {
        const h = bd.r * cfg.stripeHeightScale * 2;
        g.fillStyle(look.snake.pattern, cfg.stripeAlpha).fillRoundedRect(-stripeW / 2, -h / 2, stripeW, h, stripeW / 2);
      } else if (skinSpec.marking === 'spots' && bd.b % 3 === 1) {
        const sy = bd.r * cfg.spotOffsetScale * (bd.b % 2 === 0 ? 1 : -1);
        g.save();
        g.translateCanvas(0, sy);
        g.rotateCanvas(cfg.spotRotRad);
        g.fillStyle(look.snake.pattern, cfg.spotAlpha).fillEllipse(0, 0, spotW, spotH);
        g.restore();
      } else if (skinSpec.marking === 'patches' && bd.b % 2 === 1) {
        // SKA-W1-R12 panda patches: an off-spine pattern ellipse on odd beads, alternating sides.
        const py = bd.r * cfg.patchOffsetScale * (bd.b % 4 === 1 ? 1 : -1);
        g.fillStyle(look.snake.pattern, cfg.patchAlpha).fillEllipse(0, py, patchW, patchH);
      } else if (skinSpec.marking === 'spineDots' && bd.b % 2 === 1) {
        const alpha = reduced
          ? cfg.spineDotReducedAlpha
          : cfg.spineDotMinAlpha + cfg.spineDotAmpAlpha * (0.5 + 0.5 * Math.sin(timeSec * cfg.spineDotFreq - bd.t * cfg.spineDotPhase));
        g.fillStyle(look.snake.pattern, alpha).fillCircle(0, 0, Math.max(spineDotMinR, bd.r * cfg.spineDotScale));
      }
    }

    // Mana Ready sheen
    if (bd.manaGlow > 0.01) {
      g.fillStyle(MANA_COLOR, bd.manaGlow)
        .fillEllipse(0, 0, 2 * bd.r * cfg.manaScaleX * bd.stretchX, 2 * bd.r * cfg.manaScaleY * bd.stretchY);
    }

    // Golden Mango glow
    if (bd.goldenGlow > 0.05) {
      g.fillStyle(GOLDEN_COLOR, bd.goldenGlow * cfg.goldenGlowAlpha)
        .fillEllipse(0, 0, 2 * bd.r * cfg.goldenGlowScaleX * bd.stretchX, 2 * bd.r * cfg.goldenGlowScaleY * bd.stretchY);
    }

    // Glossy specular highlight
    if (bd.r > glossMinR) {
      g.save();
      g.translateCanvas(bd.r * cfg.glossOffsetX, bd.r * cfg.glossOffsetY);
      g.rotateCanvas(cfg.glossRotRad);
      g.fillStyle(0xffffff, cfg.glossAlpha).fillEllipse(0, 0, 2 * bd.r * cfg.glossRx, 2 * bd.r * cfg.glossRy);
      g.restore();
    }

    g.restore();
  }

  // 3. Tip pop ring on gulp arrival
  if (!reduced && tip && tip.tipPop > 0.01) {
    const ringColor = skinSpec.rare ? RARE_POP_COLOR : GOLDEN_COLOR;
    const ringR = (cfg.tipPopStartFrac + (1 - tip.tipPop) * cfg.tipPopGrowFrac) * cell;
    g.lineStyle(cfg.tipPopLineFrac * cell, ringColor, tip.tipPop).strokeCircle(tip.x, tip.y, ringR);
  }

  // Head base disc (covered by SnakeRig / CapyHead in gameplay)
  g.fillStyle(look.snake.head, 1).fillCircle(headPt.x, headPt.y, headR);

  // MOT-3-R12 one extra disc on the first body point behind the head (render-only; the head cell does not move)
  if (bulge > 0 && spineCount > 2) {
    g.fillStyle(look.snake.body, 1).fillCircle(state.spine[1]!.x, state.spine[1]!.y, w.body / 2 * (1 + bulge));
  }

  const fx = s.dir.x, fy = s.dir.y, px = -fy, py = fx;
  if (drawFace) for (const side of [-1, 1]) {
    const ex = headPt.x + fx * cell * 0.14 + px * side * cell * 0.2;
    const ey = headPt.y + fy * cell * 0.14 + py * side * cell * 0.2;
    g.fillStyle(0xffffff).fillCircle(ex, ey, cell * 0.13);
    g.fillStyle(0x1a1a2e);
    if (s.status === 'over' && s.outcome?.won === false) g.fillRect(ex - cell * 0.08, ey - cell * 0.02, cell * 0.16, cell * 0.04);
    else g.fillCircle(ex + fx * cell * 0.04, ey + fy * cell * 0.04, cell * 0.065);
  }
}
