// tools/terrain/board.mjs - BP-R1/BP-R3 picture board: every biome blueprint at each level of its biome (stages 1..perBiome). Run: node tools/terrain/board.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const { blueprints } = JSON.parse(readFileSync('config/terrain.json', 'utf8'));
const { level } = JSON.parse(readFileSync('config/balance.json', 'utf8'));
const FREE = '..';
const CLASS = { R: 'r', F: 'f', I: 'i', M: 'm' };
const stages = Array.from({ length: level.perBiome }, (_, i) => i + 1);
// a cell shows on level `stage` of the biome when its own stage is <= stage; the newest stage is outlined
const grid = (rows, stage) => `<div class="g" style="grid-template-columns:repeat(${rows.length},10px)">${rows.map(row => row.split(' ').map(c => {
  if (c === FREE || Number(c[1]) > stage) return '<i></i>';
  return `<i class="${CLASS[c[0]] ?? ''}${Number(c[1]) === stage ? ' n' : ''}"></i>`;
}).join('')).join('')}</div>`;
const html = `<!doctype html><meta charset="utf-8"><title>Biome blueprints board</title>
<style>body{font:14px system-ui;margin:16px;background:#f4f1ea;color:#222}h2{margin:24px 0 8px}
.row{display:flex;gap:16px;flex-wrap:wrap}.g{display:grid;gap:1px;background:#cfd8c0;padding:1px}
.g i{width:10px;height:10px;background:#eef3e2}.g i.r{background:#6b6f76;border-radius:50%}.g i.f{background:#a8743a}
.g i.i{background:#bfe3f2}.g i.m{background:#7a5a3a}.g i.n{outline:2px solid #e0a000;outline-offset:-2px}
figure{margin:0}figcaption{font-size:12px;margin-top:4px}</style>
<h1>Biome blueprints: ${blueprints.length} biomes x ${level.perBiome} levels</h1>
<p>Grey dot = rock, brown = fence, light blue = ice, dark brown = mud; outlined = new on that level. Generated from config/terrain.json.</p>
${blueprints.map(bp => `<h2>b${bp.biome} - ${bp.name} (${bp.rows.length} x ${bp.rows.length})</h2><div class="row">${
  stages.map(st => `<figure>${grid(bp.rows, st)}<figcaption>level ${st} of the biome</figcaption></figure>`).join('')}</div>`).join('\n')}`;
mkdirSync('docs/design/terrain', { recursive: true });
writeFileSync('docs/design/terrain/board.html', html);
console.log('wrote docs/design/terrain/board.html');
