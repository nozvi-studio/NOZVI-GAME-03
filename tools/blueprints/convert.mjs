// tools/blueprints/convert.mjs - S2 one-off converter (BP-R1, spec section 5): old MEC-019 segment templates -> placeholder biome blueprints.
// Reads the OLD config/terrain.json from `git show HEAD:config/terrain.json` and the grid sizes from config/balance.json,
// writes the new config/terrain.json. Run once from the repo root: node tools/blueprints/convert.mjs
// Kept for the record; the shipped file may carry hand edits listed in the commit that introduced it.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const FREE = '..';
const SHARED_STAGE = 1;   // a tile in both segment templates appears on the first level of the biome
const SEGMENT2_STAGE = 3; // a tile only in segment 2 appears where segment 2 used to start (level 3 of the biome)

const old = JSON.parse(execFileSync('git', ['show', 'HEAD:config/terrain.json'], { encoding: 'utf8' }));
const balance = JSON.parse(readFileSync('config/balance.json', 'utf8'));
const authored = balance.board.cols; // old templates were authored on the fixed 17 x 17 board
const sizes = balance.board.sizeByBiome;

const tilesOf = rows => rows.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === '.' ? [] : [{ x, y, kind: ch }])));

const blueprints = sizes.map((size, i) => {
  const biome = i + 1, shift = (size - authored) / 2;
  const seg = n => old.templates.find(t => t.biome === biome && t.segment === n);
  const place = t => tilesOf(t.rows).map(c => ({ ...c, x: c.x + shift, y: c.y + shift }))
    .filter(c => c.x >= 1 && c.x <= size - 2 && c.y >= 1 && c.y <= size - 2);
  const first = place(seg(1)), second = place(seg(2));
  const grid = Array.from({ length: size }, () => Array.from({ length: size }, () => FREE));
  for (const c of second) grid[c.y][c.x] = c.kind + (first.some(f => f.x === c.x && f.y === c.y) ? SHARED_STAGE : SEGMENT2_STAGE);
  return { biome, name: seg(2).name, rows: grid.map(r => r.join(' ')) };
});

const body = blueprints.map(bp => `  { "biome": ${bp.biome}, "name": ${JSON.stringify(bp.name)}, "rows": [\n${
  bp.rows.map(r => `    "${r}"`).join(',\n')} ] }`).join(',\n');
writeFileSync('config/terrain.json', `{ "blueprints": [\n${body}\n] }\n`);
for (const bp of blueprints) {
  const cells = bp.rows.flatMap(r => r.split(' ')).filter(c => c !== FREE);
  console.log(`b${bp.biome} ${bp.name}: ${cells.length} tiles (stage 1: ${cells.filter(c => c.endsWith(String(SHARED_STAGE))).length})`);
}
