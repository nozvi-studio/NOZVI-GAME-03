// META3-R4 renders the Home PLAY dock icon: a white rounded play triangle with a soft drop shadow, transparent background, 256 px WebP.
// Usage: node tools/art/playIcon.mjs public/ui/nav/play.webp   (needs Chrome, same lookup as tools/qa/shot.mjs)
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const out = process.argv[2];
if (!out) { console.error('usage: node tools/art/playIcon.mjs <out.webp>'); process.exit(1); }
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => existsSync(p));
if (!chrome) { console.error('playIcon: no Chrome found; set CHROME_PATH'); process.exit(1); }
const port = 9300 + Math.floor(Math.random() * 500);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'play-'))}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DRAW = `(() => {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const tri = (dx, dy) => { g.beginPath(); g.moveTo(92 + dx, 62 + dy); g.lineTo(196 + dx, 128 + dy); g.lineTo(92 + dx, 194 + dy); g.closePath(); };
  g.lineJoin = 'round'; g.lineWidth = 30;
  g.fillStyle = g.strokeStyle = 'rgba(30, 82, 0, 0.5)'; // soft drop shadow pass, then a clean white pass on top
  g.filter = 'blur(5px)'; tri(-4, 6); g.fill(); g.stroke();
  g.filter = 'none'; g.fillStyle = g.strokeStyle = '#FFFFFF';
  tri(-4, -2); g.fill(); g.stroke();
  return c.toDataURL('image/webp', 0.95);
})()`;
let code = 0;
try {
  let ws;
  for (let i = 0; i < 50 && !ws; i++) {
    try { const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); if (page) ws = new WebSocket(page.webSocketDebuggerUrl); } catch { /* not up yet */ }
    if (!ws) await sleep(100);
  }
  await new Promise((r) => { ws.onopen = r; });
  const res = await new Promise((r) => { ws.onmessage = (m) => r(JSON.parse(m.data)); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: DRAW, returnByValue: true } })); });
  writeFileSync(out, Buffer.from(res.result.result.value.split(',')[1], 'base64'));
  console.log('wrote', out);
} catch (e) { console.error(e); code = 1; } finally { proc.kill(); process.exit(code); }
