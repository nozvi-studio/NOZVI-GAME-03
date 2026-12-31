// ONB-R5 the marsh of the intro, moved by how far the camera has gone, and the oval every shadow is made of.
import { BASE, INTRO_SIZE } from './introBase';

const { w: W, h: H } = INTRO_SIZE;
const BLADES = [-7, 0, 7] as const;

export function oval(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, colour: string): void {
  g.fillStyle = colour;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, 7);
  g.fill();
}

/** One row of hills; `speed` in shares of the camera, `wave` its length. */
function hills(g: CanvasRenderingContext2D, s: number, speed: number, y: number, height: number, wave: number, colour: string): void {
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 6) {
    const phase = (x + s * speed) / wave;
    g.lineTo(x, y - height * Math.sin(phase) - height * .5 * Math.sin(phase * 2.3));
  }
  g.lineTo(W, H);
  g.fill();
}

function ground(g: CanvasRenderingContext2D): void {
  const shade = g.createLinearGradient(0, BASE - 6, 0, H);
  shade.addColorStop(0, '#2fae6a');
  shade.addColorStop(.06, '#1c8c5c');
  shade.addColorStop(.4, '#0d5a50');
  shade.addColorStop(1, '#06343a');
  g.fillStyle = shade;
  g.fillRect(0, BASE - 6, W, H);
  g.fillStyle = '#5fe08a';
  g.fillRect(0, BASE - 6, W, 4);
}

/** Nine tufts of grass and seven dark patches that come round again. */
function grass(g: CanvasRenderingContext2D, s: number): void {
  for (let i = 0; i < 9; i++) {
    const x = ((i * 67 - s) % 603 + 603) % 603 - 80, tall = 10 + (i * 7) % 11;
    g.strokeStyle = i % 2 ? '#46c97a' : '#38b36c';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (const d of BLADES) {
      g.beginPath();
      g.moveTo(x + d * .5, BASE - 3);
      g.quadraticCurveTo(x + d * .7, BASE - tall * .6, x + d * 1.5, BASE - tall - (d ? 0 : 6));
      g.stroke();
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = ((i * 91 - s) % 637 + 637) % 637 - 90;
    oval(g, x, BASE + 38 + (i * 53) % 90, 13 + i % 3 * 6, 4, 'rgba(3, 40, 44, .28)');
  }
}

/** The dark around and the green light on the egg, `glow` 0..1. */
function light(g: CanvasRenderingContext2D, glow: number): void {
  const shine = g.createRadialGradient(W / 2, 400, 20, W / 2, 400, 330);
  shine.addColorStop(0, `rgba(120, 255, 150, ${.5 * glow})`);
  shine.addColorStop(1, 'rgba(4, 40, 46, 0)');
  g.fillStyle = `rgba(3, 34, 40, ${.55 * glow})`;
  g.fillRect(0, 0, W, H);
  g.fillStyle = shine;
  g.fillRect(0, 0, W, H);
}

export function drawWorld(g: CanvasRenderingContext2D, background: CanvasImageSource, s: number, glow: number): void {
  g.drawImage(background, -60 - (s * .06) % 50, -20, 480, 860);
  hills(g, s, .35, BASE - 48, 16, 70, '#0b5a58');
  hills(g, s, .6, BASE - 13, 9, 46, '#0c6a60');
  ground(g);
  grass(g, s);
  if (glow) light(g, glow);
}
